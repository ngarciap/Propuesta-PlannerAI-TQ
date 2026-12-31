"""Completa el mercado en las operaciones guardadas antes de que fuera obligatorio. Se retira cuando haya corrido en todos los ambientes (docs/adr/0010)."""
import json
import logging

import pandas as pd
from sqlalchemy import select
from sqlalchemy.orm import Session

from modules.asistente.models import Conversacion
from modules.planeacion.models import Plan

logger = logging.getLogger(__name__)
Mercados = dict[tuple[str, str, str], list[str]]


def _mercados(df: pd.DataFrame) -> Mercados:
    unicas = df.loc[df["es_tq"], ["pais", "linea", "marca", "mercado"]].drop_duplicates()
    return unicas.groupby(["pais", "linea", "marca"])["mercado"].agg(list).to_dict()


def _completar(operaciones: list[dict], pais: str, linea: str, mercados: Mercados) -> tuple[bool, list[str]]:
    """Modifica las operaciones; devuelve si cambió alguna y las marcas que no se pudieron ubicar en un único mercado."""
    cambio, sin_ubicar = False, []

    def ubicar(marca: str) -> str | None:
        suyos = mercados.get((pais, linea, marca), [])
        if len(suyos) == 1:
            return suyos[0]
        sin_ubicar.append(marca)
        return None

    for op in operaciones:
        if op["tipo"] == "redistribuir_marcas":
            if isinstance(op["focos"], dict):
                focos = [{"mercado": ubicar(marca), "marca": marca, "cifra": cifra} for marca, cifra in op["focos"].items()]
                if all(f["mercado"] for f in focos):
                    op["focos"], cambio = focos, True
        elif op.get("variable") != "mercado" and not op.get("mercado") and (mercado := ubicar(op["entidad"])):
            op["mercado"], cambio = mercado, True
    return cambio, sin_ubicar


def _del_chat(contenido: dict) -> list[tuple[dict, list[dict]]]:
    propuestas = {p["id"]: p for p in contenido.get("propuestas", [])}
    partes = [(p["contexto"], p["propuesta"]["operaciones"]) for p in propuestas.values()]
    for m in contenido["mensajes"]:
        propuesta = (m.get("respuesta") or {}).get("propuesta")
        if propuesta and m.get("propuestaId") in propuestas:
            partes.append((propuestas[m["propuestaId"]]["contexto"], propuesta["operaciones"]))
    return partes


def convertir(db: Session, df: pd.DataFrame) -> int:
    mercados, convertidos = _mercados(df), 0

    def aplicar(partes: list[tuple[dict, list[dict]]], que: str) -> bool:
        cambios, completa = [], True
        for contexto, operaciones in partes:
            cambio, sin_ubicar = _completar(operaciones, contexto["pais"], contexto["linea"], mercados)
            cambios.append(cambio)
            if sin_ubicar:
                completa = False
                logger.error("%s: no se pudo ubicar en un único mercado %s", que, ", ".join(sorted(set(sin_ubicar))))
        return completa and any(cambios)

    for plan in db.scalars(select(Plan).with_for_update()):
        operaciones = json.loads(plan.operaciones)
        if aplicar([({"pais": plan.pais, "linea": plan.linea}, operaciones)], f"Plan {plan.id}"):
            plan.operaciones = json.dumps(operaciones, ensure_ascii=False)
            convertidos += 1
    for chat in db.scalars(select(Conversacion).with_for_update()):
        contenido = json.loads(chat.contenido)
        if aplicar(_del_chat(contenido), f"Chat {chat.id}"):
            chat.contenido = json.dumps(contenido, ensure_ascii=False)
            convertidos += 1
    db.commit()
    return convertidos
