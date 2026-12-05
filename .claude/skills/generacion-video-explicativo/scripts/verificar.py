#!/usr/bin/env python3
"""Verifica un video: archivo, duración, pista de audio, escenas sin error y cobertura de las secciones de su alcance.

Uso (desde la raíz):  temp/videos/.venv/bin/python <skill>/scripts/verificar.py <guion.json> [--trabajo temp/videos]
                       [--especificacion especificaciones/especificaciones.json] [--fotogramas 4]
--fotogramas N extrae N cuadros PNG repartidos en el video a <trabajo>/<video>/revision/ para mirarlos.
"""
import re
from pathlib import Path

from _comun import argumentos, duracion, ff, info, leer

NO_SON_SECCIONES = {"Historial", "Lo que no hace", "Indicadores", "Glosario"}
LIMITE_S = {"general": 360, "rol": 300, "proceso": 300}


def secciones(pan):
    return [f"{pan['id']}-S{i}" for i, _ in enumerate([s for s in pan.get("secciones", []) if s["titulo"] not in NO_SON_SECCIONES], 1)]


def roles_ts():
    web = next(Path(".").glob("*.WEB"))
    bloque = re.search(r"export const ROLES\s*=\s*\{([\s\S]*?)\}\s*as const", (web / "src/auth/roles.ts").read_text(encoding="utf-8"))
    return dict(re.findall(r"(\w+)\s*:\s*'([^']+)'", bloque[1] if bloque else ""))


def main():
    ap = argumentos(__doc__)
    ap.add_argument("--especificacion", type=Path, default=Path("especificaciones") / "especificaciones.json")
    ap.add_argument("--fotogramas", type=int, default=0)
    a = ap.parse_args()
    g = leer(a.guion)
    errores, avisos = [], []

    mp4 = a.trabajo / "salida" / f"{g['video']}.mp4"
    dur = 0.0
    if not mp4.exists():
        errores.append(f"no existe {mp4}")
    else:
        dur, datos = duracion(mp4), info(mp4)
        limite = LIMITE_S.get(g["tipo"], 300)
        if "Audio: aac" not in datos:
            errores.append("el video no tiene pista de audio AAC")
        if "Subtitle:" not in datos:
            avisos.append("el video no lleva la pista de subtítulos")
        if dur > limite * 1.1:
            errores.append(f"dura {dur:.0f} s y el límite es {limite} s: parta el video")
        elif dur > limite:
            avisos.append(f"dura {dur:.0f} s, algo más que el límite de {limite} s")

    linea = leer(a.trabajo / g["video"] / "linea.json")
    grabadas = {e["id"]: e for e in linea["escenas"]}
    for e in g["escenas"]:
        r = grabadas.get(e["id"])
        if not r:
            errores.append(f"la escena {e['id']} no se grabó")
        elif r["estado"] != "ok":
            errores.append(f"la escena {e['id']} quedó en error: {r.get('error')}")

    pans = {p["id"]: p for p in leer(a.especificacion).get("pantallas", [])}
    vigentes = {k: p for k, p in pans.items() if p.get("estado") in ("desa", "operativo")}
    for pid in g.get("pans", []):
        if pid not in vigentes:
            errores.append(f"{pid} no está en desa ni en operativo: no puede salir en un video")
    if g["tipo"] == "general":
        esperado = list(vigentes)
    elif g["tipo"] == "rol":
        nombre = roles_ts().get(g["rol"], "").split(".")[-1]
        esperado = [s for pid in g["pans"] if pid in vigentes for s in secciones(vigentes[pid])]
        ajenos = [pid for pid in g["pans"] if pid in vigentes and nombre not in vigentes[pid].get("roles", [])]
        ajenos += [e["id"] for e in g["escenas"] if e["tipo"] == "pantalla" and e.get("rol") != g["rol"]]
        if ajenos:
            errores.append(f"muestra lo que no es del rol {g['rol']}: {', '.join(ajenos)}")
        otros = [pid for pid, p in vigentes.items() if nombre in p.get("roles", []) and pid not in g["pans"]]
        if otros:
            avisos.append(f"el rol también ve {', '.join(otros)}: debe estar en otro video del rol")
    else:
        esperado = g.get("alcance", [])
    cubiertos = {c for e in linea["escenas"] if e["estado"] == "ok" for c in e.get("cubre", [])}
    faltan = [s for s in esperado if s not in cubiertos]
    if faltan:
        errores.append(f"sin escena: {', '.join(faltan)}")

    if a.fotogramas and mp4.exists():
        destino = a.trabajo / g["video"] / "revision"
        destino.mkdir(parents=True, exist_ok=True)
        for k in range(a.fotogramas):
            png = destino / f"{g['video']}-{k + 1}.png"
            ff("-ss", f"{dur * (k + 0.5) / a.fotogramas:.2f}", "-i", mp4, "-frames:v", 1, png)
            print(f"fotograma: {png.resolve()}")

    print(f"{g['video']}: {dur // 60:.0f}:{dur % 60:04.1f} · cobertura {len(esperado) - len(faltan)}/{len(esperado)} · "
          f"{len(errores)} error(es), {len(avisos)} aviso(s)")
    for m in errores:
        print(f"  ERROR: {m}")
    for m in avisos:
        print(f"  AVISO: {m}")
    raise SystemExit(1 if errores else 0)


if __name__ == "__main__":
    main()
