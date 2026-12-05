import argparse
import html
import json
import re
import sys
from pathlib import Path

from validar_especificaciones import RAIZ, cargar, como_json

SALIDA = Path("temp") / "workitems-ado"
NO_VAN = {"ADO", "Captura", "Insumo"}
NO_SON_SECCIONES = {"Historial", "Lo que no hace", "Indicadores", "Glosario"}
PREFIJO = re.compile(r"^((?:PAN|MOD|IND)-\d+)\s*·")


def id_ado(valor) -> int | None:
    texto = str(valor or "").strip()
    return int(texto) if texto.isdigit() else None


def activos(items: list[dict]) -> list[dict]:
    return [i for i in items or [] if not i.get("retirado")]


def en_linea(texto: str) -> str:
    texto = html.escape(texto, quote=False)
    texto = re.sub(r"`([^`]+)`", r"<code>\1</code>", texto)
    return re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", texto)


def bloque_html(texto: str) -> str:
    partes, lista = [], None
    cerrar = lambda: partes.append(f"<{lista[0]}>{''.join(lista[1])}</{lista[0]}>")
    for linea in texto.split("\n"):
        m = re.match(r"^(?:([-*])|(\d+)\.)\s+(.*)$", linea.strip())
        etiqueta = ("ul" if m[1] else "ol") if m else None
        if lista and etiqueta != lista[0]:
            cerrar()
            lista = None
        if m:
            lista = lista or (etiqueta, [])
            lista[1].append(f"<li>{en_linea(m[3])}</li>")
        elif linea.strip():
            texto_previo = partes and not partes[-1].startswith(("<ul>", "<ol>"))
            partes.append(("<br>" if texto_previo else "") + en_linea(linea.strip()))
    if lista:
        cerrar()
    return "".join(partes)


def como_html(pares: list[tuple[str, str]]) -> str:
    salida = []
    for rotulo, valor in pares:
        cuerpo = bloque_html(valor)
        en_parrafo = not cuerpo.startswith(("<ul>", "<ol>"))
        salida.append(f"<p><strong>{html.escape(rotulo)}:</strong> {cuerpo}</p>" if en_parrafo
                      else f"<p><strong>{html.escape(rotulo)}:</strong></p>{cuerpo}")
    return "".join(salida)


def como_md(pares: list[tuple[str, str]]) -> str:
    return "\n\n".join(f"**{r}:**" + ("\n" if "\n" in v or v.lstrip().startswith(("- ", "1. ")) else " ") + v
                       for r, v in pares)


def lista(items: list[dict]) -> str:
    return "\n".join(f"- **{i['id']}** {i['texto']}" for i in items)


def workitem(clave, tipo, titulo, padre, ado, descripcion, criterios, archivo, donde) -> dict:
    return {"clave": clave, "tipo": tipo, "titulo": titulo, "padre": padre, "id": id_ado(ado),
            "descripcion": como_html(descripcion), "descripcion_md": como_md(descripcion),
            "criterios": bloque_html(criterios), "criterios_md": criterios,
            "escribir_id_en": {"archivo": archivo, "donde": donde}}


def de_pantalla(p: dict) -> list[dict]:
    c = p.get("campos", {})
    secciones = [s for s in p.get("secciones", []) if s["titulo"] not in NO_SON_SECCIONES]
    reglas = [r for s in secciones for r in activos(s.get("rn"))]
    pares = [(k, c[k]) for k in ("Objetivo", "Quién lo usa", "Fuera de alcance") if c.get(k)]
    pares += [("Tipo", p.get("tipo", "")), ("Ruta", f"`{p.get('ruta', '')}`"), ("Roles", ", ".join(map(str, p.get("roles", [])))),
              ("Modelo", str(p.get("modelo") or "—")), ("Especificación", f"`{p['archivo']}`")]
    if reglas:
        pares.append(("Reglas", lista(reglas)))
    salida = [workitem(p["id"], "Feature", f"{p['id']} · {p['nombre']}", "EPIC", p.get("ado"), pares, "", p["archivo"],
                       "frontmatter, `ado:`")]
    for s in secciones:
        campos = [(k, v) for k, v in s["campos"].items() if k not in NO_VAN]
        campos += [("Reglas", lista(activos(s.get("rn"))))] if activos(s.get("rn")) else []
        salida.append(workitem(f"{p['id']}#{s['titulo']}", "User Story", f"{p['id']} · {s['titulo']}", p["id"], s["campos"].get("ADO"), campos,
                               lista(activos(s.get("ca"))), p["archivo"], f"sección «{s['titulo']}», línea `**ADO:**`"))
    return salida


def de_modelo(m: dict) -> list[dict]:
    pares = [(k, v) for k, v in m.get("campos", {}).items() if k not in NO_VAN]
    pares.append(("Especificación", f"`{m['archivo']}`"))
    if activos(m.get("rn")):
        pares.append(("Reglas", lista(activos(m.get("rn")))))
    salida = [workitem(m["id"], "Feature", f"{m['id']} · {m['nombre']}", "EPIC", m.get("ado"), pares, "", m["archivo"],
                       "frontmatter, `ado:`")]
    for ind in activos(m.get("indicadores")):
        campos = [(k, v) for k, v in ind["campos"].items() if k not in NO_VAN]
        salida.append(workitem(ind["id"], "User Story", f"{ind['id']} · {ind['nombre']}", m["id"], ind["campos"].get("ADO"),
                               campos, lista(activos(ind.get("cv"))), m["archivo"], f"indicador {ind['id']}, línea `**ADO:**`"))
    return salida


def retirados(datos: dict) -> list[dict]:
    salida = [{"clave": d["id"], "id": id_ado(d.get("ado")), "archivo": d["archivo"]}
              for d in datos["modelos"] + datos["pantallas"] if d.get("estado") == "retirado"]
    salida += [{"clave": i["id"], "id": None, "archivo": m["archivo"]}
               for m in datos["modelos"] for i in m.get("indicadores", []) if i.get("retirado")]
    return salida


def proponer(datos: dict) -> dict:
    ado = datos["configuracion"].get("ado") or {}
    vigentes = lambda docs: [d for d in docs if d.get("estado") != "retirado"]
    items = [w for m in vigentes(datos["modelos"]) for w in de_modelo(m)]
    items += [w for p in vigentes(datos["pantallas"]) for w in de_pantalla(p)]
    return {"modo": ado.get("modo", "ninguno"), "proyecto": ado.get("proyecto", ""), "area_path": ado.get("area_path", ""),
            "epic": id_ado(ado.get("epic")), "workitems": items, "retirados": retirados(datos)}


def texto_plano(valor: str) -> str:
    sin_etiquetas = re.sub(r"<(br|/p|/li|/div|/h\d)\s*/?>", "\n", valor or "", flags=re.I)
    sin_etiquetas = html.unescape(re.sub(r"<[^>]+>", " ", sin_etiquetas))
    return "\n".join(" ".join(l.split()) for l in sin_etiquetas.split("\n") if l.strip())


def se_perderia(actual: str, propuesto: str) -> list[str]:
    nuevo = " ".join(texto_plano(propuesto).split())
    return [linea for linea in texto_plano(actual).split("\n") if linea not in nuevo]


def comparar(propuesta: dict, actuales: list[dict]) -> dict:
    por_id = {a["id"]: a for a in actuales}
    por_titulo = {a.get("titulo", ""): a for a in actuales}
    retirados = {r["clave"] for r in propuesta["retirados"]}
    usados, diff = set(), {"crear": [], "actualizar": [], "sin_cambio": [], "retirados": [], "sin_correspondencia": []}
    for w in propuesta["workitems"]:
        actual = por_id.get(w["id"]) if w["id"] else por_titulo.get(w["titulo"])
        if not actual:
            diff["crear"].append({"titulo": w["titulo"], "tipo": w["tipo"], "padre": w["padre"], "escribir_id_en": w["escribir_id_en"],
                                  **({"aviso": f"el ID {w['id']} de la especificación no está entre los leídos de ADO"} if w["id"] else {})})
            continue
        usados.add(actual["id"])
        cambios = {}
        for campo in ("titulo", "descripcion", "criterios"):
            if texto_plano(actual.get(campo, "")) != texto_plano(w[campo]):
                cambios[campo] = {"actual": texto_plano(actual.get(campo, "")), "propuesto": texto_plano(w[campo]),
                                  "se_perderia": se_perderia(actual.get(campo, ""), w[campo])}
        registro = {"id": actual["id"], "titulo": w["titulo"], "tipo": w["tipo"]}
        if actual.get("tipo") and actual["tipo"] != w["tipo"]:
            registro["aviso"] = f"en ADO es {actual['tipo']}, la especificación espera {w['tipo']}"
        if not w["id"]:
            registro["escribir_id_en"] = w["escribir_id_en"]
        (diff["actualizar"] if cambios else diff["sin_cambio"]).append({**registro, **({"cambios": cambios} if cambios else {})})
    for a in actuales:
        if a["id"] in usados:
            continue
        m = PREFIJO.match(a.get("titulo", ""))
        destino = "retirados" if m and m[1] in retirados else "sin_correspondencia"
        diff[destino].append({"id": a["id"], "titulo": a.get("titulo", ""), "tipo": a.get("tipo", ""), "estado": a.get("estado", "")})
    for r in propuesta["retirados"]:
        if r["id"] and r["id"] not in {x["id"] for x in diff["retirados"]}:
            diff["retirados"].append({"id": r["id"], "titulo": r["clave"], "archivo": r["archivo"]})
    return diff


def handoff(propuesta: dict) -> str:
    epic = propuesta["epic"] or "pendiente"
    lineas = [f"# Work Items para cargar en Azure DevOps", "",
              f"Proyecto `{propuesta['proyecto']}` · Area Path `{propuesta['area_path']}` · Epic {epic}", ""]
    if not propuesta["epic"]:
        lineas += ["## Antes de empezar: el Epic", "",
                   "Si el Epic del producto todavía no existe, créalo en el Area Path del proyecto con el nombre del producto. "
                   "Anota su ID en `especificaciones/README.md` → `ado.epic` y vuelve a correr `scripts/workitems_ado.py`: "
                   "los Features van bajo él.", ""]
    lineas += ["Crea primero cada Feature bajo el Epic y luego sus User Stories. Las Tasks las crea el equipo. Al crear cada Work Item, "
               "anota su ID donde indica «ID en la especificación».", ""]
    for w in propuesta["workitems"]:
        nivel = "##" if w["tipo"] == "Feature" else "###"
        destino = w["escribir_id_en"]
        lineas += [f"{nivel} {w['tipo']} · {w['titulo']}", "",
                   f"- ID actual: {w['id'] or 'pendiente'}",
                   f"- Padre: {'el Epic' if w['padre'] == 'EPIC' else 'el Feature ' + w['padre']}",
                   f"- ID en la especificación: `{destino['archivo']}`, {destino['donde']}", "",
                   "**Descripción**", "", w["descripcion_md"], ""]
        if w["criterios_md"]:
            lineas += ["**Criterios de aceptación**", "", w["criterios_md"], ""]
    if propuesta["retirados"]:
        lineas += ["## Retirados en la especificación", "", "Su Work Item lo cierra el responsable; el skill no borra ni cierra.", ""]
        lineas += [f"- {r['clave']} (`{r['archivo']}`): Work Item {r['id'] or 'sin ID registrado'}" for r in propuesta["retirados"]]
    return "\n".join(lineas).rstrip() + "\n"


def main(argumentos: list[str] | None = None) -> int:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    parser = argparse.ArgumentParser(description="Arma los Work Items de ADO (Feature y User Story) desde especificaciones/: "
                                                 "propuesta.json, handoff.md y, con --actuales, diff.json")
    parser.add_argument("--raiz", type=Path, default=RAIZ, help="Raíz del repositorio")
    parser.add_argument("--salida", type=Path, help="Carpeta de salida (por defecto <raíz>/temp/workitems-ado)")
    parser.add_argument("--actuales", type=Path, help="JSON con los Work Items leídos de ADO: [{id, tipo, titulo, estado, descripcion, criterios}]")
    opciones = parser.parse_args(argumentos)

    esp = cargar(opciones.raiz)
    if not esp:
        print("No hay carpeta especificaciones/.")
        return 1
    propuesta = proponer(como_json(esp))
    salida = opciones.salida or opciones.raiz / SALIDA
    salida.mkdir(parents=True, exist_ok=True)
    (salida / "propuesta.json").write_text(json.dumps(propuesta, ensure_ascii=False, indent=2), encoding="utf-8")
    (salida / "handoff.md").write_text(handoff(propuesta), encoding="utf-8")
    features = sum(w["tipo"] == "Feature" for w in propuesta["workitems"])
    print(f"Modo {propuesta['modo']} · {features} Feature · {len(propuesta['workitems']) - features} User Story · "
          f"{len(propuesta['retirados'])} retirados · Epic {propuesta['epic'] or 'pendiente'} → {salida}")
    if opciones.actuales:
        diff = comparar(propuesta, json.loads(opciones.actuales.read_text(encoding="utf-8")))
        (salida / "diff.json").write_text(json.dumps(diff, ensure_ascii=False, indent=2), encoding="utf-8")
        print(" · ".join(f"{k.replace('_', ' ')} {len(v)}" for k, v in diff.items()))
    return 0


if __name__ == "__main__":
    sys.exit(main())
