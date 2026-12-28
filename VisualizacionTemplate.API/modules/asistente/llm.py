import logging
from typing import Any
from urllib.parse import urlparse

import anthropic

from core.config import Settings

logger = logging.getLogger(__name__)

HOSTS_LOCALES = {"localhost", "127.0.0.1", "::1"}
MAX_TOKENS = 1500


class ErrorLLM(Exception):
    pass


class ProveedorCaido(ErrorLLM):
    pass


def crear_cliente(config: Settings) -> anthropic.Anthropic | None:
    if not config.BE_LLM_API_KEY:
        return None
    url = config.BE_LLM_BASE_URL
    if url and urlparse(url).scheme != "https" and urlparse(url).hostname not in HOSTS_LOCALES:
        raise ValueError("BE_LLM_BASE_URL exige https salvo en la máquina local.")
    return anthropic.Anthropic(api_key=config.BE_LLM_API_KEY, base_url=url or None, timeout=config.BE_LLM_TIMEOUT, max_retries=0)


def elegir(cliente: anthropic.Anthropic, modelo: str, sistema: str, tools: list[dict[str, Any]], mensajes: list[dict[str, Any]]) -> list[Any]:
    try:
        respuesta = cliente.messages.create(
            model=modelo, max_tokens=MAX_TOKENS, thinking={"type": "disabled"}, system=sistema,
            tools=tools, tool_choice={"type": "any"}, messages=mensajes,
        )
    except anthropic.APIError as e:
        logger.warning("El proveedor del LLM falló: %s", type(e).__name__)
        raise ProveedorCaido from e
    if respuesta.stop_reason != "tool_use" or not any(b.type == "tool_use" for b in respuesta.content):
        logger.warning("El LLM no eligió una herramienta: %s", respuesta.stop_reason)
        raise ErrorLLM
    return respuesta.content
