import argparse
import json
import os
import re
import subprocess
import sys
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path

import yaml

RAIZ = Path(__file__).resolve().parents[1]
CARPETA = "especificaciones"
SALIDA = "especificaciones.json"
ESTADOS = ("borrador", "mock", "desa", "operativo")
TIPOS_PAN = ("tablero", "proceso", "configuracion")
CLASES_CV = ("muestra", "regresión", "conciliación")
ESTADOS_RN = ("🟩", "🟨", "❓")
EXTENSIONES_DATOS = [".csv", ".xls", ".xlsx", ".xlsm", ".xlsb", ".parquet", ".json.gz"]
LIMITE_LINEAS_PAN = 300
NO_SON_SECCIONES = {"Historial", "Lo que no hace", "Indicadores", "Glosario"}
OMITIR_CARPETAS = {".venv", "node_modules", "__pycache__", "dist", "dist-e2e", ".git"}

VIABILIDAD = {
    "PAN": ["Objetivo", "Fuera de alcance", "Quién lo usa"],
    "MOD": ["Objetivo", "Fuera de alcance", "Cómo se hace hoy", "Granularidad", "Volumen", "Origen", "Frecuencia",
            "Seguridad de fila"],
}
FRONTMATTER = {
    "PAN": ["id", "nombre", "tipo", "ruta", "roles", "modelo", "estado"],
    "MOD": ["id", "nombre", "estado"],
}
FORMATO_ID = {
    "RN": re.compile(r"RN-\d{2,}"),
    "IND": re.compile(r"IND-\d{2,}"),
    "INT": re.compile(r"INT-\d{2,}"),
    "CA": re.compile(r"CA-\d{2,}-\d{2,}"),
    "CV": re.compile(r"CV-\d{2,}-\d{2,}"),
}

SECCION = re.compile(r"^##\s+(.+?)\s*$")
BLOQUE = re.compile(r"^###\s+((?:IND|INT)-\d+)\s*(.*)$")
DEFINICION = re.compile(r"^-\s+\*\*((?:RN|CA|CV)-\d+(?:-\d+)?)\*\*\s*(.*)$")
CAMPO = re.compile(r"^(?:-\s+)?\*\*([^*]+?):\*\*\s*(.*)$")
RETIRO = re.compile(r"^retirado(\s*→\s*[A-Z]+-\d+(-\d+)?(\s*,\s*[A-Z]+-\d+(-\d+)?)*)?\.?$")
CLASE_CV = re.compile(r"^\((\w+)\)")
CITA_CASO = re.compile(r"(?<![A-Za-z])(CA|CV)[-_](\d+)[-_](\d+)(?!\d)", re.IGNORECASE)
CITA_IND = re.compile(r"\bIND-(\d+)\b")


@dataclass
class Item:
    id: str
    tipo: str
    archivo: str
    linea: int
    texto: str = ""
    padre: str = ""
    seccion: str = ""
    campos: dict[str, str] = field(default_factory=dict)

    @property
    def retirado(self) -> bool:
        return self.texto.startswith("retirado")

    @property
    def estado(self) -> str:
        return next((e for e in ESTADOS_RN if self.texto.startswith(e)), "")

    @property
    def clase(self) -> str:
        m = CLASE_CV.match(self.texto)
        return m[1] if m else ""

    def como_dict(self) -> dict:
        datos = {"id": self.id, "texto": self.texto, "retirado": self.retirado}
        if self.tipo == "RN":
            datos |= {"estado": self.estado, "tecnica": "[técnica]" in self.texto}
        if self.tipo == "CV":
            datos["clase"] = self.clase
        if self.tipo in ("IND", "INT"):
            datos |= {"nombre": self.texto, "campos": self.campos}
        return datos


@dataclass
class Seccion:
    titulo: str
    campos: dict[str, str] = field(default_factory=dict)
    texto: list[str] = field(default_factory=list)


@dataclass
class Documento:
    archivo: str
    meta: dict
    campos: dict[str, str] = field(default_factory=dict)
    secciones: list[Seccion] = field(default_factory=list)
    items: list[Item] = field(default_factory=list)
    lineas: int = 0

    @property
    def clase(self) -> str:
        nombre = Path(self.archivo).name
        if nombre == "README.md":
            return "README"
        if nombre == "reglas-generales.md":
            return "RG"
        if nombre == "integraciones.md":
            return "INT"
        return nombre[:3] if nombre[:4] in ("PAN-", "MOD-") else ""

    @property
    def id(self) -> str:
        return str(self.meta.get("id", ""))

    @property
    def estado(self) -> str:
        return str(self.meta.get("estado", ""))

    @property
    def secciones_funcionales(self) -> list[Seccion]:
        return [s for s in self.secciones if s.titulo not in NO_SON_SECCIONES]

    def de_tipo(self, tipo: str, activos: bool = True) -> list[Item]:
        return [i for i in self.items if i.tipo == tipo and not (activos and i.retirado)]


@dataclass
class Especificacion:
    documentos: list[Documento]

    @property
    def readme(self) -> Documento | None:
        return next((d for d in self.documentos if d.clase == "README"), None)

    @property
    def configuracion(self) -> dict:
        return self.readme.meta if self.readme else {}

    def clase(self, clase: str) -> list[Documento]:
        return [d for d in self.documentos if d.clase == clase]

    def items(self) -> list[Item]:
        return [i for d in self.documentos for i in d.items]

    def casos(self) -> list[tuple[str, Item]]:
        casos = []
        for d in self.clase("PAN") + self.clase("MOD"):
            if d.estado in ("borrador", "retirado"):
                continue
            for item in d.items:
                if item.tipo in ("CA", "CV") and not item.retirado:
                    casos.append((item.padre or d.id, item))
        return casos


@dataclass
class Hallazgo:
    nivel: str
    archivo: str
    mensaje: str


def leer(texto: str, archivo: str) -> Documento:
    meta, cuerpo, desfase = {}, texto, 0
    if texto.startswith("---"):
        fin = texto.find("\n---", 3)
        if fin != -1:
            meta = yaml.safe_load(texto[3:fin]) or {}
            desfase = texto[:fin + 4].count("\n")
            cuerpo = texto[fin + 4:]
    doc = Documento(archivo, meta, lineas=texto.count("\n") + 1)
    seccion: Seccion | None = None
    bloque: Item | None = None
    ultimo: Item | tuple[dict, str] | None = None
    for numero, linea in enumerate(cuerpo.splitlines(), start=desfase + 1):
        limpia = linea.strip()
        if not limpia:
            ultimo = None
            continue
        if m := SECCION.match(limpia):
            seccion, bloque, ultimo = Seccion(m[1]), None, None
            doc.secciones.append(seccion)
            continue
        if seccion:
            seccion.texto.append(limpia)
        if m := BLOQUE.match(limpia):
            bloque = Item(m[1], m[1][:3], archivo, numero, m[2].strip(), seccion=seccion.titulo if seccion else "")
            doc.items.append(bloque)
            ultimo = None
        elif limpia.startswith("###"):
            bloque, ultimo = None, None
        elif m := DEFINICION.match(limpia):
            tipo = m[1].split("-")[0]
            item = Item(m[1], tipo, archivo, numero, m[2].strip(), padre=bloque.id if bloque and tipo == "CV" else "",
                        seccion=seccion.titulo if seccion else "")
            doc.items.append(item)
            ultimo = item
        elif m := CAMPO.match(limpia):
            destino = bloque.campos if bloque else seccion.campos if seccion else doc.campos
            destino[m[1].strip()] = m[2].strip()
            ultimo = (destino, m[1].strip())
        elif isinstance(ultimo, Item) and linea[:1].isspace():
            ultimo.texto += " " + limpia
        elif isinstance(ultimo, tuple):
            destino, clave = ultimo
            destino[clave] = (destino[clave] + "\n" + limpia).strip()
    return doc


def leer_textos(textos: dict[str, str]) -> Especificacion:
    return Especificacion([leer(texto, archivo) for archivo, texto in sorted(textos.items())])


def cargar(raiz: Path = RAIZ) -> Especificacion | None:
    carpeta = raiz / CARPETA
    if not carpeta.is_dir():
        return None
    return leer_textos({f"{CARPETA}/{p.name}": p.read_text(encoding="utf-8") for p in carpeta.glob("*.md")})


def git(raiz: Path, *argumentos: str) -> subprocess.CompletedProcess:
    return subprocess.run(["git", *argumentos], cwd=raiz, capture_output=True, text=True, encoding="utf-8")


def cargar_base(raiz: Path, base: str) -> Especificacion | None:
    if git(raiz, "rev-parse", "--verify", "--quiet", base).returncode != 0:
        return None
    nombres = git(raiz, "ls-tree", "-r", "--name-only", base, f"{CARPETA}/").stdout.split()
    return leer_textos({n: git(raiz, "show", f"{base}:{n}").stdout for n in nombres if n.endswith(".md")})


def canonico(prefijo: str, *numeros: str) -> str:
    return "-".join([prefijo.upper(), *(f"{int(n):02d}" for n in numeros)])


def casos_citados(texto: str) -> set[str]:
    return {canonico(m[1], m[2], m[3]) for m in CITA_CASO.finditer(texto)}


def carpeta_proyecto(raiz: Path, sufijo: str) -> Path | None:
    return next((p for p in sorted(raiz.glob(f"*{sufijo}")) if p.is_dir()), None)


def recorrer(base: Path | None, extensiones: tuple[str, ...]):
    if not base or not base.is_dir():
        return
    for carpeta, subcarpetas, archivos in os.walk(base):
        subcarpetas[:] = [s for s in subcarpetas if s not in OMITIR_CARPETAS]
        for nombre in archivos:
            if nombre.endswith(extensiones):
                yield Path(carpeta) / nombre


def es_prueba(ruta: Path) -> bool:
    return "tests" in ruta.parts or ".test." in ruta.name or ".spec." in ruta.name


def archivos_fuente(raiz: Path) -> tuple[list[Path], list[Path]]:
    api, web = carpeta_proyecto(raiz, ".API"), carpeta_proyecto(raiz, ".WEB")
    todos = [*recorrer(api, (".py",)), *recorrer(web, (".ts", ".tsx"))]
    return [p for p in todos if not es_prueba(p)], [p for p in todos if es_prueba(p)]


def citas_en_pruebas(raiz: Path = RAIZ) -> dict[str, list[str]]:
    citas: dict[str, list[str]] = {}
    for ruta in archivos_fuente(raiz)[1]:
        for caso in casos_citados(ruta.read_text(encoding="utf-8", errors="ignore")):
            citas.setdefault(caso, []).append(ruta.relative_to(raiz).as_posix())
    return citas


def ruta_registrada(ruta: str, rutas: str) -> bool:
    camino = re.split(r"[?#]", ruta)[0].strip("/")
    if not camino or re.search(rf"[\"'`]/?{re.escape(camino)}[\"'`]", rutas):
        return True
    return all(re.search(rf"path\s*[=:]\s*[\"'`{{]*/?{re.escape(s)}[\"'`]", rutas) for s in camino.split("/"))


def nivel_trazabilidad(estado: str) -> str | None:
    return {"desa": "advertencia", "operativo": "error"}.get(estado)


def rango(estado: str) -> int:
    return ESTADOS.index(estado) if estado in ESTADOS else -1


class Revision:
    def __init__(self, raiz: Path, esp: Especificacion | None, base: Especificacion | None, para: str | None = None):
        self.raiz, self.esp, self.base, self.para = raiz, esp, base, para
        self.hallazgos: list[Hallazgo] = []
        self.simulado = False

    def error(self, archivo: str, mensaje: str) -> None:
        self.hallazgos.append(Hallazgo("pendiente" if self.simulado else "error", archivo, mensaje))

    def advertencia(self, archivo: str, mensaje: str) -> None:
        self.hallazgos.append(Hallazgo("advertencia", archivo, mensaje))

    def reportar(self, nivel: str | None, archivo: str, mensaje: str) -> None:
        if nivel:
            self.hallazgos.append(Hallazgo(nivel, archivo, mensaje))

    def ejecutar(self) -> list[Hallazgo]:
        self.datos_versionados()
        if self.esp:
            self.documentos()
            self.identificadores()
            self.casos()
            self.completitud()
            self.desaparecidos()
            self.trazabilidad()
        return self.hallazgos

    def datos_versionados(self) -> None:
        resultado = git(self.raiz, "ls-files")
        if resultado.returncode != 0:
            return
        datos = (self.esp.configuracion if self.esp else {}).get("datos") or {}
        api, web = carpeta_proyecto(self.raiz, ".API"), carpeta_proyecto(self.raiz, ".WEB")
        defecto = [f"{p.name}/tests/" for p in (api, web) if p]
        extensiones = tuple(e.lower() for e in datos.get("extensiones") or EXTENSIONES_DATOS)
        sinteticos = tuple(datos.get("sinteticos") or defecto)
        for archivo in resultado.stdout.splitlines():
            if archivo.lower().endswith(extensiones) and not archivo.startswith(sinteticos):
                self.error(archivo, "archivo de datos versionado fuera de las carpetas de datos sintéticos")

    def documentos(self) -> None:
        modelos = {d.id for d in self.esp.clase("MOD")}
        vistos: dict[str, str] = {}
        for d in self.esp.clase("PAN") + self.esp.clase("MOD"):
            esperado = "-".join(Path(d.archivo).name.split("-")[:2])
            if d.id != esperado:
                self.error(d.archivo, f"el id del frontmatter ({d.id or 'vacío'}) no coincide con el archivo ({esperado})")
            if d.id in vistos:
                self.error(d.archivo, f"{d.id} repetido; ya está en {vistos[d.id]}")
            vistos[d.id] = d.archivo
            faltan = [c for c in FRONTMATTER[d.clase] if not d.meta.get(c)]
            if faltan:
                self.error(d.archivo, f"faltan en el frontmatter: {', '.join(faltan)}")
            if d.estado not in (*ESTADOS, "retirado"):
                self.error(d.archivo, f"estado «{d.estado}» no válido: {', '.join(ESTADOS)} o retirado")
            if d.clase == "PAN":
                if d.meta.get("tipo") not in TIPOS_PAN:
                    self.error(d.archivo, f"tipo «{d.meta.get('tipo')}» no válido: {', '.join(TIPOS_PAN)}")
                if d.meta.get("modelo") and d.meta["modelo"] not in modelos:
                    self.error(d.archivo, f"el modelo {d.meta['modelo']} no existe")

    def identificadores(self) -> None:
        vistos: dict[str, Item] = {}
        for item in self.esp.items():
            donde = f"{item.archivo}:{item.linea}"
            if not FORMATO_ID[item.tipo].fullmatch(item.id):
                self.error(donde, f"{item.id} no tiene el formato {FORMATO_ID[item.tipo].pattern}")
            if item.id in vistos:
                otro = vistos[item.id]
                self.error(donde, f"{item.id} repetido; ya está en {otro.archivo}:{otro.linea}")
            vistos[item.id] = item
            if item.retirado and not RETIRO.match(item.texto):
                self.error(donde, f"{item.id} retirado conserva su texto; deja solo «retirado → <reemplazo>»")
        for d in self.esp.documentos:
            for item in d.items:
                donde = f"{item.archivo}:{item.linea}"
                if item.tipo == "CA" and (d.clase != "PAN" or item.id.split("-")[1] != d.id.split("-")[-1]):
                    self.error(donde, f"{item.id} debe estar en el PAN de su número")
                if item.tipo == "CV" and (not item.padre or item.id.split("-")[1] != item.padre.split("-")[1]):
                    self.error(donde, f"{item.id} debe estar bajo el IND de su número")
                if item.tipo == "IND" and d.clase != "MOD":
                    self.error(donde, f"{item.id} va en un MOD")
                if item.tipo == "INT" and d.clase != "INT":
                    self.error(donde, f"{item.id} va en integraciones.md")
                if item.retirado:
                    continue
                if item.tipo == "RN" and not item.estado:
                    self.error(donde, f"{item.id} sin estado: empieza con {' '.join(ESTADOS_RN)}")
                if item.tipo == "CV" and item.clase not in CLASES_CV:
                    self.error(donde, f"{item.id} sin clase: (muestra), (regresión) o (conciliación)")
                tipo_int = item.campos.get("Tipo", "").rstrip(".").lower()
                if item.tipo == "INT" and tipo_int == "pendiente":
                    self.advertencia(donde, f"{item.id} con «Tipo» pendiente: se define antes de que un PAN que la usa pase a desa")
                elif item.tipo == "INT" and tipo_int not in ("automática", "manual"):
                    self.error(donde, f"{item.id} sin «Tipo»: automática, manual o pendiente")
                if item.tipo == "RN" and item.estado == "❓" and d.clase == "RG":
                    self.advertencia(donde, f"{item.id} sigue abierta")

    def casos(self) -> None:
        for item in self.esp.items():
            if item.tipo not in ("CA", "CV") or item.retirado:
                continue
            if "→" not in item.texto:
                self.error(f"{item.archivo}:{item.linea}", f"{item.id} sin «insumo → resultado»")

    def completitud(self) -> None:
        modo = (self.esp.configuracion.get("ado") or {}).get("modo", "ninguno")
        for d in self.esp.clase("PAN") + self.esp.clase("MOD"):
            estado = self.para if self.para and rango(self.para) > rango(d.estado) and d.estado in ESTADOS else d.estado
            self.simulado = estado != d.estado
            self.revisar_estado(d, estado, modo)
            self.simulado = False

    def revisar_estado(self, d: Documento, estado: str, modo: str) -> None:
        nivel = rango(estado)
        if nivel >= rango("mock"):
            faltan = [c for c in VIABILIDAD[d.clase] if not d.campos.get(c)]
            if faltan:
                self.error(d.archivo, f"Viabilidad incompleta para «{estado}»: falta {', '.join(faltan)}")
        if nivel >= rango("desa"):
            self.analisis(d, estado)
            if modo != "ninguno" and str(d.meta.get("ado", "pendiente")) == "pendiente" and not self.simulado:
                self.reportar(nivel_trazabilidad(d.estado), d.archivo, "ado: pendiente")
        if d.clase == "MOD" and estado == "operativo":
            if not d.campos.get("Modelo físico"):
                self.error(d.archivo, "sin «Modelo físico», exigido en operativo: enlaza el documento de modelo-analitico")
            for ind in d.de_tipo("IND"):
                if not any(cv.clase == "conciliación" for cv in self.cvs(d, ind)):
                    self.error(d.archivo, f"{ind.id} sin CV de conciliación, exigido en operativo")
        if d.clase == "PAN" and d.lineas > LIMITE_LINEAS_PAN and not self.simulado:
            self.advertencia(d.archivo, f"{d.lineas} líneas; por encima de {LIMITE_LINEAS_PAN} conviene dividir la pantalla")

    def cvs(self, d: Documento, ind: Item) -> list[Item]:
        return [cv for cv in d.de_tipo("CV") if cv.padre == ind.id]

    def analisis(self, d: Documento, estado: str) -> None:
        abiertas = [rn.id for rn in d.de_tipo("RN") if rn.estado == "❓"]
        if abiertas:
            self.error(d.archivo, f"RN abiertas en «{estado}»: {', '.join(abiertas)}")
        if d.clase == "MOD":
            for ind in d.de_tipo("IND"):
                if not (ind.campos.get("Fórmula") or ind.campos.get("Regla externa")):
                    self.error(d.archivo, f"{ind.id} sin «Fórmula» ni «Regla externa»")
                if not any(cv.clase == "muestra" for cv in self.cvs(d, ind)):
                    self.error(d.archivo, f"{ind.id} sin CV de muestra")
            return
        secciones = d.secciones_funcionales
        if not secciones:
            self.error(d.archivo, "sin secciones (## …)")
        for s in secciones:
            faltan = [c for c in ("Qué ve", "Captura") if not s.campos.get(c)]
            if faltan:
                self.error(d.archivo, f"sección «{s.titulo}» sin {', '.join(faltan)}")
            if s.campos.get("Escribe") and not s.campos.get("Si falla"):
                self.error(d.archivo, f"sección «{s.titulo}» escribe y no dice «Si falla»")
        if d.meta.get("tipo") == "proceso" and not any(s.campos.get("Escribe") for s in secciones):
            self.error(d.archivo, "un proceso dice qué «Escribe» en alguna sección")
        if not d.de_tipo("CA"):
            self.error(d.archivo, "sin CA")

    def desaparecidos(self) -> None:
        if not self.base:
            return
        actuales = {i.id for i in self.esp.items()} | {d.id for d in self.esp.documentos if d.id}
        anteriores = [(i.id, i.archivo) for i in self.base.items()] + [(d.id, d.archivo) for d in self.base.documentos if d.id]
        for id_, archivo in anteriores:
            if id_ not in actuales:
                self.error(archivo, f"{id_} desapareció frente a la base: se marca retirado, no se borra")

    def trazabilidad(self) -> None:
        fuentes, pruebas = archivos_fuente(self.raiz)
        codigo = "\n".join(p.read_text(encoding="utf-8", errors="ignore") for p in fuentes)
        web = [p for p in fuentes if p.suffix in (".ts", ".tsx")]
        frontend = "\n".join(p.read_text(encoding="utf-8", errors="ignore") for p in web)
        rutas = "\n".join(p.read_text(encoding="utf-8") for p in web if p.name in ("App.tsx", "menuItems.tsx"))
        indicadores = {canonico("IND", n) for n in CITA_IND.findall(codigo)}
        citados = set(citas_en_pruebas(self.raiz)) if pruebas else set()
        for d in self.esp.clase("PAN") + self.esp.clase("MOD"):
            nivel = nivel_trazabilidad(d.estado)
            if not nivel:
                continue
            for caso in d.de_tipo("CA") + d.de_tipo("CV"):
                if caso.id not in citados:
                    self.reportar(nivel, d.archivo, f"{caso.id} sin prueba que lo cite")
            if d.clase == "MOD":
                for ind in d.de_tipo("IND"):
                    if ind.id not in indicadores:
                        self.reportar(nivel, d.archivo, f"{ind.id} no se cita en el código")
                continue
            if not ruta_registrada(str(d.meta.get("ruta", "")), rutas):
                self.reportar(nivel, d.archivo, f"la ruta {d.meta.get('ruta')} no está en App.tsx ni en menuItems.tsx")
            codigos = d.meta.get("codigo") or []
            for ruta in [codigos] if isinstance(codigos, str) else codigos:
                if not (self.raiz / ruta).exists():
                    self.reportar(nivel, d.archivo, f"codigo: {ruta} no existe")
            for s in d.secciones_funcionales:
                captura = s.campos.get("Captura", "").strip("` ")
                if captura and not re.search(rf"[\"'`]{re.escape(captura)}[\"'`]", frontend):
                    self.reportar(nivel, d.archivo, f"la captura «{captura}» no aparece como data-testid en el frontend")


def como_json(esp: Especificacion) -> dict:
    def seccion(s: Seccion, d: Documento) -> dict:
        items = [i for i in d.items if i.seccion == s.titulo]
        return {"titulo": s.titulo, "campos": s.campos, "texto": s.texto,
                "rn": [i.como_dict() for i in items if i.tipo == "RN"], "ca": [i.como_dict() for i in items if i.tipo == "CA"]}

    def documento(d: Documento) -> dict:
        datos = {**d.meta, "archivo": d.archivo, "campos": d.campos, "secciones": [seccion(s, d) for s in d.secciones]}
        if d.clase == "MOD":
            datos["indicadores"] = [{**ind.como_dict(), "cv": [cv.como_dict() for cv in d.de_tipo("CV", False) if cv.padre == ind.id]}
                                    for ind in d.de_tipo("IND", False)]
            datos["rn"] = [rn.como_dict() for rn in d.de_tipo("RN", False)]
        return datos

    glosario = next((s.campos for s in esp.readme.secciones if s.titulo == "Glosario"), {}) if esp.readme else {}
    return {
        "generado": datetime.now().isoformat(timespec="seconds"),
        "configuracion": esp.configuracion,
        "glosario": glosario,
        "modelos": [documento(d) for d in esp.clase("MOD")],
        "pantallas": [documento(d) for d in esp.clase("PAN")],
        "reglas_generales": [i.como_dict() for d in esp.clase("RG") for i in d.items],
        "integraciones": [i.como_dict() for d in esp.clase("INT") for i in d.items if i.tipo == "INT"],
    }


def validar(raiz: Path, base: str | None, para: str | None = None) -> tuple[Especificacion | None, list[Hallazgo]]:
    esp = cargar(raiz)
    anterior = cargar_base(raiz, base) if esp and base else None
    return esp, Revision(raiz, esp, anterior, para).ejecutar()


def main(argumentos: list[str] | None = None) -> int:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    parser = argparse.ArgumentParser(description="Valida especificaciones/ y genera especificaciones/especificaciones.json")
    parser.add_argument("--raiz", type=Path, default=RAIZ, help="Raíz del repositorio")
    parser.add_argument("--base", default="main", help="Rama o commit contra el que se buscan IDs desaparecidos")
    parser.add_argument("--para", choices=ESTADOS[1:], help="Lista lo que le falta a cada PAN y MOD para pasar a ese estado, sin cambiarlo")
    opciones = parser.parse_args(argumentos)

    esp, hallazgos = validar(opciones.raiz, opciones.base, opciones.para)
    if esp:
        destino = opciones.raiz / CARPETA / SALIDA
        destino.write_text(json.dumps(como_json(esp), ensure_ascii=False, indent=2), encoding="utf-8")
    else:
        print(f"Sin carpeta {CARPETA}/: solo se revisaron los archivos de datos versionados.")
    for h in sorted(hallazgos, key=lambda h: (h.nivel != "error", h.archivo)):
        print(f"[{h.nivel}] {h.archivo}: {h.mensaje}")
    errores = sum(h.nivel == "error" for h in hallazgos)
    pendientes = sum(h.nivel == "pendiente" for h in hallazgos)
    resumen = f"{errores} error(es), {len(hallazgos) - errores - pendientes} advertencia(s)"
    print(resumen + (f", {pendientes} pendiente(s) para «{opciones.para}»." if opciones.para else "."))
    return 1 if errores else 0


if __name__ == "__main__":
    sys.exit(main())
