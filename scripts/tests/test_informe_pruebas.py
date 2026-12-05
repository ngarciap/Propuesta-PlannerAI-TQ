import informe_pruebas
from informe_pruebas import Prueba, Suite, roles_e2e, trazabilidad, veredicto


def test_la_trazabilidad_cruza_los_casos_con_las_pruebas_ejecutadas(proyecto, monkeypatch):
    monkeypatch.setattr(informe_pruebas, "RAIZ", proyecto)
    ejecutadas = [
        Prueba("test_ca_01_01_abre_en_el_ultimo_mes", "tests/test_casos.py", "aprobada", 0.1),
        Prueba("FiltrosVentas > CA-01-02 reinicia la marca", "Filtros.test.tsx", "fallida", 0.1),
        Prueba("test_cv_02_01_cumplimiento_de_la_linea[nivel]", "tests/test_casos.py", "omitida", 0.1),
    ]

    filas = {f["caso"]: f for f in trazabilidad(ejecutadas)}

    assert filas["CA-01-01"]["estado"] == "aprobada"
    assert filas["CA-01-02"]["estado"] == "fallida"
    assert filas["CV-02-01"]["requisito"] == "IND-02"
    assert filas["CV-02-01"]["estado"] == "omitida"
    assert filas["CA-01-03"]["estado"] == "no_ejecutada"
    assert filas["CA-01-03"]["pruebas"] == ["Ejemplo.API/tests/test_casos.py"]


def test_un_caso_que_ninguna_prueba_cita_queda_sin_prueba(ejemplo, monkeypatch):
    monkeypatch.setattr(informe_pruebas, "RAIZ", ejemplo)

    filas = {f["caso"]: f for f in trazabilidad([])}

    assert filas["CA-02-05"]["estado"] == "sin_prueba"
    assert filas["CA-02-05"]["requisito"] == "PAN-02"


def test_sin_especificacion_no_hay_trazabilidad(tmp_path, monkeypatch):
    monkeypatch.setattr(informe_pruebas, "RAIZ", tmp_path)

    assert trazabilidad([]) == []


def test_cada_rol_con_specs_propios_tiene_su_pasada_de_e2e(tmp_path, monkeypatch):
    e2e = tmp_path / "tests" / "e2e"
    e2e.mkdir(parents=True)
    for nombre in ("pan-01.spec.ts", "pan-02.rol-user.spec.ts", "pan-03.rol-user.spec.ts", "pan-04.rol-admin.spec.ts"):
        (e2e / nombre).write_text("", encoding="utf-8")
    monkeypatch.setattr(informe_pruebas, "WEB", tmp_path)

    assert roles_e2e() == ["admin", "user"]


def test_sin_base_de_pruebas_la_integracion_no_corre_contra_la_base_configurada(monkeypatch):
    comandos = []

    def correr(clave, titulo, comando, cwd, env=None):
        comandos.append((clave, comando, env))
        return Suite(titulo)

    monkeypatch.setattr(informe_pruebas, "base_de_pruebas", lambda: {})
    monkeypatch.setattr(informe_pruebas, "correr_suite", correr)

    backend, integ, _, _ = informe_pruebas.suites(integracion=True, e2e=False)

    comando_backend, env_backend = next((c, e) for clave, c, e in comandos if clave == "backend")
    assert "integracion or not integracion" not in comando_backend
    assert not env_backend
    assert not integ.ejecutada and "No se preparó la base de pruebas" in integ.motivo


def test_un_caso_con_su_prueba_omitida_no_deja_el_veredicto_en_aprobado():
    suites = [Suite("Backend · unitarias", pruebas=[Prueba("test_cv_02_01", "t.py", "omitida", 0.1)], cobertura=95.0)]
    filas = [{"requisito": "IND-02", "caso": "CV-02-01", "pruebas": ["test_cv_02_01"], "estado": "omitida"}]

    tipo, texto, observaciones = veredicto(suites, filas)

    assert (tipo, texto) == ("advertencia", "Aprobado con observaciones")
    assert "IND-02 / CV-02-01" in observaciones[0]
