import json
from pathlib import Path

from validar_especificaciones import cargar, como_json
from workitems_ado import comparar, handoff, main, proponer


def editar(raiz: Path, nombre: str, antes: str, despues: str) -> None:
    ruta = raiz / "especificaciones" / nombre
    ruta.write_text(ruta.read_text(encoding="utf-8").replace(antes, despues, 1), encoding="utf-8")


def propuesta_de(raiz: Path) -> dict:
    return proponer(como_json(cargar(raiz)))


def por_titulo(propuesta: dict) -> dict:
    return {w["titulo"]: w for w in propuesta["workitems"]}


def test_cada_pan_y_mod_es_un_feature_y_sus_secciones_e_indicadores_user_stories(ejemplo):
    propuesta = propuesta_de(ejemplo)
    items = por_titulo(propuesta)
    claves = [w["clave"] for w in propuesta["workitems"]]

    assert len(claves) == len(set(claves))
    assert items["PAN-01 · Filtros"]["clave"] == "PAN-01#Filtros"

    assert [t for t, w in items.items() if w["tipo"] == "Feature"] == [
        "MOD-01 · Ventas y presupuesto", "PAN-01 · Tablero de ventas", "PAN-02 · Cargue del presupuesto"]
    assert items["IND-01 · Venta neta"]["padre"] == "MOD-01"
    assert "CV-01-01" in items["IND-01 · Venta neta"]["criterios"]
    filtros = items["PAN-01 · Filtros"]
    assert filtros["padre"] == "PAN-01"
    assert "CA-01-01" in filtros["criterios"]
    assert "Captura" not in filtros["descripcion"] and "Insumo" not in filtros["descripcion"]
    assert "<ul><li>Período" in filtros["descripcion"]


def test_los_ids_de_ado_se_leen_del_frontmatter_y_de_la_linea_ado(ejemplo):
    editar(ejemplo, "PAN-01-tablero-ventas.md", "ado: pendiente", "ado: 1234")
    editar(ejemplo, "PAN-01-tablero-ventas.md", "**Captura:** `ventas-filtros`", "**Captura:** `ventas-filtros`\n**ADO:** 1240")
    editar(ejemplo, "README.md", "epic: pendiente", "epic: 1000")

    propuesta = propuesta_de(ejemplo)
    items = por_titulo(propuesta)

    assert propuesta["epic"] == 1000
    assert items["PAN-01 · Tablero de ventas"]["id"] == 1234
    assert items["PAN-01 · Filtros"]["id"] == 1240
    assert "ADO" not in items["PAN-01 · Filtros"]["descripcion"]
    assert items["PAN-01 · Resumen del mes"]["id"] is None


def test_el_diff_separa_crear_actualizar_sin_cambio_retirados_y_huerfanos(ejemplo):
    editar(ejemplo, "PAN-01-tablero-ventas.md", "ado: pendiente", "ado: 1234")
    editar(ejemplo, "PAN-02-cargue-presupuesto.md", "estado: desa", "estado: retirado")
    editar(ejemplo, "PAN-02-cargue-presupuesto.md", "ado: pendiente", "ado: 2000")
    propuesta = propuesta_de(ejemplo)
    items = por_titulo(propuesta)
    feature, resumen = items["PAN-01 · Tablero de ventas"], items["PAN-01 · Resumen del mes"]
    actuales = [
        {"id": 1234, "tipo": "Feature", "titulo": feature["titulo"], "descripcion": feature["descripcion"], "criterios": ""},
        {"id": 1250, "tipo": "User Story", "titulo": resumen["titulo"],
         "descripcion": resumen["descripcion"] + "<p>Nota del equipo: validar con Finanzas</p>", "criterios": resumen["criterios"]},
        {"id": 2001, "tipo": "User Story", "titulo": "PAN-02 · Cargue del archivo", "estado": "Active"},
        {"id": 3000, "tipo": "User Story", "titulo": "Investigar fuente de devoluciones"},
    ]

    diff = comparar(propuesta, actuales)

    assert [x["id"] for x in diff["sin_cambio"]] == [1234]
    actualizar = diff["actualizar"][0]
    assert actualizar["id"] == 1250
    assert actualizar["cambios"]["descripcion"]["se_perderia"] == ["Nota del equipo: validar con Finanzas"]
    assert actualizar["escribir_id_en"]["donde"] == "sección «Resumen del mes», línea `**ADO:**`"
    assert {x["id"] for x in diff["retirados"]} == {2000, 2001}
    assert [x["id"] for x in diff["sin_correspondencia"]] == [3000]
    assert "PAN-01 · Filtros" in [x["titulo"] for x in diff["crear"]]
    assert "PAN-02 · Cargue del archivo" not in [x["titulo"] for x in diff["crear"]]


def test_el_handoff_dice_donde_anotar_cada_id(ejemplo):
    texto = handoff(propuesta_de(ejemplo))

    assert "## Feature · PAN-02 · Cargue del presupuesto" in texto
    assert "### User Story · PAN-02 · Cargue del archivo" in texto
    assert "`especificaciones/PAN-02-cargue-presupuesto.md`, sección «Cargue del archivo», línea `**ADO:**`" in texto
    assert "**Criterios de aceptación**" in texto


def test_sin_epic_el_handoff_empieza_por_crearlo_y_con_epic_no(ejemplo):
    assert "## Antes de empezar: el Epic" in handoff(propuesta_de(ejemplo))

    editar(ejemplo, "README.md", "epic: pendiente", "epic: 1000")

    assert "Antes de empezar" not in handoff(propuesta_de(ejemplo))


def test_main_deja_la_propuesta_el_handoff_y_el_diff(ejemplo, tmp_path):
    actuales = tmp_path / "actuales.json"
    actuales.write_text("[]", encoding="utf-8")
    salida = tmp_path / "salida"

    assert main(["--raiz", str(ejemplo), "--salida", str(salida), "--actuales", str(actuales)]) == 0

    assert len(json.loads((salida / "propuesta.json").read_text(encoding="utf-8"))["workitems"]) == 11
    assert len(json.loads((salida / "diff.json").read_text(encoding="utf-8"))["crear"]) == 11
    assert (salida / "handoff.md").is_file()
