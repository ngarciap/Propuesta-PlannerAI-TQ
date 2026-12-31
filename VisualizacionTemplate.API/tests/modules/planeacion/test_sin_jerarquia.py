import json

import pandas as pd
import pytest

from modules.asistente.models import Conversacion
from modules.planeacion import schemas as s
from modules.planeacion import service, viabilidad
from modules.planeacion.conversion import convertir
from modules.planeacion.models import Plan

CONTEXTO = s.Contexto(pais="Colombia", linea="Analgésicos", tipo_venta="Comercial", ano=2027)


@pytest.fixture
def en_dos_mercados(datos_plan) -> pd.DataFrame:
    """Marca A: 10 % de M1 (100 al mes) y también 10 % de M2 (10 al mes)."""
    return pd.concat([datos_plan, datos_plan[datos_plan["marca"] == "Marca C"].assign(marca="Marca A")], ignore_index=True)


@pytest.fixture
def en_dos_lineas(datos_plan) -> pd.DataFrame:
    """M1 está en Analgésicos y, con la mitad de sus cifras, en Vitaminas."""
    cifras = datos_plan.select_dtypes("number").columns
    vitaminas = datos_plan[datos_plan["mercado"] == "M1"].assign(linea="Vitaminas")
    vitaminas[cifras] = vitaminas[cifras] / 2
    return pd.concat([datos_plan, vitaminas], ignore_index=True)


def fijar(mercado, valores, variable="evacuacion"):
    return s.FijarCeldas(tipo="fijar_celdas", variable=variable, mercado=mercado, entidad="Marca A", valores=valores)


def bloque(df, *operaciones):
    return service.armar_bloque(*service.calcular(df, CONTEXTO, list(operaciones)))


def total(b, clave):
    return next(f for f in b.filas if f.clave == clave).totales["ano"]


def solicitud(**cambios) -> s.SolicitudViabilidad:
    return s.SolicitudViabilidad(**{"pais": "Colombia", "tipo_venta": "Comercial", **cambios})


def cifra(columnas, clave):
    return next(c for c in columnas if c.clave == clave).valores


def test_rn_165_la_marca_en_dos_mercados_tiene_su_plan_en_cada_uno_y_ninguna_cifra_se_pierde(datos_plan, en_dos_mercados):
    b = bloque(en_dos_mercados)

    assert {n: (m.mercado, m.marca) for n, m in b.marcas.items() if m.marca == "Marca A"} == {
        "Marca A (M1)": ("M1", "Marca A"), "Marca A (M2)": ("M2", "Marca A")}
    assert (total(b, "marca|Marca A (M1)|evacuacion"), total(b, "marca|Marca A (M2)|evacuacion")) == pytest.approx((1200, 120))
    assert total(b, "linea|evacuacion") == pytest.approx(total(bloque(datos_plan), "linea|evacuacion") + 120)


def test_rn_165_lo_que_se_fija_en_un_mercado_no_toca_el_otro(en_dos_mercados):
    evento = s.RegistrarEvento(tipo="registrar_evento", mercado="M2", entidad="Marca A", mes=2, nombre="Llenado", monto=5)
    modo = s.CambiarModo(tipo="cambiar_modo", mercado="M2", entidad="Marca A", deriva="participacion")
    meta = s.FijarRestriccion(tipo="fijar_restriccion", variable="cobertura", mercado="M2", entidad="Marca A", periodo="ano", valor=2)
    antes, b = bloque(en_dos_mercados), bloque(en_dos_mercados, fijar("M2", {1: 50}), evento, modo, meta)

    def de_m1(x):
        return [f for f in x.filas if f.entidad == "Marca A (M1)"]

    assert de_m1(b) == de_m1(antes)
    assert b.modos["Marca A (M1)"] == antes.modos["Marca A (M1)"]
    assert total(b, "marca|Marca A (M2)|evacuacion") == pytest.approx(120 + 40)
    assert total(b, "marca|Marca A (M2)|cobertura") == pytest.approx(2)


def test_rn_165_marcas_foco_puede_fijar_la_marca_en_un_solo_mercado(en_dos_mercados):
    foco = {"mercado": "M2", "marca": "Marca A", "cifra": 240}
    b = bloque(en_dos_mercados, s.RedistribuirMarcas(tipo="redistribuir_marcas", periodo="ano", focos=[foco], total_linea=4000))

    assert total(b, "marca|Marca A (M2)|evacuacion") == pytest.approx(240)
    assert total(b, "linea|evacuacion") == pytest.approx(4000)
    with pytest.raises(ValueError, match="una sola vez"):
        s.RedistribuirMarcas(tipo="redistribuir_marcas", periodo="ano", focos=[foco, foco], total_linea=4000)


def test_rn_165_una_marca_sin_su_mercado_o_en_uno_ajeno_se_rechaza(datos_plan):
    with pytest.raises(ValueError, match="se envía con su mercado"):
        fijar(None, {1: 5})
    with pytest.raises(ValueError, match="se envía con su mercado"):
        s.FijarCeldas(tipo="fijar_celdas", variable="mercado", mercado="M1", entidad="M1", valores={1: 5})
    with pytest.raises(service.ContradiccionError, match="«Marca A» no es una marca TQ de M2"):
        bloque(datos_plan, fijar("M2", {1: 5}))


def test_rn_165_el_total_de_todos_los_mercados_suma_las_dos_partes_con_lo_digitado(en_dos_mercados):
    planes = [s.PlanDeContexto(contexto=CONTEXTO, operaciones=[fijar("M2", {1: 50})])]

    def enero(**filtros):
        return cifra(service.so_movil(en_dos_mercados, solicitud(planes=planes, **filtros)).evacuacion, "nueva_1")[0]

    assert enero(mercado="M1", marca="Marca A") == pytest.approx(100)
    assert enero(mercado="M2", marca="Marca A") == pytest.approx(50)
    assert enero() == pytest.approx(100 + 200 + 10 + 50)


def test_rn_165_el_techo_usa_la_historia_de_la_marca_en_ese_mercado(en_dos_mercados):
    base = service.construir_base(en_dos_mercados, CONTEXTO)

    assert viabilidad.viabilidad(base, "M1", "Marca A", 0.1).maximo_historico == pytest.approx(0.18)
    assert viabilidad.viabilidad(base, "M2", "Marca A", 0.1).maximo_historico == pytest.approx(0.10)


def test_rn_166_el_mercado_en_dos_lineas_se_suma_y_se_edita_solo_con_la_linea(en_dos_lineas):
    todas = service.so_movil(en_dos_lineas, solicitud(mercado="M1"))
    una = service.so_movil(en_dos_lineas, solicitud(mercado="M1", linea="Vitaminas"))

    assert cifra(todas.columnas, "real_1") == [1500.0] * 12
    assert (todas.linea_del_mercado, todas.editable, [c.clave for c in todas.columnas if c.editable]) == (None, False, [])
    assert cifra(una.columnas, "real_1") == [500.0] * 12
    assert (una.linea_del_mercado, una.editable) == ("Vitaminas", True)
    g = service.grafica(en_dos_lineas, solicitud(mercado="M1", marca="Marca A"))
    assert not any(f.editable for f in g.filas)
    assert next(f for f in g.filas if f.grupo == "tq" and f.nombre == "Marca A").mensual[0] == pytest.approx(0.10)


def test_rn_166_lo_digitado_en_una_linea_no_reemplaza_al_mercado_de_la_otra(en_dos_lineas):
    mercado = s.FijarCeldas(tipo="fijar_celdas", variable="mercado", entidad="M1", valores={1: 700})
    planes = [s.PlanDeContexto(contexto=CONTEXTO.model_copy(update={"linea": "Vitaminas"}), operaciones=[mercado])]

    r = service.so_movil(en_dos_lineas, solicitud(mercado="M1", planes=planes))

    assert cifra(r.columnas, "nueva_1")[:2] == [1700.0, 1500.0]


def test_rn_166_la_viabilidad_de_un_mercado_en_dos_lineas_pide_la_linea(en_dos_lineas):
    e = viabilidad.evaluar(en_dos_lineas, solicitud(mercado="M1"))

    assert (e.veredicto, e.componentes) == (None, [])
    assert "elija la línea" in e.conclusion
    assert viabilidad.evaluar(en_dos_lineas, solicitud(mercado="M1", linea="Vitaminas")).componentes


@pytest.mark.integracion
class TestConversionContraSqlServer:
    SIN_MERCADO = [
        {"tipo": "fijar_celdas", "variable": "mercado", "entidad": "M1", "valores": {"1": 900.0}},
        {"tipo": "fijar_celdas", "variable": "evacuacion", "entidad": "Marca A", "valores": {"1": 50.0}},
        {"tipo": "redistribuir_marcas", "periodo": "T2", "focos": {"Marca B": 700.0}, "total_linea": 1200.0, "metodo": "peso_historico"},
        {"tipo": "registrar_evento", "entidad": "Marca C", "mes": 3, "nombre": "Llenado", "monto": 5.0},
    ]

    @pytest.fixture(autouse=True)
    def preparar(self, sesion_bd):
        self.db = sesion_bd

    def plan(self, pais="Colombia"):
        fila = Plan(pais=pais, linea="Analgésicos", tipo_venta="Comercial", ano=2099, version=3, operaciones=json.dumps(self.SIN_MERCADO))
        self.db.add(fila)
        self.db.commit()
        return fila

    def guardado(self, ano=2099):
        return next((p for p in service.planes_guardados(self.db) if p.contexto.ano == ano), None)

    def test_rn_165_un_plan_guardado_sin_mercado_se_completa_una_sola_vez(self, datos_plan):
        fila = self.plan()

        assert convertir(self.db, datos_plan) >= 1
        convertido = fila.operaciones

        ops = self.guardado().operaciones
        assert [ops[0].mercado, ops[1].mercado, ops[2].focos[0].mercado, ops[3].mercado] == [None, "M1", "M1", "M2"]
        assert (ops[1].valores, ops[2].focos[0].cifra, fila.version) == ({1: 50.0}, 700.0, 3)
        convertir(self.db, datos_plan)
        assert fila.operaciones == convertido

    def test_rn_165_si_la_marca_es_ambigua_el_plan_queda_igual_y_se_registra(self, en_dos_mercados, caplog):
        fila = self.plan()

        convertir(self.db, en_dos_mercados)

        assert json.loads(fila.operaciones) == self.SIN_MERCADO
        assert "Marca A" in caplog.text
        assert self.guardado() is None

    def test_rn_165_las_propuestas_de_un_chat_tambien_se_completan(self, datos_plan):
        propuesta = {"titulo": "t", "razonamiento": "", "operaciones": self.SIN_MERCADO, "simulacion": {"valida": True, "errores": [], "impactos": []}}
        contenido = {
            "mensajes": [{"autor": "planner", "texto": "hola"}, {"autor": "asistente", "texto": "listo", "respuesta": {"texto": "listo", "propuesta": propuesta}, "propuestaId": 1}],
            "propuestas": [{"id": 1, "contexto": CONTEXTO.model_dump(), "propuesta": propuesta, "estado": "aplicada", "version": 0}],
        }
        chat = Conversacion(usuario="u-conversion", clave="c", titulo="t", contenido=json.dumps(contenido), ultimo_mensaje=pd.Timestamp("2026-12-31").to_pydatetime())
        self.db.add(chat)
        self.db.commit()

        convertir(self.db, datos_plan)

        nuevo = json.loads(chat.contenido)
        for ops in (nuevo["propuestas"][0]["propuesta"]["operaciones"], nuevo["mensajes"][1]["respuesta"]["propuesta"]["operaciones"]):
            assert ops[1]["mercado"] == "M1"
            assert ops[2]["focos"] == [{"mercado": "M1", "marca": "Marca B", "cifra": 700.0}]
