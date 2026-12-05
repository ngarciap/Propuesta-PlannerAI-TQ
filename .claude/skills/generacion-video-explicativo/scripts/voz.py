#!/usr/bin/env python3
"""Narración de cada escena con la voz de la casa: Salomé y, si no responde, Emma para todo el video.

Uso (desde la raíz):  temp/videos/.venv/bin/python <skill>/scripts/voz.py <guion.json> [--trabajo temp/videos]
Salida: <trabajo>/<video>/audio/<escena>.wav y <trabajo>/<video>/voz.json con la duración y las frases de cada escena.
El texto viaja al servicio en línea de Microsoft Edge: solo narración con datos sintéticos.
"""
import asyncio
import hashlib
import re
import wave

import edge_tts

from _comun import argumentos, escribir, ff, leer, salir

VOCES = ("es-CO-SalomeNeural", "en-US-EmmaMultilingualNeural")
RITMO = "+8%"
SR = 24000
PAUSA = {".": 0.55, "?": 0.55, "!": 0.5, "…": 0.55, ":": 0.4, ";": 0.4}
LEIDAS_COMO_PALABRA = {"ERP": "erp", "OK": "okey"}
LIMITE_S = {"general": 360, "rol": 300, "proceso": 300}
MARGEN_ESCENA_S = 1.5


class FalloVoz(Exception):
    pass


def frases(texto):
    return [f.strip() for f in re.split(r"(?<=[.!?…:;])\s+", texto.replace("*", "").strip()) if f.strip()]


def para_voz(frase):
    return re.sub(r"\b[A-ZÑ]{2,6}\b", lambda m: LEIDAS_COMO_PALABRA.get(m[0], ".".join(m[0]) + "."), frase)


async def sintetizar(texto, voz, destino):
    error = None
    for intento in range(3):
        try:
            audio = b""
            async for trozo in edge_tts.Communicate(texto, voz, rate=RITMO).stream():
                if trozo["type"] == "audio":
                    audio += trozo["data"]
            if audio:
                mp3 = destino.with_suffix(".mp3")
                mp3.write_bytes(audio)
                ff("-i", mp3, "-ar", SR, "-ac", 1, destino)
                mp3.unlink()
                return
        except Exception as e:
            error = e
        await asyncio.sleep(2 * (intento + 1))
    raise FalloVoz(error or "respuesta vacía")


async def escena(e, voz, cache, destino):
    partes = []
    for f in frases(e["narracion"]):
        texto = para_voz(f)
        wav = cache / (hashlib.sha1(f"{voz}|{RITMO}|{texto}".encode()).hexdigest() + ".wav")
        if not wav.exists():
            await sintetizar(texto, voz, wav)
        partes.append((wav, f))
    datos, lista = bytearray(), []
    for i, (wav, f) in enumerate(partes):
        with wave.open(str(wav)) as w:
            ini = len(datos) / 2 / SR
            datos += w.readframes(w.getnframes())
        lista.append({"ini": round(ini, 3), "fin": round(len(datos) / 2 / SR, 3), "texto": f})
        if i < len(partes) - 1:
            datos += b"\0\0" * int(PAUSA.get(f[-1], 0.3) * SR)
    with wave.open(str(destino), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(bytes(datos))
    return {"audio": str(destino.resolve()), "duracion": round(len(datos) / 2 / SR, 3), "frases": lista}


async def video(g, voz, cache, dir_audio):
    return {e["id"]: await escena(e, voz, cache, dir_audio / f"{e['id']}.wav") for e in g["escenas"]}


def main():
    a = argumentos(__doc__).parse_args()
    g = leer(a.guion)
    vacias = [e["id"] for e in g["escenas"] if not e.get("narracion", "").strip()]
    if vacias:
        salir(f"Escenas sin narración: {', '.join(vacias)}. Redáctalas en el guion antes de sintetizar.")
    cache, dir_audio = a.trabajo / "cache-voz", a.trabajo / g["video"] / "audio"
    cache.mkdir(parents=True, exist_ok=True)
    dir_audio.mkdir(parents=True, exist_ok=True)
    for voz in VOCES:
        try:
            escenas = asyncio.run(video(g, voz, cache, dir_audio))
            break
        except FalloVoz as e:
            print(f"AVISO: {voz} no respondió ({e}).")
    else:
        salir("Ni Salomé ni Emma respondieron: revisa la conexión y vuelve a intentar.")
    escribir(a.trabajo / g["video"] / "voz.json", {"voz": voz, "escenas": escenas})
    total = sum(e["duracion"] + MARGEN_ESCENA_S for e in escenas.values())
    limite = LIMITE_S.get(g.get("tipo"), 300)
    print(f"{g['video']}: {len(escenas)} escenas con {voz}, ~{total:.0f} s de video.")
    if total > limite:
        print(f"AVISO: supera {limite} s; parte el video (por PAN o por sección) en vez de acortar la narración.")


if __name__ == "__main__":
    main()
