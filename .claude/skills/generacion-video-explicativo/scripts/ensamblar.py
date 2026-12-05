#!/usr/bin/env python3
"""Ensambla el MP4 final: cuadros grabados + voz de cada escena + música de fondo + subtítulos.

Uso (desde la raíz):  temp/videos/.venv/bin/python <skill>/scripts/ensamblar.py <guion.json> [--trabajo temp/videos]
Salida: <trabajo>/salida/<video>.mp4 (H.264 + AAC, 1920×1080, subtítulos como pista) y <video>.srt al lado.
"""
from musica import generar as generar_musica
from _comun import argumentos, ff, leer, salir

FPS = 25
MUSICA_DB = -15
DUCK = "sidechaincompress=threshold=0.03:ratio=5:attack=30:release=500"


def srt_tiempo(s):
    ms = int(round(max(s, 0) * 1000))
    return f"{ms // 3600000:02}:{ms // 60000 % 60:02}:{ms // 1000 % 60:02},{ms % 1000:03}"


def linea_de_tiempo(linea, voz, dir_cuadros):
    lista, audios, subs, t = [], [], [], 0.0
    for e in linea["escenas"]:
        if e["estado"] != "ok" or not e["cuadros"]:
            salir(f"La escena {e['id']} quedó en error o sin cuadros ({e.get('error')}): corrija el guion y vuelva a grabar.")
        dur = e["fin"] - e["inicio"]
        cuadros = [(f, max(0.0, ts - e["inicio"])) for f, ts in e["cuadros"] if ts < e["fin"]] or [(e["cuadros"][0][0], 0.0)]
        cuadros[0] = (cuadros[0][0], 0.0)
        for k, (f, a) in enumerate(cuadros):
            b = cuadros[k + 1][1] if k + 1 < len(cuadros) else dur
            if b - a > 0.001:
                lista.append((dir_cuadros / f, b - a))
        v = voz["escenas"][e["id"]]
        desde = t + e["voz_en"]
        audios.append((v["audio"], desde))
        subs += [(desde + fr["ini"], desde + fr["fin"], fr["texto"]) for fr in v["frases"]]
        t += dur
    return lista, audios, subs, t


def main():
    a = argumentos(__doc__).parse_args()
    g = leer(a.guion)
    dir_video = a.trabajo / g["video"]
    linea, voz = leer(dir_video / "linea.json"), leer(dir_video / "voz.json")
    lista, audios, subs, total = linea_de_tiempo(linea, voz, dir_video / "cuadros")

    concat = dir_video / "cuadros.txt"
    concat.write_text("".join(f"file '{f.resolve()}'\nduration {d:.4f}\n" for f, d in lista) + f"file '{lista[-1][0].resolve()}'\n")
    solo_video = dir_video / "video.mp4"
    ff("-f", "concat", "-safe", 0, "-i", concat, "-vf", f"fps={FPS},scale=1920:1080:flags=lanczos:out_range=tv,format=yuv420p",
       "-c:v", "libx264", "-preset", "medium", "-crf", 20, "-t", f"{total:.3f}", "-an", solo_video)

    salida = a.trabajo / "salida"
    salida.mkdir(parents=True, exist_ok=True)
    srt = salida / f"{g['video']}.srt"
    srt.write_text("".join(f"{i}\n{srt_tiempo(x)} --> {srt_tiempo(y)}\n{txt}\n\n" for i, (x, y, txt) in enumerate(subs, 1)), encoding="utf-8")

    musica = a.trabajo / "musica.wav"
    if not musica.exists():
        generar_musica(musica)
    entradas = ["-i", solo_video, "-stream_loop", -1, "-i", musica, "-i", srt]
    filtros = []
    for k, (archivo, desde) in enumerate(audios):
        entradas += ["-i", archivo]
        ms = int(desde * 1000)
        filtros.append(f"[{k + 3}:a]adelay={ms}:all=1[v{k}]")
    voces = "".join(f"[v{k}]" for k in range(len(audios)))
    filtros += [
        f"{voces}amix=inputs={len(audios)}:normalize=0,apad,atrim=0:{total:.3f},asplit=2[voz][guia]",
        f"[1:a]atrim=0:{total:.3f},volume={MUSICA_DB}dB,afade=t=in:d=1.5,afade=t=out:st={max(total - 3, 0):.3f}:d=3[mus]",
        f"[mus][guia]{DUCK}[fondo]",
        "[voz][fondo]amix=inputs=2:normalize=0[audio]",
    ]
    mp4 = salida / f"{g['video']}.mp4"
    ff(*entradas, "-filter_complex", ";".join(filtros), "-map", "0:v", "-map", "[audio]", "-map", "2:s",
       "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-ar", 48000, "-c:s", "mov_text", "-metadata:s:s:0", "language=spa",
       "-t", f"{total:.3f}", "-movflags", "+faststart", mp4)
    solo_video.unlink()
    print(f"{mp4}  ({total // 60:.0f}:{total % 60:04.1f}, {len(linea['escenas'])} escenas, voz {voz['voz']})")


if __name__ == "__main__":
    main()
