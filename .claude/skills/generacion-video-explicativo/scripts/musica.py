"""Música de fondo generada en local (piano eléctrico, colchón y bajo en Re mayor): sin descargas ni licencias de terceros."""
import math
import random
import re
import struct
import wave
from array import array

from _comun import ff

SR = 24000
TABLA = 2048
BPM = 84


def _tabla(armonicos):
    t = [sum(a * math.sin(2 * math.pi * (k + 1) * i / TABLA) for k, a in enumerate(armonicos)) for i in range(TABLA)]
    m = max(abs(v) for v in t)
    return [v / m for v in t]


PIANO = _tabla([1.0, 0.32, 0.12, 0.05])
COLCHON = _tabla([1.0, 0.45, 0.22, 0.12, 0.06])
BAJO = _tabla([1.0, 0.18])


def _midi(n):
    return 440.0 * 2 ** ((n - 69) / 12)


def _nota(buf, t0, frec, dur, vol, timbre, ataque, caida, liberar):
    n0, n = int(t0 * SR), int((dur + liberar) * SR)
    paso, fase, env = frec * TABLA / SR, 0.0, 0.0
    k_caida = math.exp(-1 / (caida * SR)) if caida else 1.0
    n_at, n_fin, largo = max(1, int(ataque * SR)), int(dur * SR), len(buf)
    for i in range(n):
        env = i / n_at if i < n_at else env * (k_caida if i < n_fin else 0.9992)
        buf[(n0 + i) % largo] += timbre[int(fase) & (TABLA - 1)] * env * vol
        fase += paso


def generar(destino):
    rnd = random.Random(7)
    beat = 60 / BPM
    compas = 4 * beat
    acordes = [(50, [62, 66, 69, 73]), (47, [59, 62, 66, 69]), (43, [55, 59, 62, 66]), (45, [57, 61, 64, 66])]
    patrones = [[0, 1, 2, 3, 2, 1, 2, 3], [0, 2, 1, 3, 2, 3, 1, 2], [3, 2, 1, 2, 0, 1, 2, 1]]
    total = len(patrones) * len(acordes) * 2 * compas
    buf = array("f", [0.0]) * int(total * SR)
    t = 0.0
    for patron in patrones:
        for raiz, tonos in acordes:
            for f in tonos:
                _nota(buf, t, _midi(f), 2 * compas, 0.045, COLCHON, 1.1, 0, 1.4)
            for c in range(2):
                for b in (0, 2):
                    _nota(buf, t + c * compas + b * beat, _midi(raiz), beat * 1.6, 0.16, BAJO, 0.012, 1.0, 0.3)
                for k, idx in enumerate(patron):
                    vel = 0.085 * (1.0 if k % 2 == 0 else 0.78) * rnd.uniform(0.9, 1.08)
                    _nota(buf, t + c * compas + k * beat / 2, _midi(tonos[idx] + 12), beat * 1.2, vel, PIANO, 0.006, 0.7, 0.4)
            t += 2 * compas
    pico = max(abs(x) for x in buf)
    crudo = destino.with_suffix(".crudo.wav")
    with wave.open(str(crudo), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(b"".join(struct.pack("<h", int(x / pico * 0.8 * 32767)) for x in buf) * 2)
    # Se escribe dos veces y se conserva la segunda copia: así el eco y los filtros ya traen la cola de la vuelta
    # anterior y el loop cierra sin hueco.
    n = len(buf)
    filtro = f"aecho=0.8:0.55:70|140:0.22|0.12,lowpass=f=5200,highpass=f=50,atrim=start_sample={n}:end_sample={2 * n},asetpts=PTS-STARTPTS"
    med = ff("-i", crudo, "-af", filtro + ",volumedetect", "-f", "null", "-").stderr
    media = float(re.search(r"mean_volume: (-?[\d.]+) dB", med)[1])
    maximo = float(re.search(r"max_volume: (-?[\d.]+) dB", med)[1])
    ganancia = min(-17.5 - media, -3.0 - maximo)
    ff("-i", crudo, "-af", f"{filtro},volume={ganancia:.2f}dB", "-ar", SR, "-ac", 1, destino)
    crudo.unlink()
    return destino
