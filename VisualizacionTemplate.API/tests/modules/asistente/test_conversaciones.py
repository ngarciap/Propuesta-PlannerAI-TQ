from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4

import pytest
from sqlalchemy import delete
from sqlalchemy.orm import Session

from auth import roles
from auth.jwt_bearer import get_current_user
from core.database import get_db
from main import app
from modules.asistente import conversaciones
from modules.asistente.models import Conversacion
from modules.asistente.schemas import SolicitudGuardarConversacion

RUTA = "/api/Asistente/conversaciones"
CONTEXTO = {"pais": "Colombia", "linea": "Analgésicos", "tipo_venta": "Comercial", "ano": 2027}
PROPUESTA = {
    "id": 1, "contexto": CONTEXTO, "estado": "aplicada", "version": 0, "compacta": True,
    "propuesta": {
        "titulo": "Marzo en 1.200", "razonamiento": "", "simulacion": {"valida": True, "errores": [], "impactos": []},
        "operaciones": [{"tipo": "fijar_celdas", "variable": "mercado", "mercado": None, "entidad": "Dolor y fiebre", "valores": {"3": 1200.0}, "justificacion": None}],
    },
}


def chat(titulo="Chat", textos=("hola",), propuestas=()):
    return {"titulo": titulo, "mensajes": [{"autor": "planner", "texto": t} for t in textos], "propuestas": list(propuestas)}


def test_sin_base_configurada_responde_503(cliente):
    assert cliente.get(RUTA).status_code == 503
    assert cliente.put(f"{RUTA}/{uuid4()}", json=chat()).status_code == 503
    assert cliente.delete(f"{RUTA}/{uuid4()}").status_code == 503


def test_sin_rol_planner_no_accede(cliente_admin):
    assert cliente_admin.get(RUTA).status_code == 403


@pytest.mark.parametrize("cuerpo", [
    chat(textos=()),
    chat(titulo=""),
    chat(titulo="x" * 81),
    chat(textos=["x"] * 201),
    chat(textos=["x" * 2_000_001]),
    {**chat(), "mensajes": [{"autor": "sistema", "texto": "x"}]},
    chat(propuestas=[{**PROPUESTA, "estado": "guardada"}]),
], ids=["sin mensajes", "sin título", "título largo", "muchos mensajes", "contenido enorme", "autor desconocido", "estado desconocido"])
def test_contenido_invalido_se_rechaza(cliente, cuerpo):
    app.dependency_overrides[get_db] = object

    assert cliente.put(f"{RUTA}/{uuid4()}", json=cuerpo).status_code == 400


def test_un_token_sin_sub_no_accede(cliente):
    app.dependency_overrides[get_db] = object
    app.dependency_overrides[get_current_user] = lambda: {"sub": None, "username": "x", "roles": [roles.PLANNER]}

    assert cliente.get(RUTA).status_code == 403


@pytest.mark.integracion
class TestContraSqlServer:
    @pytest.fixture(autouse=True)
    def preparar(self, cliente_bd):
        self.cliente = cliente_bd
        self.entrar_como(str(uuid4()))

    def entrar_como(self, sub):
        app.dependency_overrides[get_current_user] = lambda: {"sub": sub, "username": "planner", "roles": [roles.PLANNER]}
        return sub

    def guardar(self, titulo="Chat", clave=None, **datos):
        clave = clave or str(uuid4())
        respuesta = self.cliente.put(f"{RUTA}/{clave}", json=chat(titulo, **datos))
        assert respuesta.status_code == 200
        return clave

    def titulos(self):
        return [c["titulo"] for c in self.cliente.get(RUTA).json()["data"]]

    def test_rn_148_lo_guardado_vuelve_completo(self):
        clave = self.guardar(textos=["pon marzo en 1.200"], propuestas=[PROPUESTA])

        [guardado] = self.cliente.get(RUTA).json()["data"]

        assert guardado["id"] == clave
        assert guardado["mensajes"][0]["texto"] == "pon marzo en 1.200"
        assert guardado["propuestas"] == [PROPUESTA]

    def test_rn_149_la_sexta_borra_la_que_lleva_mas_tiempo_sin_mensajes(self):
        claves = [self.guardar(f"Chat {i}") for i in range(1, 6)]
        self.guardar("Chat 1", claves[0], textos=["hola", "otra"])

        self.guardar("Chat 6")

        assert self.titulos() == ["Chat 6", "Chat 1", "Chat 5", "Chat 4", "Chat 3"]

    def test_rn_149_renombrar_no_cuenta_como_actividad(self):
        claves = [self.guardar(f"Chat {i}") for i in range(1, 6)]
        self.guardar("Renombrado", claves[0])
        assert self.titulos()[-1] == "Renombrado"

        self.guardar("Chat 6")

        assert "Renombrado" not in self.titulos()

    def test_rn_148_un_planner_no_ve_cambia_ni_borra_los_chats_de_otro(self):
        ana = self.entrar_como(str(uuid4()))
        clave = self.guardar("De Ana")

        self.entrar_como(str(uuid4()))
        assert self.titulos() == []
        self.cliente.delete(f"{RUTA}/{clave}")
        self.guardar("De Luis", clave)
        for i in range(5):
            self.guardar(f"Luis {i}")

        self.entrar_como(ana)
        assert self.titulos() == ["De Ana"]

    def test_rn_150_eliminar_borra_solo_ese_chat(self):
        self.guardar("Queda")
        clave = self.guardar("Se va")

        assert self.cliente.delete(f"{RUTA}/{clave}").status_code == 200

        assert self.titulos() == ["Queda"]


@pytest.mark.integracion
def test_rn_148_varios_planners_guardan_y_consultan_a_la_vez_sin_que_falle_ninguno(motor_bd):
    prefijo = f"concurrencia-{uuid4()}"
    solicitud = SolicitudGuardarConversacion(**chat())

    def usar(n: int) -> int:
        for _ in range(8):
            with Session(motor_bd) as db:
                conversaciones.guardar(db, f"{prefijo}-{n % 3}", uuid4(), solicitud)
            with Session(motor_bd) as db:
                guardadas = conversaciones.listar(db, f"{prefijo}-{n % 3}")
        return len(guardadas)

    try:
        with ThreadPoolExecutor(6) as hilos:
            assert list(hilos.map(usar, range(6))) == [5] * 6
    finally:
        with Session(motor_bd) as db:
            db.execute(delete(Conversacion).where(Conversacion.usuario.startswith(prefijo)))
            db.commit()
