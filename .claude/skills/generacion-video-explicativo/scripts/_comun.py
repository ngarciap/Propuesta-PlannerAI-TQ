import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

import imageio_ffmpeg

FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
TRABAJO = Path("temp") / "videos"


def argumentos(descripcion):
    ap = argparse.ArgumentParser(description=descripcion)
    ap.add_argument("guion", type=Path, help="Recursos/Videos/guiones/<video>.json")
    ap.add_argument("--trabajo", type=Path, default=TRABAJO)
    return ap


def leer(ruta):
    return json.loads(Path(ruta).read_text(encoding="utf-8"))


def escribir(ruta, datos):
    Path(ruta).parent.mkdir(parents=True, exist_ok=True)
    Path(ruta).write_text(json.dumps(datos, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def ff(*args):
    r = subprocess.run([FFMPEG, "-hide_banner", "-y", *map(str, args)], capture_output=True, text=True)
    if r.returncode:
        salir("ffmpeg falló:\n" + r.stderr[-1500:])
    return r


def info(ruta):
    return subprocess.run([FFMPEG, "-hide_banner", "-i", str(ruta)], capture_output=True, text=True).stderr


def duracion(ruta):
    m = re.search(r"Duration: (\d+):(\d+):([\d.]+)", info(ruta))
    return int(m[1]) * 3600 + int(m[2]) * 60 + float(m[3]) if m else 0.0


def salir(msg, codigo=1):
    print(msg, file=sys.stderr)
    sys.exit(codigo)
