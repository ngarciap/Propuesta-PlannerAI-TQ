import json
import subprocess
from pathlib import Path

import pytest

from conftest import escribir
from validar_especificaciones import casos_citados, main, ruta_registrada, validar


def reemplazar(raiz: Path, archivo: str, viejo: str, nuevo: str) -> None:
    ruta = raiz / "especificaciones" / archivo
    texto = ruta.read_text(encoding="utf-8")
    assert viejo in texto
    ruta.write_text(texto.replace(viejo, nuevo), encoding="utf-8")


def git(raiz: Path, *argumentos: str) -> None:
    subprocess.run(["git", "-c", "user.name=prueba", "-c", "user.email=prueba@example.com", *argumentos],
                   cwd=raiz, check=True, capture_output=True)


def commit_inicial(raiz: Path) -> None:
    git(raiz, "init", "-q")
    git(raiz, "add", ".")
    git(raiz, "commit", "-q", "-m", "base")


def hallazgos(raiz: Path, base: str | None = None, nivel: str | None = None) -> list[str]:
    return [f"{h.archivo}: {h.mensaje}" for h in validar(raiz, base)[1] if nivel in (None, h.nivel)]


def errores(raiz: Path, base: str | None = None) -> list[str]:
    return hallazgos(raiz, base, "error")


def test_el_ejemplo_con_su_codigo_y_sus_pruebas_no_tiene_hallazgos(proyecto):
    assert hallazgos(proyecto) == []


def test_el_ejemplo_sin_codigo_solo_advierte_en_desa(ejemplo):
    advertencias = hallazgos(ejemplo, nivel="advertencia")

    assert errores(ejemplo) == []
    assert any("CA-01-01 sin prueba" in a for a in advertencias)
    assert any("IND-01 no se cita en el código" in a for a in advertencias)
    assert any("ventas-resumen" in a for a in advertencias)


def test_borrar_un_id_frente_a_la_base_es_error(proyecto):
    commit_inicial(proyecto)
    reemplazar(proyecto, "PAN-01-tablero-ventas.md", "- **CA-01-08**", "- CA-01-08 borrado:")

    assert any("CA-01-08 desapareció" in e for e in errores(proyecto, "HEAD"))


def test_renumerar_un_id_frente_a_la_base_es_error(proyecto):
    commit_inicial(proyecto)
    reemplazar(proyecto, "PAN-01-tablero-ventas.md", "**CA-01-08**", "**CA-01-09**")

    assert any("CA-01-08 desapareció" in e for e in errores(proyecto, "HEAD"))


def test_retirar_un_id_con_su_reemplazo_no_es_error(proyecto):
    commit_inicial(proyecto)
    reemplazar(proyecto, "PAN-01-tablero-ventas.md",
               "- **CA-01-08** Exportar → `ventas-por-marca.xlsx` con 3 filas: la línea y sus 2 marcas.",
               "- **CA-01-08** retirado → CA-01-07")

    assert errores(proyecto, "HEAD") == []


def test_un_retirado_que_conserva_su_texto_es_error(proyecto):
    reemplazar(proyecto, "PAN-01-tablero-ventas.md", "- **CA-01-08** Exportar", "- **CA-01-08** retirado. Exportar")

    assert any("CA-01-08 retirado conserva su texto" in e for e in errores(proyecto))


def test_un_indicador_repetido_es_error(proyecto):
    reemplazar(proyecto, "MOD-01-ventas.md", "## Lo que no hace", "### IND-01 Otra venta\n\n## Lo que no hace")

    assert any("IND-01 repetido" in e for e in errores(proyecto))


def test_un_indicador_sin_cv_de_muestra_es_error(proyecto):
    reemplazar(proyecto, "MOD-01-ventas.md", "- **CV-03-01** (muestra)", "- **CV-03-01** (regresión)")

    assert any("IND-03 sin CV de muestra" in e for e in errores(proyecto))


def test_un_subtitulo_que_no_es_ind_cierra_el_indicador_anterior(proyecto):
    reemplazar(proyecto, "MOD-01-ventas.md", "## Lo que no hace",
               "### Supuestos\n\n- **CV-03-09** (muestra) Otro caso → 1.\n\n## Lo que no hace")

    assert any("CV-03-09 debe estar bajo el IND de su número" in e for e in errores(proyecto))


def test_un_cv_sin_clase_es_error(proyecto):
    reemplazar(proyecto, "MOD-01-ventas.md", "- **CV-03-01** (muestra)", "- **CV-03-01**")

    assert any("CV-03-01 sin clase" in e for e in errores(proyecto))


def test_un_caso_sin_resultado_es_error(proyecto):
    reemplazar(proyecto, "PAN-02-cargue-presupuesto.md", " → 20 filas, la más reciente primero.", "")

    assert any("CA-02-05 sin «insumo → resultado»" in e for e in errores(proyecto))


def test_una_regla_abierta_impide_desa(proyecto):
    reemplazar(proyecto, "PAN-01-tablero-ventas.md", "**RN-05** 🟨", "**RN-05** ❓")

    assert any("RN abiertas en «desa»: RN-05" in e for e in errores(proyecto))


def test_una_regla_sin_estado_es_error(proyecto):
    reemplazar(proyecto, "reglas-generales.md", "**RN-08** 🟩", "**RN-08**")

    assert any("RN-08 sin estado" in e for e in errores(proyecto))


def test_pasar_de_borrador_exige_la_viabilidad(proyecto):
    reemplazar(proyecto, "PAN-01-tablero-ventas.md", "**Fuera de alcance:** la proyección del cierre del mes.\n", "")

    assert any("Viabilidad incompleta" in e and "Fuera de alcance" in e for e in errores(proyecto))


def test_en_borrador_no_se_exige_la_viabilidad(proyecto):
    reemplazar(proyecto, "PAN-01-tablero-ventas.md", "estado: desa", "estado: borrador")
    reemplazar(proyecto, "PAN-01-tablero-ventas.md", "**Fuera de alcance:** la proyección del cierre del mes.\n", "")

    assert errores(proyecto) == []


def test_un_proceso_que_escribe_dice_que_pasa_si_falla(proyecto):
    reemplazar(proyecto, "PAN-02-cargue-presupuesto.md", "**Si falla:**", "**Cuando falla:**")

    assert any("escribe y no dice «Si falla»" in e for e in errores(proyecto))


def test_una_integracion_sin_tipo_es_error(proyecto):
    reemplazar(proyecto, "integraciones.md", "- **Tipo:** manual.", "- **Tipo:** semiautomática.")

    assert any("INT-02 sin «Tipo»" in e for e in errores(proyecto))


def test_una_integracion_de_tipo_pendiente_solo_advierte(proyecto):
    reemplazar(proyecto, "integraciones.md", "- **Tipo:** manual.", "- **Tipo:** pendiente.")

    assert errores(proyecto) == []
    assert any("INT-02 con «Tipo» pendiente" in a for a in hallazgos(proyecto, nivel="advertencia"))


def test_para_desa_lista_lo_que_falta_sin_fallar(proyecto):
    reemplazar(proyecto, "PAN-01-tablero-ventas.md", "estado: desa", "estado: mock")
    reemplazar(proyecto, "PAN-01-tablero-ventas.md", "**RN-05** 🟨", "**RN-05** ❓")

    pendientes = [f"{h.archivo}: {h.mensaje}" for h in validar(proyecto, None, "desa")[1] if h.nivel == "pendiente"]

    assert errores(proyecto) == []
    assert any("RN abiertas en «desa»: RN-05" in p for p in pendientes)
    assert main(["--raiz", str(proyecto), "--para", "desa"]) == 0


def test_operativo_exige_la_conciliacion_de_cada_indicador(proyecto):
    reemplazar(proyecto, "MOD-01-ventas.md", "estado: desa", "estado: operativo")

    encontrados = errores(proyecto)

    assert any("IND-02 sin CV de conciliación" in e for e in encontrados)
    assert any("IND-03 sin CV de conciliación" in e for e in encontrados)
    assert not any("IND-01 sin CV de conciliación" in e for e in encontrados)


def test_operativo_exige_el_modelo_fisico(proyecto):
    reemplazar(proyecto, "MOD-01-ventas.md", "estado: desa", "estado: operativo")
    reemplazar(proyecto, "MOD-01-ventas.md", "**Modelo físico:**", "**Modelo:**")

    assert any("sin «Modelo físico»" in e for e in errores(proyecto))


def test_en_operativo_la_falta_de_pruebas_es_error(proyecto):
    reemplazar(proyecto, "PAN-01-tablero-ventas.md", "estado: desa", "estado: operativo")
    (proyecto / "Ejemplo.API" / "tests" / "test_casos.py").unlink()

    assert any("CA-01-01 sin prueba que lo cite" in e for e in errores(proyecto))


def test_ado_pendiente_advierte_en_desa_si_el_proyecto_usa_ado(proyecto):
    reemplazar(proyecto, "README.md", "modo: ninguno", "modo: mcp")

    assert errores(proyecto) == []
    assert any("ado: pendiente" in a for a in hallazgos(proyecto, nivel="advertencia"))


def test_los_datos_versionados_fuera_de_las_carpetas_sinteticas_son_error(proyecto):
    escribir(proyecto / "base-real.csv", "a,b\n")
    escribir(proyecto / "captura.json.gz", "")
    escribir(proyecto / "Ejemplo.API" / "tests" / "datos" / "demo.parquet", "")
    commit_inicial(proyecto)

    encontrados = errores(proyecto)

    assert any(e.startswith("base-real.csv") for e in encontrados)
    assert any(e.startswith("captura.json.gz") for e in encontrados)
    assert not any("demo.parquet" in e for e in encontrados)


@pytest.mark.parametrize("rutas, registrada", [
    ("{ path: '/abastecimiento/tablero' }", True),
    ('<Route path="abastecimiento"><Route path="tablero" /></Route>', True),
    ("{ path: '/abastecimiento/otro' }", False),
])
def test_la_ruta_admite_query_y_ancla(rutas, registrada):
    assert ruta_registrada("/abastecimiento/tablero?carga=1", rutas) is registrada
    assert ruta_registrada("/abastecimiento/tablero#cat-ops", rutas) is registrada


def test_reconoce_los_casos_en_nombres_de_prueba():
    assert casos_citados("def test_ca_3_1_carga(): ... test('CV-02-01 recalcula', ...)") == {"CA-03-01", "CV-02-01"}


def test_genera_el_json_que_leen_los_entregables(proyecto):
    assert main(["--raiz", str(proyecto), "--base", "no-existe"]) == 0

    datos = json.loads((proyecto / "especificaciones" / "especificaciones.json").read_text(encoding="utf-8"))
    modelo = datos["modelos"][0]
    proceso = datos["pantallas"][1]

    assert [p["id"] for p in datos["pantallas"]] == ["PAN-01", "PAN-02"]
    assert [i["id"] for i in modelo["indicadores"]] == ["IND-01", "IND-02", "IND-03"]
    assert [cv["clase"] for cv in modelo["indicadores"][0]["cv"]] == ["muestra", "conciliación"]
    assert proceso["secciones"][0]["campos"]["Captura"] == "`presupuesto-cargue`"
    assert "Archivo con columnas distintas" in proceso["secciones"][0]["campos"]["Si falla"]
    assert [i["campos"]["Tipo"] for i in datos["integraciones"]] == ["automática.", "manual."]
    assert "Venta neta" in datos["glosario"]
    assert any(rn["tecnica"] for rn in datos["reglas_generales"])
