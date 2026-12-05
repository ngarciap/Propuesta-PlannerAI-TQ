import argparse
import html
import json
import os
import re
import shutil
import subprocess
import sys
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from dataclasses import asdict, dataclass, field
from datetime import datetime
from pathlib import Path

from validar_especificaciones import cargar as cargar_especificacion, carpeta_proyecto, casos_citados, citas_en_pruebas

RAIZ = Path(__file__).resolve().parents[1]
API = carpeta_proyecto(RAIZ, ".API") or RAIZ / "API"
WEB = carpeta_proyecto(RAIZ, ".WEB") or RAIZ / "WEB"
INFORMES = RAIZ / "informes"
RESULTADOS = INFORMES / ".resultados"
META_COBERTURA = 80.0
SECRETO = re.compile(r"((?:pwd|password)\s*=\s*)(\{(?:[^}]|\}\})*\}|[^;'\s]*)", re.IGNORECASE)


@dataclass
class Prueba:
    nombre: str
    archivo: str
    estado: str
    segundos: float
    mensaje: str = ""
    suite: str = ""


@dataclass
class Suite:
    titulo: str
    ejecutada: bool = True
    motivo: str = ""
    error: str = ""
    pruebas: list[Prueba] = field(default_factory=list)
    cobertura: float | None = None
    archivos_bajo_meta: list[tuple[str, float]] = field(default_factory=list)
    alcance_cobertura: str = ""

    def contar(self, estado: str) -> int:
        return sum(p.estado == estado for p in self.pruebas)

    @property
    def segundos(self) -> float:
        return sum(p.segundos for p in self.pruebas)

    @property
    def fallida(self) -> bool:
        return bool(self.error) or self.contar("fallida") > 0


def git(*argumentos: str) -> str:
    resultado = subprocess.run(["git", *argumentos], cwd=RAIZ, capture_output=True, text=True, encoding="utf-8")
    return resultado.stdout.strip()


def python_api() -> str:
    for relativo in (".venv/Scripts/python.exe", ".venv/bin/python"):
        if (API / relativo).exists():
            return str(API / relativo)
    return sys.executable


def ejecutar(clave: str, comando: list[str], cwd: Path, env: dict[str, str] | None = None) -> int:
    print(f"→ {clave}: {' '.join(comando)}", flush=True)
    with open(RESULTADOS / f"{clave}.log", "w", encoding="utf-8") as log:
        return subprocess.run(comando, cwd=cwd, stdout=log, stderr=subprocess.STDOUT, env={**os.environ, **(env or {})}).returncode


def leer_junit(ruta: Path) -> list[Prueba]:
    pruebas = []
    for caso in ET.parse(ruta).getroot().iter("testcase"):
        falla = caso.find("failure")
        if falla is None:
            falla = caso.find("error")
        omitida = caso.find("skipped")
        if falla is not None:
            estado, mensaje = "fallida", SECRETO.sub(r"\1***", (falla.text or falla.get("message") or "").strip())
        elif omitida is not None:
            estado, mensaje = "omitida", (omitida.get("message") or omitida.text or "").strip()
        else:
            estado, mensaje = "aprobada", ""
        propiedad = caso.find("properties/property[@name='suite']")
        pruebas.append(Prueba(
            nombre=caso.get("name", ""),
            archivo=caso.get("file") or caso.get("classname", ""),
            estado=estado,
            segundos=float(caso.get("time") or 0),
            mensaje=mensaje,
            suite=propiedad.get("value", "") if propiedad is not None else "",
        ))
    return pruebas


def correr_suite(clave: str, titulo: str, comando: list[str], cwd: Path, env: dict[str, str] | None = None) -> Suite:
    junit = RESULTADOS / f"{clave}.xml"
    junit.unlink(missing_ok=True)
    codigo = ejecutar(clave, comando, cwd, env)
    suite = Suite(titulo)
    if junit.exists():
        suite.pruebas = leer_junit(junit)
    if not suite.pruebas and codigo != 0:
        suite.error = f"La suite terminó con código {codigo} sin resultados. Detalle en informes/.resultados/{clave}.log"
    return suite


def bajo_meta(porcentajes: dict[str, float], base: Path) -> list[tuple[str, float]]:
    def relativa(ruta: str) -> str:
        try:
            return Path(ruta).resolve().relative_to(base).as_posix()
        except ValueError:
            return ruta.replace("\\", "/")

    return sorted(((relativa(r), p) for r, p in porcentajes.items() if p < META_COBERTURA), key=lambda x: x[1])


def cobertura_api(suite: Suite, ruta: Path) -> None:
    if ruta.exists():
        datos = json.loads(ruta.read_text(encoding="utf-8"))
        suite.cobertura = datos["totals"]["percent_covered"]
        suite.archivos_bajo_meta = bajo_meta({r: f["summary"]["percent_covered"] for r, f in datos["files"].items()}, API)


def cobertura_web(suite: Suite, ruta: Path) -> None:
    if ruta.exists():
        datos = json.loads(ruta.read_text(encoding="utf-8"))
        suite.cobertura = datos.pop("total")["statements"]["pct"]
        suite.archivos_bajo_meta = bajo_meta({r: f["statements"]["pct"] for r, f in datos.items()}, WEB)


def omitir(titulo: str, motivo: str) -> Suite:
    return Suite(titulo, ejecutada=False, motivo=motivo)


TITULO_INTEGRACION = "Backend · integración (SQL Server)"


def separar_integracion(backend: Suite, solicitada: bool) -> Suite:
    if not solicitada:
        return omitir(TITULO_INTEGRACION, "No solicitada: se ejecuta con --integracion y una base de pruebas")
    integ = Suite(TITULO_INTEGRACION, error=backend.error, pruebas=[p for p in backend.pruebas if p.suite == "integracion"])
    backend.pruebas = [p for p in backend.pruebas if p.suite != "integracion"]
    if integ.pruebas and all(p.estado == "omitida" for p in integ.pruebas):
        return omitir(TITULO_INTEGRACION, integ.pruebas[0].mensaje or "Todas las pruebas se omitieron")
    return integ


def base_de_pruebas() -> dict[str, str]:
    if ejecutar("base-pruebas", [python_api(), str(RAIZ / "scripts" / "entorno_demo.py"), "--base"], RAIZ) != 0:
        print("  No se preparó la base de pruebas: la integración no corre (detalle en informes/.resultados/base-pruebas.log)", flush=True)
        return {}
    lineas = (RESULTADOS / "base-pruebas.log").read_text(encoding="utf-8").strip().splitlines()
    return {"BE_USE_MOCK": "BACK_DB", "BE_DB_NAME": lineas[-1]}


def suites(integracion: bool, e2e: bool) -> list[Suite]:
    npx = shutil.which("npx") or "npx"
    cobertura_api_json = RESULTADOS / "cobertura-api.json"
    cobertura_web_dir = RESULTADOS / "cobertura-web"
    entorno_api = base_de_pruebas() if integracion else {}
    sin_base = integracion and not entorno_api
    seleccion = ["-m", "integracion or not integracion"] if integracion and not sin_base else []

    with ThreadPoolExecutor(max_workers=2) as hilos:
        en_api = hilos.submit(correr_suite, "backend", "Backend · unitarias", [
            python_api(), "-m", "pytest", "-p", "no:cacheprovider", "--tb=short", *seleccion,
            f"--junitxml={RESULTADOS / 'backend.xml'}", "--cov", f"--cov-report=json:{cobertura_api_json}",
        ], API, entorno_api)
        en_web = hilos.submit(correr_suite, "frontend", "Frontend · unitarias", [
            npx, "vitest", "run", "--reporter=default", "--reporter=junit", f"--outputFile.junit={RESULTADOS / 'frontend.xml'}",
            "--coverage.enabled", f"--coverage.reportsDirectory={cobertura_web_dir}",
        ], WEB)
        backend, frontend = en_api.result(), en_web.result()

    integ = (omitir(TITULO_INTEGRACION, "No se preparó la base de pruebas: detalle en informes/.resultados/base-pruebas.log")
             if sin_base else separar_integracion(backend, integracion))
    cobertura_api(backend, cobertura_api_json)
    if integ.ejecutada:
        backend.alcance_cobertura = "unitarias + integración"
    cobertura_web(frontend, cobertura_web_dir / "coverage-summary.json")

    if not e2e:
        pruebas_e2e = omitir("Frontend · E2E (Playwright)", "No solicitada: se ejecuta con --e2e y la aplicación disponible")
    elif not any((WEB / "tests" / "e2e").rglob("*.spec.ts")):
        pruebas_e2e = omitir("Frontend · E2E (Playwright)", "No hay pruebas en tests/e2e")
    else:
        pruebas_e2e = correr_suite("e2e", "Frontend · E2E (Playwright)", [npx, "playwright", "test", "--reporter=junit"], WEB,
                                   {"PLAYWRIGHT_JUNIT_OUTPUT_FILE": str(RESULTADOS / "e2e.xml")})
        for rol in roles_e2e():
            por_rol = correr_suite(f"e2e-rol-{rol}", "", [npx, "playwright", "test", "--reporter=junit"], WEB,
                                   {"E2E_ROL": rol, "PLAYWRIGHT_JUNIT_OUTPUT_FILE": str(RESULTADOS / f"e2e-rol-{rol}.xml")})
            pruebas_e2e.pruebas += por_rol.pruebas
            pruebas_e2e.error = pruebas_e2e.error or por_rol.error

    return [backend, integ, frontend, pruebas_e2e]


def roles_e2e() -> list[str]:
    return sorted({m.group(1) for p in (WEB / "tests" / "e2e").rglob("*.rol-*.spec.ts")
                   if (m := re.search(r"\.rol-([a-z0-9_]+)\.spec\.ts$", p.name))})


def trazabilidad(todas: list[Prueba]) -> list[dict]:
    esp = cargar_especificacion(RAIZ)
    if not esp:
        return []
    citas = citas_en_pruebas(RAIZ)
    filas = []
    for requisito, caso in esp.casos():
        halladas = [p for p in todas if caso.id in casos_citados(p.nombre)]
        if not halladas:
            estado = "no_ejecutada" if caso.id in citas else "sin_prueba"
        elif any(p.estado == "fallida" for p in halladas):
            estado = "fallida"
        elif all(p.estado == "omitida" for p in halladas):
            estado = "omitida"
        else:
            estado = "aprobada"
        pruebas_caso = [p.nombre for p in halladas] or citas.get(caso.id, [])
        filas.append({"requisito": requisito, "caso": caso.id, "pruebas": pruebas_caso, "estado": estado})
    return filas


def veredicto(lista: list[Suite], filas_traza: list[dict]) -> tuple[str, str, list[str]]:
    fallas = [s for s in lista if s.ejecutada and s.fallida]
    if fallas:
        return "error", "No aprobado", [f"{s.titulo}: {s.error or str(s.contar('fallida')) + ' prueba(s) fallida(s)'}" for s in fallas]
    observaciones = [
        f"{s.titulo}: cobertura {s.cobertura:.1f} %, bajo la meta de {META_COBERTURA:.0f} %"
        for s in lista if s.cobertura is not None and s.cobertura < META_COBERTURA
    ]
    sin_prueba = [f"{f['requisito']} / {f['caso']}" for f in filas_traza if f["estado"] in ("sin_prueba", "no_ejecutada", "omitida")]
    if sin_prueba:
        observaciones.append(f"Casos sin prueba aprobada (sin prueba, no ejecutada u omitida): {', '.join(sin_prueba)}")
    if observaciones:
        return "advertencia", "Aprobado con observaciones", observaciones
    return "exito", "Aprobado", ["Todas las pruebas ejecutadas pasaron y la cobertura cumple la meta."]


def tokens_css() -> str:
    tema = re.search(r"@theme\s*\{(.*?)\n\}", (WEB / "src" / "index.css").read_text(encoding="utf-8"), re.S).group(1)
    return "\n".join(f"  {nombre}: {valor};" for nombre, valor in re.findall(r"(--(?:color|font)-[\w-]+):\s*([^;]+);", tema))


ESTADOS = {
    "aprobada": ("exito", "Aprobada"),
    "fallida": ("error", "Fallida"),
    "omitida": ("neutro", "Omitida"),
    "sin_prueba": ("advertencia", "Sin prueba"),
    "no_ejecutada": ("advertencia", "No ejecutada"),
}

e = html.escape


def chip(tono: str, texto: str) -> str:
    return f'<span class="chip {tono}">{e(texto)}</span>'


def pruebas(n: int) -> str:
    return f"{n} prueba" if n == 1 else f"{n} pruebas"


def barra(porcentaje: float, alcance: str) -> str:
    tono = "exito" if porcentaje >= META_COBERTURA else "advertencia"
    return (f'<div class="cobertura"><div class="barra"><div class="relleno {tono}" style="width:{min(porcentaje, 100):.1f}%"></div>'
            f'<div class="meta" style="left:{META_COBERTURA}%" title="Meta {META_COBERTURA:.0f} %"></div></div>'
            f'<span>Cobertura{" " + e(alcance) if alcance else ""} <strong>{porcentaje:.1f} %</strong> · meta {META_COBERTURA:.0f} %</span></div>')


def tarjeta(s: Suite) -> str:
    if not s.ejecutada:
        return f'<article class="suite omitida"><h3>{e(s.titulo)}</h3>{chip("neutro", "No ejecutada")}<p class="motivo">{e(s.motivo)}</p></article>'
    tono, estado = ("error", "Con fallas") if s.fallida else ("exito", "Pasó")
    cifras = "".join(
        f'<div class="cifra {t}"><strong>{s.contar(clave)}</strong><span>{etiqueta}</span></div>'
        for clave, t, etiqueta in (("aprobada", "exito", "aprobadas"), ("fallida", "error", "fallidas"), ("omitida", "neutro", "omitidas"))
    )
    error = f'<p class="motivo">{e(s.error)}</p>' if s.error else ""
    cobertura = barra(s.cobertura, s.alcance_cobertura) if s.cobertura is not None else ""
    return (f'<article class="suite"><h3>{e(s.titulo)}</h3>{chip(tono, estado)}<div class="cifras">{cifras}</div>'
            f'<p class="duracion">{pruebas(len(s.pruebas))} · {s.segundos:.1f} s</p>{cobertura}{error}</article>')


def seccion_fallos(lista: list[Suite]) -> str:
    fallos = [(s, p) for s in lista for p in s.pruebas if p.estado == "fallida"]
    if not fallos:
        return ""
    items = "".join(
        f'<article class="fallo"><h3>{e(p.nombre)}</h3><p class="ubicacion">{e(s.titulo)} · {e(p.archivo)}</p><pre>{e(p.mensaje[:4000])}</pre></article>'
        for s, p in fallos
    )
    return f'<section><h2>Pruebas fallidas</h2>{items}</section>'


def seccion_trazabilidad(filas: list[dict]) -> str:
    if not filas:
        return ""
    cuerpo = "".join(
        f'<tr><td>{e(f["requisito"])}</td><td>{e(f["caso"])}</td><td>{chip(*ESTADOS[f["estado"]])}</td>'
        f'<td>{"<br>".join(f"<code>{e(n)}</code>" for n in f["pruebas"]) or "—"}</td></tr>'
        for f in filas
    )
    return ('<section><h2>Trazabilidad con la especificación</h2><div class="tabla"><table class="ancha"><thead><tr><th>Pantalla o indicador</th><th>Caso</th>'
            f'<th>Estado</th><th>Pruebas</th></tr></thead><tbody>{cuerpo}</tbody></table></div></section>')


def seccion_cobertura(lista: list[Suite]) -> str:
    bloques = "".join(
        f'<details><summary>{e(s.titulo)} · {len(s.archivos_bajo_meta)} archivo(s) bajo {META_COBERTURA:.0f} %</summary>'
        '<div class="tabla"><table><thead><tr><th>Archivo</th><th class="num">Cobertura</th></tr></thead><tbody>'
        + "".join(f'<tr><td><code>{e(r)}</code></td><td class="num">{p:.1f} %</td></tr>' for r, p in s.archivos_bajo_meta)
        + "</tbody></table></div></details>"
        for s in lista if s.archivos_bajo_meta
    )
    return f'<section><h2>Archivos bajo la meta de cobertura</h2>{bloques}</section>' if bloques else ""


def markdown_simple(texto: str) -> str:
    def enlinea(linea: str) -> str:
        return re.sub(r"`([^`]+)`", r"<code>\1</code>", re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", e(linea)))

    partes = []
    for bloque in re.split(r"\n\s*\n", texto.strip()):
        lineas = [l.strip() for l in bloque.splitlines() if l.strip()]
        if lineas and all(l.startswith("- ") for l in lineas):
            partes.append("<ul>" + "".join(f"<li>{enlinea(l[2:])}</li>" for l in lineas) + "</ul>")
        elif lineas and lineas[0].startswith("#"):
            partes.append(f"<h3>{enlinea(lineas[0].lstrip('# '))}</h3>")
            if lineas[1:]:
                partes.append(f"<p>{enlinea(' '.join(lineas[1:]))}</p>")
        elif lineas:
            partes.append(f"<p>{enlinea(' '.join(lineas))}</p>")
    return "".join(partes)


def seccion_detalle(lista: list[Suite]) -> str:
    bloques = "".join(
        f'<details><summary>{e(s.titulo)} · {pruebas(len(s.pruebas))}</summary><div class="tabla"><table class="ancha"><thead><tr><th>Prueba</th>'
        '<th>Archivo</th><th>Estado</th><th class="num">Tiempo</th></tr></thead><tbody>'
        + "".join(f'<tr><td>{e(p.nombre)}</td><td><code>{e(p.archivo)}</code></td><td>{chip(*ESTADOS[p.estado])}</td>'
                  f'<td class="num">{p.segundos:.2f} s</td></tr>' for p in s.pruebas)
        + "</tbody></table></div></details>"
        for s in lista if s.pruebas
    )
    return f'<section><h2>Detalle por suite</h2>{bloques}</section>'


ESTILOS = """
:root {
%TOKENS%
  --exito: var(--color-teal); --exito-fondo: var(--color-success-soft); --exito-texto: var(--color-success-fore);
  --advertencia: var(--color-gold); --advertencia-fondo: var(--color-warning-soft); --advertencia-texto: var(--color-warning-fore);
  --error: var(--color-berry); --error-fondo: var(--color-error-soft); --error-texto: var(--color-error-fore);
  --neutro: var(--color-gray); --neutro-fondo: var(--color-gray-soft); --neutro-texto: var(--color-gray-fore);
}
* { box-sizing: border-box; }
body { margin: 0; background: var(--color-gray-pale); color: var(--color-default); font-family: var(--font-sans); line-height: 1.5; }
main { max-width: 1100px; margin: 0 auto; padding: 32px 16px 48px; }
header.encabezado { background: var(--color-secondary); color: #fff; padding: 28px 16px; }
header.encabezado > div { max-width: 1100px; margin: 0 auto; }
header h1 { margin: 0; font-size: 1.75rem; font-weight: 600; }
header .cambio { margin: 4px 0 16px; color: var(--color-secondary-soft); font-size: 1.05rem; }
dl.meta { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 8px 24px; margin: 0; }
dl.meta dt { font-size: .75rem; text-transform: uppercase; letter-spacing: .04em; color: var(--color-secondary-soft); }
dl.meta dd { margin: 0; font-weight: 600; overflow-wrap: anywhere; }
h2 { font-size: 1.25rem; color: var(--color-secondary); margin: 40px 0 12px; }
h3 { font-size: 1rem; margin: 0 0 8px; }
.veredicto { border-radius: 12px; padding: 20px 24px; border-left: 8px solid; }
.veredicto.exito { background: var(--exito-fondo); color: var(--exito-texto); border-color: var(--exito); }
.veredicto.advertencia { background: var(--advertencia-fondo); color: var(--advertencia-texto); border-color: var(--advertencia); }
.veredicto.error { background: var(--error-fondo); color: var(--error-texto); border-color: var(--error); }
.veredicto p.titulo { margin: 0; font-size: 1.6rem; font-weight: 700; }
.veredicto ul { margin: 8px 0 0; padding-left: 20px; }
.suites { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px; }
.suite, .fallo, details, .notas { background: #fff; border: 1px solid var(--color-gray-soft); border-radius: 12px; padding: 16px; }
.suite.omitida { background: var(--color-gray-soft); }
.chip { display: inline-block; padding: 2px 10px; border-radius: 999px; font-size: .78rem; font-weight: 600; white-space: nowrap; }
.chip.exito { background: var(--exito-fondo); color: var(--exito-texto); }
.chip.advertencia { background: var(--advertencia-fondo); color: var(--advertencia-texto); }
.chip.error { background: var(--error-fondo); color: var(--error-texto); }
.chip.neutro { background: var(--neutro-fondo); color: var(--neutro-texto); }
.suite.omitida .chip.neutro { background: #fff; }
.cifras { display: flex; gap: 8px; margin: 14px 0 6px; }
.cifra { flex: 1; text-align: center; border-radius: 8px; padding: 6px 0; background: var(--color-gray-pale); }
.cifra strong { display: block; font-size: 1.5rem; line-height: 1.1; }
.cifra.exito strong { color: var(--exito); }
.cifra.error strong { color: var(--error); }
.cifra.neutro strong { color: var(--neutro); }
.cifra span, .duracion, .motivo, .ubicacion { font-size: .82rem; color: var(--color-gray); }
.duracion { margin: 4px 0 10px; }
.cobertura span { font-size: .82rem; }
.barra { position: relative; height: 10px; border-radius: 999px; background: var(--color-gray-soft); margin-bottom: 4px; }
.relleno { height: 100%; border-radius: 999px; }
.relleno.exito { background: var(--exito); }
.relleno.advertencia { background: var(--advertencia); }
.barra .meta { position: absolute; top: -3px; bottom: -3px; width: 2px; background: var(--color-secondary); }
.fallo { border-left: 6px solid var(--error); margin-bottom: 12px; }
.fallo pre { margin: 8px 0 0; padding: 12px; background: var(--color-gray-pale); border-radius: 8px; font-size: .8rem; white-space: pre-wrap; overflow-wrap: anywhere; max-height: 320px; overflow: auto; }
.tabla { overflow-x: auto; background: #fff; border: 1px solid var(--color-gray-soft); border-radius: 12px; }
table { width: 100%; border-collapse: collapse; font-size: .88rem; }
th, td { text-align: left; padding: 8px 12px; border-bottom: 1px solid var(--color-gray-soft); vertical-align: top; }
th { background: var(--color-primary-pale); color: var(--color-secondary); font-weight: 600; }
tr:last-child td { border-bottom: 0; }
.num { text-align: right; white-space: nowrap; }
code { font-family: Consolas, "SFMono-Regular", monospace; font-size: .82em; overflow-wrap: anywhere; }
table.ancha { min-width: 640px; }
table.ancha code { overflow-wrap: normal; }
details { margin-bottom: 12px; padding: 0; }
details summary { cursor: pointer; padding: 12px 16px; font-weight: 600; }
details .tabla { border: 0; border-top: 1px solid var(--color-gray-soft); border-radius: 0 0 12px 12px; }
.notas p, .notas ul { margin: 0 0 10px; }
footer { margin-top: 40px; font-size: .82rem; color: var(--color-gray); }
footer code { background: var(--color-gray-soft); padding: 2px 6px; border-radius: 4px; }
@media print {
  body { background: #fff; }
  header.encabezado { background: #fff; color: var(--color-secondary); border-bottom: 3px solid var(--color-secondary); }
  header .cambio, dl.meta dt { color: var(--color-gray); }
  .suite, .fallo, details, .tabla { break-inside: avoid; }
}
"""


def renderizar(cambio: str, lista: list[Suite], filas_traza: list[dict], notas: str, comando: str) -> str:
    tono, titulo, razones = veredicto(lista, filas_traza)
    rama, commit = git("rev-parse", "--abbrev-ref", "HEAD"), git("rev-parse", "--short", "HEAD")
    pendientes = " · con cambios sin commit" if git("status", "--porcelain") else ""
    meta = {
        "Rama": rama,
        "Commit base": commit + pendientes,
        "Fecha": datetime.now().strftime("%Y-%m-%d %H:%M"),
        "Ejecutó": git("config", "user.name") or "—",
    }
    meta_html = "".join(f"<div><dt>{e(k)}</dt><dd>{e(v)}</dd></div>" for k, v in meta.items())
    notas_html = f'<section><h2>Observaciones</h2><div class="notas">{markdown_simple(notas)}</div></section>' if notas.strip() else ""
    razones_html = "".join(f"<li>{e(r)}</li>" for r in razones)
    return f"""<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Informe de pruebas · {e(cambio)}</title>
<style>{ESTILOS.replace("%TOKENS%", tokens_css())}</style>
</head>
<body>
<header class="encabezado"><div>
<h1>Informe de pruebas</h1>
<p class="cambio">{e(cambio)}</p>
<dl class="meta">{meta_html}</dl>
</div></header>
<main>
<section class="veredicto {tono}"><p class="titulo">{e(titulo)}</p><ul>{razones_html}</ul></section>
<section><h2>Resultado por suite</h2><div class="suites">{"".join(tarjeta(s) for s in lista)}</div></section>
{seccion_fallos(lista)}
{seccion_trazabilidad(filas_traza)}
{notas_html}
{seccion_cobertura(lista)}
{seccion_detalle(lista)}
<footer>Generado con <code>{e(comando)}</code>. Resultados crudos en <code>informes/.resultados/</code> (no se versionan).</footer>
</main>
</body>
</html>
"""


def nombre_cambio(texto: str) -> str:
    return re.sub(r"[^\w.-]+", "-", texto, flags=re.UNICODE).strip("-") or "sin-rama"


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    parser = argparse.ArgumentParser(description="Ejecuta las pruebas y genera informes/<cambio>/informe.html")
    parser.add_argument("--cambio", help="Nombre del cambio (por defecto, la rama actual)")
    parser.add_argument("--integracion", action="store_true", help="Incluye pytest -m integracion (requiere BE_USE_MOCK=BACK_DB)")
    parser.add_argument("--e2e", action="store_true", help="Incluye Playwright (requiere la aplicación disponible)")
    parser.add_argument("--sin-ejecutar", action="store_true", help="Regenera el HTML con los resultados de la última ejecución")
    argumentos = parser.parse_args()

    cambio = nombre_cambio(argumentos.cambio or git("rev-parse", "--abbrev-ref", "HEAD"))
    carpeta = INFORMES / cambio
    carpeta.mkdir(parents=True, exist_ok=True)
    RESULTADOS.mkdir(parents=True, exist_ok=True)

    ultima = RESULTADOS / "suites.json"
    if argumentos.sin_ejecutar:
        if not ultima.exists():
            parser.error("No hay una ejecución previa en informes/.resultados/")
        guardado = json.loads(ultima.read_text(encoding="utf-8"))
        lista = [Suite(**{**s, "pruebas": [Prueba(**p) for p in s["pruebas"]]}) for s in guardado["suites"]]
        comando = guardado["comando"]
    else:
        lista = suites(argumentos.integracion, argumentos.e2e)
        comando = " ".join(["python scripts/informe_pruebas.py", *sys.argv[1:]])
        ultima.write_text(json.dumps({"comando": comando, "suites": [asdict(s) for s in lista]}, ensure_ascii=False), encoding="utf-8")
    filas_traza = trazabilidad([p for s in lista for p in s.pruebas])
    notas = (carpeta / "notas.md").read_text(encoding="utf-8") if (carpeta / "notas.md").exists() else ""
    (carpeta / "informe.html").write_text(renderizar(cambio, lista, filas_traza, notas, comando), encoding="utf-8")

    tono, titulo, _ = veredicto(lista, filas_traza)
    print(f"{titulo}: {(carpeta / 'informe.html').relative_to(RAIZ).as_posix()}")
    return 1 if tono == "error" else 0


if __name__ == "__main__":
    sys.exit(main())
