#!/usr/bin/env python3
"""Genera el logo con buena calidad (a color y en blanco) desde su archivo fuente. Sirve para el logo de cualquier marca.

Uso:  python scripts/generar_logo.py --entrada <logo.ai | logo.pdf | logo.svg | logo.png> [--salida carpeta] [--nombre logo]
                                     [--ancho 2400] [--vista vista.png]
      python scripts/generar_logo.py --entrada logo.ai --listar-capas [--vista capas.png]     (lista las formas del dibujo)
      python scripts/generar_logo.py --entrada logo.ai --capas 4 --color "#RRGGBB" --salida assets --nombre logo-tq
                                     (logo PLANO vectorial con la unión de las formas elegidas, en un solo color)
Escribe en --salida (por defecto, junto a la entrada):
  <nombre>.png          el logo a color, fondo transparente, recortado al dibujo (para fondos blancos o claros)
  <nombre>-blanco.png   la MISMA silueta en blanco (para fondos azules, oscuros o de color: ahí el logo va sin tarjeta detrás)
  <nombre>.svg          el vector (si la entrada es .ai o .pdf); con --capas, también <nombre>-blanco.svg
Con --vista deja además una imagen de revisión (el logo a color sobre blanco y el blanco sobre azul): ábrela y compruébala.

Cuándo usar --capas: si el .ai trae sombras, brillos o degradados que no deben ir en el logo plano, primero --listar-capas
(muestra número, tipo, área y caja de cada forma, y con --vista una hoja con la silueta de cada una), luego --capas con los
números de las formas que forman la silueta del logo y --color con el color de marca.

Qué entiende de cada fuente:
  .ai / .pdf   Illustrator guardado con «compatibilidad con PDF» (lo normal): lee el dibujo (contornos, rellenos, recortes, imágenes de
               degradado, color Pantone/CMYK con el perfil ICC del archivo) con la biblioteca estándar de Python, lo convierte a SVG y lo
               dibuja con el navegador (rasterizar-svg.mjs, con el Playwright del frontend) a la resolución pedida: los bordes salen nítidos a cualquier
               tamaño. No convierte textos (en Illustrator: Texto > Crear contornos) ni degradados vectoriales puros (exporta a SVG o PNG).
  .svg         lo dibuja con el navegador.
  .png / .webp / .jpg   lo recorta; si es de un solo color sobre blanco le quita el fondo. Con fondo opaco y varios colores NO se puede
               sacar la versión blanca: pide el archivo vectorial o un PNG con fondo transparente.
No instala nada: usa Pillow y el Playwright de Node del frontend. La versión blanca sale del canal de transparencia del logo.
"""
import argparse
import base64
import io
import math
import re
import subprocess
import sys
import tempfile
import zlib
from pathlib import Path


def salir(mensaje, codigo=1):
    print(f"ERROR: {mensaje}", file=sys.stderr)
    sys.exit(codigo)


def logo_sin_fondo(ruta, escala=4):
    """None si ya es transparente, si es SVG o si tiene varios colores (aplanarlo lo desfiguraría)."""
    if str(ruta).lower().endswith(".svg"):
        return None
    try:
        from PIL import Image
        im = Image.open(ruta).convert("RGBA")
        ancho, alto = im.size
        px = im.load()
        esquinas = [px[0, 0], px[ancho - 1, 0], px[0, alto - 1], px[ancho - 1, alto - 1]]
        if not all(c[3] > 240 and min(c[:3]) > 235 for c in esquinas):
            return None
        tintas = sorted((q for q in im.getdata() if q[3] > 200 and sum(q[:3]) < 600), key=lambda q: sum(q[:3]))
        if len(tintas) < 20:
            return None
        base = tintas[: max(20, len(tintas) // 30)]
        tinta = tuple(round(sum(c[i] for c in base) / len(base)) for i in range(3))
        cercanos = sum(1 for q in tintas if sum(abs(q[i] - tinta[i]) for i in range(3)) < 140)
        if cercanos / len(tintas) < 0.85:
            return None
        im = im.resize((ancho * escala, alto * escala), Image.LANCZOS)
        canal = max(range(3), key=lambda i: 255 - tinta[i])
        k = 255 / max(1, 255 - tinta[canal])
        alfa = im.split()[canal].point(lambda v: 0 if (255 - v) * k < 10 else min(255, round((255 - v) * k)))
        caja = alfa.getbbox()
        if not caja:
            return None
        capa = Image.new("RGBA", im.size, tinta + (0,))
        capa.putalpha(alfa)
        buf = io.BytesIO()
        capa.crop(caja).save(buf, "PNG")
        return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode()
    except Exception:  # noqa: BLE001
        return None

AVISOS = []


def aviso(msg):
    if msg not in AVISOS:
        AVISOS.append(msg)


class Nombre(str):
    pass


class Op(str):
    pass


class Ref(int):
    pass


FIN = object()
CIERRA_LISTA = object()
CIERRA_DIC = object()
ESP = b" \t\r\n\x0c\x00"
DELIM = b"()<>[]{}/%"
_REF = re.compile(rb"\s+(\d+)\s+R(?![\w])")
_NUM = re.compile(rb"^[+-]?(\d+\.?\d*|\.\d+)$")


def leer(d, i):
    """(valor, nueva posición) del siguiente valor PDF desde i."""
    n = len(d)
    while i < n:
        c = d[i:i + 1]
        if c in ESP:
            i += 1
        elif c == b"%":
            while i < n and d[i:i + 1] not in b"\r\n":
                i += 1
        else:
            break
    if i >= n:
        return FIN, i
    c = d[i:i + 1]
    if c == b"/":
        j = i + 1
        while j < n and d[j:j + 1] not in ESP and d[j:j + 1] not in DELIM:
            j += 1
        crudo = re.sub(rb"#([0-9A-Fa-f]{2})", lambda m: bytes([int(m.group(1), 16)]), d[i + 1:j])
        return Nombre(crudo.decode("latin1")), j
    if c == b"[":
        i += 1
        lista = []
        while True:
            v, i = leer(d, i)
            if v is FIN or v is CIERRA_LISTA:
                break
            lista.append(v)
        return lista, i
    if c == b"]":
        return CIERRA_LISTA, i + 1
    if d[i:i + 2] == b"<<":
        i += 2
        dic = {}
        while True:
            k, i = leer(d, i)
            if k is FIN or k is CIERRA_DIC:
                break
            v, i = leer(d, i)
            if v is CIERRA_DIC:
                break
            dic[str(k)] = v
        return dic, i
    if d[i:i + 2] == b">>":
        return CIERRA_DIC, i + 2
    if c == b"<":
        j = d.find(b">", i)
        hexa = re.sub(rb"\s", b"", d[i + 1:j])
        if len(hexa) % 2:
            hexa += b"0"
        return bytes.fromhex(hexa.decode("ascii")), j + 1
    if c == b"(":
        prof, j, out = 1, i + 1, bytearray()
        while j < n and prof:
            ch = d[j]
            if ch == 0x5C and j + 1 < n:   # barra invertida
                sig = d[j + 1]
                mapa = {ord("n"): 10, ord("r"): 13, ord("t"): 9, ord("b"): 8, ord("f"): 12}
                if sig in mapa:
                    out.append(mapa[sig])
                    j += 2
                elif 48 <= sig <= 55:
                    k = j + 1
                    while k < n and k < j + 4 and 48 <= d[k] <= 55:
                        k += 1
                    out.append(int(d[j + 1:k], 8) & 255)
                    j = k
                else:
                    out.append(sig)
                    j += 2
                continue
            if ch == 0x28:
                prof += 1
            elif ch == 0x29:
                prof -= 1
                if not prof:
                    break
            out.append(ch)
            j += 1
        return bytes(out), j + 1
    j = i
    while j < n and d[j:j + 1] not in ESP and d[j:j + 1] not in DELIM:
        j += 1
    if j == i:   # delimitador suelto, p. ej. «{» o «}»
        return leer(d, i + 1)
    tok = d[i:j]
    if _NUM.match(tok):
        if b"." not in tok:
            m = _REF.match(d, j)
            if m and not tok.startswith((b"-", b"+")):
                return Ref(int(tok)), m.end()
            return int(tok), j
        return float(tok), j
    t = tok.decode("latin1")
    if t == "true":
        return True, j
    if t == "false":
        return False, j
    if t == "null":
        return None, j
    return Op(t), j


def tokens_contenido(d):
    """Una imagen en línea (BI … EI) se salta con un aviso."""
    i = 0
    while True:
        v, i = leer(d, i)
        if v is FIN:
            return
        if isinstance(v, Op) and v == "BI":
            aviso("el dibujo trae una imagen en línea (BI…EI): no se convierte")
            m = re.compile(rb"\sEI(?=[\s]|$)").search(d, i)
            i = m.end() if m else len(d)
            yield Op("BI")
            continue
        yield v


def quitar_predictor(datos, parms):
    parms = parms or {}
    pred = int(parms.get("Predictor", 1) or 1)
    if pred < 10:
        return datos
    colores, bpc, cols = int(parms.get("Colors", 1)), int(parms.get("BitsPerComponent", 8)), int(parms.get("Columns", 1))
    bpp, fila = max(1, colores * bpc // 8), (colores * bpc * cols + 7) // 8
    out, previa, pos = bytearray(), bytearray(fila), 0
    while pos < len(datos):
        t = datos[pos]
        linea = bytearray(datos[pos + 1:pos + 1 + fila])
        pos += 1 + fila
        if len(linea) < fila:
            linea += bytes(fila - len(linea))
        if t == 1:
            for k in range(bpp, fila):
                linea[k] = (linea[k] + linea[k - bpp]) & 255
        elif t == 2:
            for k in range(fila):
                linea[k] = (linea[k] + previa[k]) & 255
        elif t == 3:
            for k in range(fila):
                izq = linea[k - bpp] if k >= bpp else 0
                linea[k] = (linea[k] + ((izq + previa[k]) >> 1)) & 255
        elif t == 4:
            for k in range(fila):
                a = linea[k - bpp] if k >= bpp else 0
                b = previa[k]
                c = previa[k - bpp] if k >= bpp else 0
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                linea[k] = (linea[k] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
        out += linea
        previa = linea
    return bytes(out)


class Pdf:
    def __init__(self, datos):
        self.datos = datos
        self.objs = {}
        self._cache = {}
        for m in re.finditer(rb"(?<!\d)(\d+)\s+(\d+)\s+obj\b(.*?)endobj", datos, re.S):
            self.objs[int(m.group(1))] = m.group(3)
        for n in list(self.objs):   # flujos de objetos (PDF 1.5 comprimido)
            cuerpo = self.objs[n]
            cab = cuerpo.split(b"stream")[0]
            if b"/ObjStm" in cab:
                try:
                    dic, datos_s = self.objeto(n)
                    cuenta, primero = int(dic["N"]), int(dic["First"])
                    nums = re.findall(rb"\d+", datos_s[:primero])
                    for k in range(cuenta):
                        num, off = int(nums[2 * k]), int(nums[2 * k + 1])
                        fin = int(nums[2 * k + 3]) if k + 1 < cuenta else len(datos_s) - primero
                        self.objs.setdefault(num, datos_s[primero + off:primero + fin])
                except Exception:
                    aviso("no se pudo leer un flujo de objetos del PDF")

    def objeto(self, n):
        """(valor, bytes del flujo ya descomprimido o None)."""
        if n in self._cache:
            return self._cache[n]
        cuerpo = self.objs.get(n, b"")
        i = cuerpo.find(b"stream")
        valor, _ = leer(cuerpo[:i] if i >= 0 else cuerpo, 0)
        flujo = None
        if i >= 0 and isinstance(valor, dict):
            j = i + 6
            if cuerpo[j:j + 2] == b"\r\n":
                j += 2
            elif cuerpo[j:j + 1] in (b"\r", b"\n"):
                j += 1
            k = cuerpo.rfind(b"endstream")
            try:
                flujo = self.descomprimir(cuerpo[j:k], valor)
            except Exception as e:   # un flujo dañado (miniatura, metadatos) no debe impedir leer el dibujo
                flujo = None
                if int(n) in getattr(self, "_necesarios", ()):
                    aviso(f"no se pudo descomprimir el objeto {n} ({type(e).__name__})")
        self._cache[n] = (valor, flujo)
        return self._cache[n]

    def resolver(self, v):
        while isinstance(v, Ref):
            v = self.objeto(int(v))[0]
        return v

    def flujo(self, v):
        return self.objeto(int(v))[1] if isinstance(v, Ref) else None

    def descomprimir(self, d, dic):
        filtros = self.resolver(dic.get("Filter"))
        if filtros is None:
            return d
        filtros = filtros if isinstance(filtros, list) else [filtros]
        parms = self.resolver(dic.get("DecodeParms"))
        parms = parms if isinstance(parms, list) else [parms] * len(filtros)
        for f, p in zip(filtros, parms):
            f = str(self.resolver(f))
            p = self.resolver(p) if p is not None else {}
            if f in ("FlateDecode", "Fl"):
                d = quitar_predictor(zlib.decompressobj().decompress(d), {k: self.resolver(v) for k, v in (p or {}).items()})
            elif f in ("ASCII85Decode", "A85"):
                d = d.strip()
                if d.startswith(b"<~"):
                    d = d[2:]
                d = base64.a85decode(d[:-2] if d.endswith(b"~>") else d)
            elif f in ("ASCIIHexDecode", "AHx"):
                d = bytes.fromhex(re.sub(rb"[^0-9A-Fa-f]", b"", d.split(b">")[0]).decode("ascii"))
            elif f in ("DCTDecode", "DCT"):
                return d   # JPEG: lo abre Pillow tal cual
            else:
                aviso(f"filtro {f} no soportado")
        return d

    def pagina(self):
        raiz = next((self.resolver(Ref(n)) for n in self.objs if isinstance(self.resolver(Ref(n)), dict) and self.resolver(Ref(n)).get("Type") == "Catalog"), None)
        if raiz is None:
            raise ValueError("el archivo no parece un PDF/AI con estructura de páginas (¿guardado sin «compatibilidad con PDF»?)")
        nodo, heredado = self.resolver(raiz["Pages"]), {}
        while True:
            for k in ("MediaBox", "Resources", "CropBox"):
                if k in nodo:
                    heredado[k] = nodo[k]
            if nodo.get("Type") == "Page" or "Kids" not in nodo:
                break
            nodo = self.resolver(self.resolver(nodo["Kids"])[0])
        pag = {**heredado, **nodo}
        return raiz, pag


class Color:
    def __init__(self, pdf):
        self.pdf = pdf
        self.tr = None
        try:
            from PIL import ImageCms
            for n in pdf.objs:
                dic, d = pdf.objeto(n)
                if isinstance(dic, dict) and d and dic.get("N") == 4 and d[36:40] == b"acsp":
                    perfil = ImageCms.ImageCmsProfile(io.BytesIO(d))
                    self.tr = ImageCms.buildTransform(perfil, ImageCms.createProfile("sRGB"), "CMYK", "RGB", renderingIntent=1,
                                                      flags=ImageCms.Flags.BLACKPOINTCOMPENSATION)
                    break
        except Exception as e:
            aviso(f"sin perfil ICC para el CMYK ({type(e).__name__}): se usa una conversión simple, los colores pueden diferir")
        if self.tr is None:
            aviso("el archivo no trae perfil ICC CMYK: se usa una conversión simple, los colores pueden diferir")

    def cmyk(self, c, m, y, k):
        if self.tr is not None:
            from PIL import Image, ImageCms
            im = Image.new("CMYK", (1, 1), tuple(round(max(0, min(1, v)) * 255) for v in (c, m, y, k)))
            return ImageCms.applyTransform(im, self.tr).getpixel((0, 0))[:3]
        return tuple(round(255 * (1 - min(1, v1 + k)) ) for v1 in (c, m, y))

    def espacio(self, v, recursos):
        """('Gray'|'RGB'|'CMYK'|'Indexed'|'Sep'|'Pattern', datos…)."""
        v = self.pdf.resolver(v)
        if isinstance(v, Nombre) and recursos:
            cs = self.pdf.resolver((self.pdf.resolver(recursos.get("ColorSpace")) or {}).get(str(v))) if str(v) not in ("DeviceGray", "DeviceRGB", "DeviceCMYK", "Pattern", "G", "RGB", "CMYK") else None
            if cs is not None:
                return self.espacio(cs, recursos)
        if isinstance(v, Nombre):
            return {"DeviceGray": ("Gray",), "G": ("Gray",), "DeviceRGB": ("RGB",), "RGB": ("RGB",), "DeviceCMYK": ("CMYK",), "CMYK": ("CMYK",),
                    "CalGray": ("Gray",), "CalRGB": ("RGB",), "Pattern": ("Pattern",)}.get(str(v), ("Gray",))
        if isinstance(v, list) and v:
            t = str(self.pdf.resolver(v[0]))
            if t == "ICCBased":
                dic = self.pdf.resolver(v[1])
                return {1: ("Gray",), 3: ("RGB",), 4: ("CMYK",)}.get(int(dic.get("N", 3)), ("RGB",))
            if t in ("CalGray", "CalRGB"):
                return ("Gray",) if t == "CalGray" else ("RGB",)
            if t == "Lab":
                aviso("espacio de color Lab no soportado: se usa gris")
                return ("Gray",)
            if t == "Indexed" or t == "I":
                base = self.espacio(v[1], recursos)
                tabla = self.pdf.resolver(v[3])
                tabla = tabla if isinstance(tabla, bytes) else (self.pdf.flujo(v[3]) or b"")
                return ("Indexed", base, int(self.pdf.resolver(v[2])), tabla)
            if t == "Separation":
                return ("Sep", self.espacio(v[2], recursos), self.pdf.resolver(v[3]), str(self.pdf.resolver(v[1])))
            if t == "Pattern":
                return ("Pattern",)
            aviso(f"espacio de color {t} no soportado")
        return ("Gray",)

    def componentes(self, esp):
        t = esp[0]
        return {"Gray": 1, "RGB": 3, "CMYK": 4, "Indexed": 1, "Sep": 1}.get(t, 1)

    def a_rgb(self, esp, comps):
        t = esp[0]
        if t == "Gray":
            g = round(255 * max(0, min(1, comps[0])))
            return (g, g, g)
        if t == "RGB":
            return tuple(round(255 * max(0, min(1, x))) for x in comps[:3])
        if t == "CMYK":
            return self.cmyk(*comps[:4])
        if t == "Sep":
            f = esp[2]
            f = self.pdf.resolver(f) if not isinstance(f, dict) else f
            if isinstance(f, dict) and f.get("FunctionType") == 2:
                c0 = [self.pdf.resolver(x) for x in (self.pdf.resolver(f.get("C0")) or [0.0])]
                c1 = [self.pdf.resolver(x) for x in (self.pdf.resolver(f.get("C1")) or [1.0])]
                n = float(self.pdf.resolver(f.get("N", 1)))
                t_ = comps[0] ** n
                return self.a_rgb(esp[1], [a + t_ * (b - a) for a, b in zip(c0, c1)])
            aviso(f"tinta plana «{esp[3]}» con función no soportada: se usa gris")
            g = round(255 * (1 - comps[0]))
            return (g, g, g)
        if t == "Indexed":
            base, hival, tabla = esp[1], esp[2], esp[3]
            nb = self.componentes(base)
            i = max(0, min(hival, int(comps[0])))
            vals = [b / 255 for b in tabla[i * nb:(i + 1) * nb]]
            return self.a_rgb(base, vals) if len(vals) == nb else (0, 0, 0)
        return (0, 0, 0)


def css(rgb):
    return "#%02x%02x%02x" % tuple(rgb)


def mul(m, n):
    """Aplica m y después n (matrices de PDF: a b c d e f)."""
    a, b, c, d, e, f = m
    A, B, C, D, E, F = n
    return (a * A + b * C, a * B + b * D, c * A + d * C, c * B + d * D, e * A + f * C + E, e * B + f * D + F)


def fmt(x):
    s = f"{x:.3f}".rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s


class Conversor:
    def __init__(self, pdf, raiz, pagina):
        self.pdf, self.color = pdf, Color(pdf)
        mb = [float(self.pdf.resolver(x)) for x in self.pdf.resolver(pagina["MediaBox"])]
        self.ox, self.oy, self.W, self.H = mb[0], mb[1], mb[2] - mb[0], mb[3] - mb[1]
        art = self.pdf.resolver(pagina.get("ArtBox")) or self.pdf.resolver(pagina.get("TrimBox"))
        self.caja = [float(self.pdf.resolver(x)) for x in art] if art else mb
        self.pagina = pagina
        self.cuerpo, self.defs, self.nclip = [], [], 0
        self.capas = []   # para --listar-capas y --capas
        self.oculto, self.ocg_apagados, self.oc_pila = 0, set(), []
        props = self.pdf.resolver((self.pdf.resolver(raiz.get("OCProperties")) or {}).get("D")) or {}
        for r in (self.pdf.resolver(props.get("OFF")) or []):
            self.ocg_apagados.add(int(r))
        self.est = {"ctm": (1, 0, 0, 1, 0, 0), "relleno": "#000000", "trazo": "#000000", "esp_r": ("Gray",), "esp_t": ("Gray",), "ca": 1.0, "CA": 1.0,
                    "ancho": 1.0, "cap": "butt", "join": "miter", "abiertos": 0}
        self.pila = []
        self.ruta, self.pend_clip = [], None
        self.texto_avisado = False

    def pt(self, x, y):
        a, b, c, d, e, f = self.est["ctm"]
        px, py = a * x + c * y + e, b * x + d * y + f
        return px - self.ox, (self.oy + self.H) - py

    def ruta_d(self):
        return " ".join(self.ruta)

    def ejecutar(self, contenido, recursos):
        pila = []
        for t in tokens_contenido(contenido):
            if isinstance(t, Op):
                try:
                    self.op(str(t), pila, recursos)
                except Exception as e:
                    aviso(f"operador «{t}» no se pudo aplicar ({type(e).__name__}: {str(e)[:60]})")
                pila = []
            else:
                pila.append(t)

    def op(self, o, a, rec):
        e = self.est
        if o == "q":
            self.pila.append(e)
            self.est = dict(e)
            self.est["abiertos"] = 0
        elif o == "Q":
            for _ in range(self.est["abiertos"]):
                self.cuerpo.append("</g>")
            if self.pila:
                self.est = self.pila.pop()
        elif o == "cm":
            e["ctm"] = mul(tuple(float(x) for x in a[-6:]), e["ctm"])
        elif o == "w":
            e["ancho"] = float(a[-1])
        elif o == "J":
            e["cap"] = ("butt", "round", "square")[int(a[-1]) % 3]
        elif o == "j":
            e["join"] = ("miter", "round", "bevel")[int(a[-1]) % 3]
        elif o == "gs":
            gs = self.pdf.resolver((self.pdf.resolver(rec.get("ExtGState")) or {}).get(str(a[-1]))) or {}
            if "ca" in gs:
                e["ca"] = float(self.pdf.resolver(gs["ca"]))
            if "CA" in gs:
                e["CA"] = float(self.pdf.resolver(gs["CA"]))
            sm = self.pdf.resolver(gs.get("SMask"))
            if sm not in (None, "None") and not (isinstance(sm, Nombre) and sm == "None"):
                aviso("máscara de transparencia (SMask) en un gráfico: no se convierte")
            bm = self.pdf.resolver(gs.get("BM"))
            if bm and str(bm) not in ("Normal", "Compatible") and not isinstance(bm, list):
                aviso(f"modo de fusión {bm}: se dibuja como normal")
        elif o == "m":
            self.ruta.append("M%s %s" % tuple(fmt(v) for v in self.pt(float(a[-2]), float(a[-1]))))
            self.actual = (float(a[-2]), float(a[-1]))
        elif o == "l":
            self.ruta.append("L%s %s" % tuple(fmt(v) for v in self.pt(float(a[-2]), float(a[-1]))))
            self.actual = (float(a[-2]), float(a[-1]))
        elif o == "c":
            p = [self.pt(float(a[-6 + 2 * k]), float(a[-5 + 2 * k])) for k in range(3)]
            self.ruta.append("C" + " ".join("%s %s" % (fmt(x), fmt(y)) for x, y in p))
            self.actual = (float(a[-2]), float(a[-1]))
        elif o == "v":
            p0 = self.pt(*self.actual)
            p = [self.pt(float(a[-4 + 2 * k]), float(a[-3 + 2 * k])) for k in range(2)]
            self.ruta.append("C" + " ".join("%s %s" % (fmt(x), fmt(y)) for x, y in [p0] + p))
            self.actual = (float(a[-2]), float(a[-1]))
        elif o == "y":
            p = [self.pt(float(a[-4 + 2 * k]), float(a[-3 + 2 * k])) for k in range(2)]
            ult = self.pt(float(a[-2]), float(a[-1]))
            self.ruta.append("C" + " ".join("%s %s" % (fmt(x), fmt(y)) for x, y in [p[0], ult, ult]))
            self.actual = (float(a[-2]), float(a[-1]))
        elif o == "h":
            self.ruta.append("Z")
        elif o == "re":
            x, y, w, h = (float(v) for v in a[-4:])
            pts = [self.pt(x, y), self.pt(x + w, y), self.pt(x + w, y + h), self.pt(x, y + h)]
            self.ruta.append("M" + " L".join("%s %s" % (fmt(px), fmt(py)) for px, py in pts) + " Z")
        elif o == "W":
            self.pend_clip = "nonzero"
        elif o == "W*":
            self.pend_clip = "evenodd"
        elif o in ("n", "f", "F", "f*", "S", "s", "B", "B*", "b", "b*"):
            if o in ("s", "b", "b*"):
                self.ruta.append("Z")
            regla = "evenodd" if o.endswith("*") else "nonzero"
            if self.ruta and not self.oculto and o != "n":
                d = self.ruta_d()
                if o in ("f", "F", "f*", "B", "B*", "b", "b*"):
                    op_ = "" if e["ca"] >= 0.999 else ' fill-opacity="%s"' % fmt(e["ca"])
                    self.cuerpo.append('<path d="%s" fill="%s" fill-rule="%s"%s/>' % (d, e["relleno"], regla, op_))
                if o in ("S", "s", "B", "B*", "b", "b*"):
                    k = math.sqrt(abs(e["ctm"][0] * e["ctm"][3] - e["ctm"][1] * e["ctm"][2])) or 1
                    self.cuerpo.append('<path d="%s" fill="none" stroke="%s" stroke-width="%s" stroke-linecap="%s" stroke-linejoin="%s"/>' % (
                        d, e["trazo"], fmt(e["ancho"] * k), e["cap"], e["join"]))
            if self.ruta and o in ("f", "F", "f*", "B", "B*", "b", "b*") and not self.oculto:
                self.capas.append({"tipo": "relleno", "d": self.ruta_d(), "regla": regla, "color": e["relleno"]})
            if self.pend_clip and self.ruta:
                self.capas.append({"tipo": "recorte", "d": self.ruta_d(), "regla": self.pend_clip, "color": None})
                self.nclip += 1
                self.defs.append('<clipPath id="c%d"><path d="%s" clip-rule="%s"/></clipPath>' % (self.nclip, self.ruta_d(), self.pend_clip))
                self.cuerpo.append('<g clip-path="url(#c%d)">' % self.nclip)
                e["abiertos"] += 1
            self.ruta, self.pend_clip = [], None
        elif o in ("g", "G"):
            c = css(self.color.a_rgb(("Gray",), [float(a[-1])]))
            e["relleno" if o == "g" else "trazo"] = c
            e["esp_r" if o == "g" else "esp_t"] = ("Gray",)
        elif o in ("rg", "RG"):
            e["relleno" if o == "rg" else "trazo"] = css(self.color.a_rgb(("RGB",), [float(x) for x in a[-3:]]))
            e["esp_r" if o == "rg" else "esp_t"] = ("RGB",)
        elif o in ("k", "K"):
            e["relleno" if o == "k" else "trazo"] = css(self.color.a_rgb(("CMYK",), [float(x) for x in a[-4:]]))
            e["esp_r" if o == "k" else "esp_t"] = ("CMYK",)
        elif o in ("cs", "CS"):
            esp = self.color.espacio(a[-1], rec)
            e["esp_r" if o == "cs" else "esp_t"] = esp
            ini = [1.0] if esp[0] == "Sep" else [0.0] * self.color.componentes(esp) if esp[0] != "CMYK" else [0, 0, 0, 1.0]
            if esp[0] != "Pattern":
                e["relleno" if o == "cs" else "trazo"] = css(self.color.a_rgb(esp, ini))
        elif o in ("sc", "scn", "SC", "SCN"):
            llave = "esp_r" if o in ("sc", "scn") else "esp_t"
            if a and isinstance(a[-1], Nombre):
                aviso("relleno con patrón o degradado vectorial: no se convierte (exporta el logo a SVG o PNG)")
                return
            e["relleno" if llave == "esp_r" else "trazo"] = css(self.color.a_rgb(e[llave], [float(x) for x in a]))
        elif o == "Do":
            self.dibujar_xobjeto(str(a[-1]), rec)
        elif o in ("BDC", "BMC"):
            oculto = False
            if o == "BDC" and len(a) >= 2 and str(a[-2]) == "OC":
                ref = (self.pdf.resolver(rec.get("Properties")) or {}) if isinstance(rec, dict) else {}
                r = ref.get(str(a[-1])) if isinstance(a[-1], Nombre) else None
                oculto = isinstance(r, Ref) and int(r) in self.ocg_apagados
            self.oc_pila.append(oculto)
            if oculto:
                self.oculto += 1
        elif o == "EMC":
            if self.oc_pila and self.oc_pila.pop():
                self.oculto -= 1
        elif o in ("BT", "Tj", "TJ", "'", '"'):
            if not self.texto_avisado:
                aviso("el dibujo tiene TEXTO sin convertir a contornos: no se dibuja (en Illustrator: Texto > Crear contornos)")
                self.texto_avisado = True
        elif o == "sh":
            aviso("degradado vectorial (sh): no se convierte (exporta el logo a SVG o PNG)")

    def dibujar_xobjeto(self, nombre, rec):
        xo = self.pdf.resolver((self.pdf.resolver(rec.get("XObject")) or {}).get(nombre))
        ref = (self.pdf.resolver(rec.get("XObject")) or {}).get(nombre)
        if not isinstance(ref, Ref):
            return
        dic, datos = self.pdf.objeto(int(ref))
        sub = str(dic.get("Subtype"))
        if sub == "Image":
            if self.oculto:
                return
            png = self.imagen_png(dic, datos, rec)
            if png is None:
                return
            a, b, c, d, e_, f = self.est["ctm"]
            m = (a, -b, -c, d, c + e_ - self.ox, self.oy + self.H - d - f)
            op_ = "" if self.est["ca"] >= 0.999 else ' opacity="%s"' % fmt(self.est["ca"])
            self.cuerpo.append('<image width="1" height="1" preserveAspectRatio="none" transform="matrix(%s)"%s xlink:href="data:image/png;base64,%s"/>' % (
                " ".join(fmt(v) if abs(v) > 1e-9 else "0" for v in m), op_, base64.b64encode(png).decode()))
        elif sub == "Form":
            self.pila.append(self.est)
            self.est = dict(self.est)
            self.est["abiertos"] = 0
            mat = self.pdf.resolver(dic.get("Matrix"))
            if mat:
                self.est["ctm"] = mul(tuple(float(self.pdf.resolver(x)) for x in mat), self.est["ctm"])
            rec2 = self.pdf.resolver(dic.get("Resources")) or rec
            self.ejecutar(datos or b"", rec2)
            for _ in range(self.est["abiertos"]):
                self.cuerpo.append("</g>")
            self.est = self.pila.pop()

    def imagen_png(self, dic, datos, rec):
        from PIL import Image, ImageCms
        pdf = self.pdf
        w, h = int(pdf.resolver(dic["Width"])), int(pdf.resolver(dic["Height"]))
        bpc = int(pdf.resolver(dic.get("BitsPerComponent", 8)))
        filtros = pdf.resolver(dic.get("Filter"))
        filtros = [str(pdf.resolver(f)) for f in (filtros if isinstance(filtros, list) else [filtros] if filtros else [])]
        if bpc != 8 and not dic.get("ImageMask"):
            pass
        if dic.get("ImageMask") in (True, "true"):
            aviso("imagen de máscara (ImageMask): no se convierte")
            return None
        if filtros and filtros[-1] in ("DCTDecode", "DCT"):
            im = Image.open(io.BytesIO(datos))
            im.load()
            esp = self.color.espacio(dic.get("ColorSpace"), rec) if dic.get("ColorSpace") else ("RGB",)
            if im.mode == "CMYK" and self.color.tr is not None:
                im = ImageCms.applyTransform(im, self.color.tr)
            im = im.convert("RGBA")
        else:
            esp = self.color.espacio(dic.get("ColorSpace"), rec)
            nc = self.color.componentes(esp)
            if bpc == 16:
                datos = datos[0::2]
                bpc = 8
            if bpc < 8:
                fila = (w * nc * bpc + 7) // 8
                mask, out = (1 << bpc) - 1, bytearray()
                for r in range(h):
                    linea = datos[r * fila:(r + 1) * fila]
                    vals = []
                    for byte in linea:
                        for s in range(8 - bpc, -1, -bpc):
                            vals.append((byte >> s) & mask)
                    out += bytes(vals[:w * nc]) if esp[0] == "Indexed" else bytes(min(255, v * 255 // mask) for v in vals[:w * nc])
                datos = bytes(out)
            if len(datos) < w * h * nc:
                datos = datos + bytes(w * h * nc - len(datos))
            datos = datos[:w * h * nc]
            dec = [float(pdf.resolver(x)) for x in (pdf.resolver(dic.get("Decode")) or [])]
            invertir = len(dec) >= 2 and dec[0] > dec[1] and esp[0] != "Indexed"
            if invertir:
                datos = bytes(255 - v for v in datos)
            if esp[0] == "Gray":
                im = Image.frombytes("L", (w, h), datos).convert("RGBA")
            elif esp[0] == "RGB":
                im = Image.frombytes("RGB", (w, h), datos).convert("RGBA")
            elif esp[0] == "CMYK":
                im = Image.frombytes("CMYK", (w, h), datos)
                im = (ImageCms.applyTransform(im, self.color.tr) if self.color.tr is not None else im.convert("RGB")).convert("RGBA")
            elif esp[0] in ("Indexed", "Sep"):
                if esp[0] == "Indexed":
                    paleta = [self.color.a_rgb(esp, [i]) for i in range(esp[2] + 1)]
                else:
                    paleta = [self.color.a_rgb(esp, [i / 255]) for i in range(256)]
                paleta += [(0, 0, 0)] * (256 - len(paleta))
                im = Image.frombytes("P", (w, h), datos)
                im.putpalette([c for rgb in paleta for c in rgb])
                im = im.convert("RGBA")
            else:
                aviso("imagen con un espacio de color no soportado")
                return None
        sm = dic.get("SMask")
        if isinstance(sm, Ref):
            sd, sdatos = pdf.objeto(int(sm))
            try:
                sw, sh_ = int(pdf.resolver(sd["Width"])), int(pdf.resolver(sd["Height"]))
                alfa = Image.frombytes("L", (sw, sh_), (sdatos or b"")[:sw * sh_].ljust(sw * sh_, b"\x00")).resize(im.size, Image.BILINEAR)
                im.putalpha(alfa)
            except Exception:
                aviso("no se pudo leer la transparencia de una imagen")
        elif dic.get("Mask") is not None:
            aviso("imagen con máscara de color/recorte (Mask): no se convierte la transparencia")
        buf = io.BytesIO()
        im.save(buf, "PNG", optimize=False)
        return buf.getvalue()


def convertir(ruta):
    pdf = Pdf(Path(ruta).read_bytes())
    raiz, pagina = pdf.pagina()
    conv = Conversor(pdf, raiz, pagina)
    cont = pdf.resolver(pagina.get("Contents"))
    partes = cont if isinstance(cont, list) else [pagina.get("Contents")]
    contenido = b"\n".join((pdf.flujo(p) or b"") for p in partes)
    recursos = pdf.resolver(pagina.get("Resources")) or {}
    conv.ejecutar(contenido, recursos)
    for _ in range(conv.est["abiertos"]):
        conv.cuerpo.append("</g>")
    return conv


def _subtrazos(d, k=20):
    """Solo entiende rutas absolutas M/L/C/Z, las que escribe el Conversor."""
    polis, cur, x, y = [], [], 0.0, 0.0
    toks = re.findall(r"[MLCZ]|-?\d+\.?\d*", d)
    i = 0
    while i < len(toks):
        t = toks[i]
        i += 1
        if t == "M":
            if cur:
                polis.append(cur)
            x, y = float(toks[i]), float(toks[i + 1])
            i += 2
            cur = [(x, y)]
        elif t == "L":
            x, y = float(toks[i]), float(toks[i + 1])
            i += 2
            cur.append((x, y))
        elif t == "C":
            c = [float(v) for v in toks[i:i + 6]]
            i += 6
            for s in range(1, k + 1):
                u = s / k
                a, b, cc, dd = (1 - u) ** 3, 3 * u * (1 - u) ** 2, 3 * u * u * (1 - u), u ** 3
                cur.append((a * x + b * c[0] + cc * c[2] + dd * c[4], a * y + b * c[1] + cc * c[3] + dd * c[5]))
            x, y = c[4], c[5]
    if cur:
        polis.append(cur)
    return polis


def caja_de(ds):
    pts = [p for d in ds for poli in _subtrazos(d, 6) for p in poli]
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    return min(xs), min(ys), max(xs), max(ys)


def mascara_capa(d, caja, ancho=360):
    """Con Pillow (regla par-impar): compara capas sin abrir el navegador."""
    from PIL import Image, ImageChops, ImageDraw
    x0, y0, x1, y1 = caja
    k = ancho / max(1e-6, x1 - x0)
    m = Image.new("1", (ancho, max(1, round((y1 - y0) * k))), 0)
    for poli in _subtrazos(d):
        t = Image.new("1", m.size, 0)
        if len(poli) > 2:
            ImageDraw.Draw(t).polygon([((px - x0) * k, (py - y0) * k) for px, py in poli], fill=1)
        m = ImageChops.logical_xor(m, t)
    return m.convert("L")


def listar_capas(conv, vista=None):
    from PIL import Image, ImageDraw
    if not conv.capas:
        print("El dibujo no tiene formas vectoriales (recortes ni rellenos).")
        return
    utiles = [c["d"] for c in conv.capas if (lambda b: b[2] - b[0] < 0.95 * conv.W)(caja_de([c["d"]]))]   # sin los recortes del tamaño de la página
    caja = caja_de(utiles or [c["d"] for c in conv.capas])
    mascaras = [mascara_capa(c["d"], caja) for c in conv.capas]
    total = max(1, max(m.histogram()[255] for m in mascaras))
    print(f"{len(conv.capas)} formas (en el orden en que se dibujan). Área relativa a la mayor:")
    for i, (c, m) in enumerate(zip(conv.capas, mascaras), 1):
        bx = caja_de([c["d"]])
        print(f"  {i:>3}  {c['tipo']:<8} área {m.histogram()[255] / total:5.2f}  caja ({bx[0]:.0f},{bx[1]:.0f})-({bx[2]:.0f},{bx[3]:.0f})" + (f"  color {c['color']}" if c["color"] else ""))
    if vista:
        w, h = mascaras[0].size
        cols = 4
        filas = (len(mascaras) + cols - 1) // cols
        hoja = Image.new("RGB", (cols * (w + 20), filas * (h + 40)), "#ffffff")
        dib = ImageDraw.Draw(hoja)
        for i, m in enumerate(mascaras):
            x, y = (i % cols) * (w + 20) + 10, (i // cols) * (h + 40) + 30
            dib.text((x, y - 22), f"capa {i + 1} ({conv.capas[i]['tipo']})", fill="#333333")
            hoja.paste(Image.new("RGB", m.size, "#0046AD"), (x, y), m)
            dib.rectangle((x, y, x + w, y + h), outline="#cccccc")
        hoja.save(vista)
        print(f"Hoja de capas: {vista}")
    print("Para un logo plano con la silueta de algunas capas: --capas 3,5 --color \"#RRGGBB\"")


def svg_plano(conv, numeros, color, ancho):
    try:
        elegidas = [conv.capas[n - 1] for n in numeros]
    except IndexError:
        raise ValueError(f"hay {len(conv.capas)} capas; usa números entre 1 y {len(conv.capas)} (mira --listar-capas)")
    x0, y0, x1, y1 = caja_de([c["d"] for c in elegidas])
    m = max(x1 - x0, y1 - y0) * 0.01
    vx, vy, vw, vh = x0 - m, y0 - m, (x1 - x0) + 2 * m, (y1 - y0) + 2 * m
    w, h = int(round(ancho)), int(round(ancho * vh / vw))
    cuerpo = "".join('<path d="%s" fill="%s" fill-rule="%s"/>' % (c["d"], color, c["regla"]) for c in elegidas)
    return ('<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="%s %s %s %s">%s</svg>' % (w, h, fmt(vx), fmt(vy), fmt(vw), fmt(vh), cuerpo)), w, h


def pdf_a_svg(ruta, ancho):
    conv = convertir(ruta)
    ax0, ay0, ax1, ay1 = conv.caja
    vx, vy, vw, vh = ax0 - conv.ox, (conv.oy + conv.H) - ay1, ax1 - ax0, ay1 - ay0
    px_w, px_h = int(round(ancho)), int(round(ancho * vh / vw))
    svg = ('<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="%d" height="%d" viewBox="%s %s %s %s">'
           '<defs>%s</defs>%s</svg>' % (px_w, px_h, fmt(vx), fmt(vy), fmt(vw), fmt(vh), "".join(conv.defs), "".join(conv.cuerpo)))
    return svg, px_w, px_h


BASE_CSS = 1200   # la resolución final sale del factor de pantalla: un SVG de 2400 px CSS tardaba 90 s; así, 1 s


def renderizar(svg, w, h, ancho_final):
    from PIL import Image
    with tempfile.TemporaryDirectory() as tmp:
        entrada, salida = Path(tmp) / "logo.svg", Path(tmp) / "logo.png"
        entrada.write_text(svg, encoding="utf-8")
        resultado = subprocess.run(["node", str(Path(__file__).with_name("rasterizar-svg.mjs")), str(entrada), str(salida),
                                    str(w), str(h), str(max(1.0, ancho_final / w))], capture_output=True, text=True)
        if resultado.returncode != 0:
            salir(resultado.stderr.strip() or "rasterizar-svg.mjs falló")
        return Image.open(io.BytesIO(salida.read_bytes())).convert("RGBA")


def svg_a_ancho(texto, ancho):
    m = re.search(r"<svg\b[^>]*>", texto, re.S)
    if not m:
        raise ValueError("el archivo no contiene un elemento <svg>")
    etiqueta = m.group(0)
    vb = re.search(r'viewBox\s*=\s*["\']([^"\']+)["\']', etiqueta)
    if vb:
        nums = [float(x) for x in re.split(r"[\s,]+", vb.group(1).strip())]
        vw, vh = nums[2], nums[3]
    else:
        w_ = re.search(r'\bwidth\s*=\s*["\']([\d.]+)', etiqueta)
        h_ = re.search(r'\bheight\s*=\s*["\']([\d.]+)', etiqueta)
        if not (w_ and h_):
            raise ValueError("el SVG no declara viewBox ni width/height")
        vw, vh = float(w_.group(1)), float(h_.group(1))
    nueva = re.sub(r'\s(width|height)\s*=\s*["\'][^"\']*["\']', "", etiqueta)
    if not vb:
        nueva = nueva.replace("<svg", '<svg viewBox="0 0 %s %s"' % (fmt(vw), fmt(vh)), 1)
    alto = int(round(ancho * vh / vw))
    nueva = nueva.replace("<svg", '<svg width="%d" height="%d"' % (ancho, alto), 1)
    return texto.replace(etiqueta, nueva, 1), ancho, alto


def desde_raster(ruta):
    from PIL import Image
    im = Image.open(ruta).convert("RGBA")
    if min(im.getchannel("A").getextrema()) < 250:
        return im   # ya trae transparencia
    uri = logo_sin_fondo(ruta)
    if uri:
        return Image.open(io.BytesIO(base64.b64decode(uri.split(",", 1)[1]))).convert("RGBA")
    raise ValueError("el logo tiene fondo opaco y varios colores: no se puede separar de su fondo ni sacar la versión blanca. "
                     "Entrega el archivo vectorial (.ai, .pdf o .svg) o un PNG con fondo transparente.")


def recortar(im, umbral=6, margen=0):
    caja = im.getchannel("A").point(lambda v: 255 if v > umbral else 0).getbbox()
    if not caja:
        raise ValueError("el logo salió vacío (sin ningún píxel visible)")
    x0, y0, x1, y1 = caja
    return im.crop((max(0, x0 - margen), max(0, y0 - margen), min(im.width, x1 + margen), min(im.height, y1 + margen)))


def en_blanco(im):
    from PIL import Image
    b = Image.new("RGBA", im.size, (255, 255, 255, 0))
    b.putalpha(im.getchannel("A"))
    return b


def hoja_de_revision(color, blanco, destino):
    from PIL import Image, ImageDraw
    k = 520 / max(color.width, color.height)
    c, b = (x.resize((max(1, round(x.width * k)), max(1, round(x.height * k))), Image.LANCZOS) for x in (color, blanco))
    pad = 40
    hoja = Image.new("RGB", (2 * (c.width + 2 * pad), c.height + 2 * pad + 28), "#ffffff")
    d = ImageDraw.Draw(hoja)
    d.rectangle((c.width + 2 * pad, 0, hoja.width, hoja.height), fill="#0046AD")
    hoja.paste(c, (pad, pad + 28), c)
    hoja.paste(b, (c.width + 3 * pad, pad + 28), b)
    d.text((pad, 8), "a color sobre blanco", fill="#333333")
    d.text((c.width + 3 * pad, 8), "blanco sobre azul", fill="#ffffff")
    hoja.save(destino)


def main():
    for flujo in (sys.stdout, sys.stderr):
        try:
            flujo.reconfigure(encoding="utf-8", errors="replace")
        except Exception:  # noqa: BLE001
            pass
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--entrada", required=True, help=".ai, .pdf, .svg, .png, .webp o .jpg")
    ap.add_argument("--salida", help="carpeta de salida (por defecto, la de la entrada)")
    ap.add_argument("--nombre", help="nombre base de los archivos (por defecto, el de la entrada)")
    ap.add_argument("--ancho", type=int, default=2400, help="ancho en px del dibujo (default 2400: sobra para 4K; el recorte lo deja un poco menor)")
    ap.add_argument("--vista", help="ruta de una imagen de revisión (a color sobre blanco y en blanco sobre azul; con --listar-capas, la hoja de capas)")
    ap.add_argument("--listar-capas", action="store_true", help=".ai/.pdf: lista las formas del dibujo (sombras, brillos, cuerpo) sin generar nada")
    ap.add_argument("--capas", help=".ai/.pdf: números de las formas (de --listar-capas) cuya unión es el logo PLANO, p. ej. 5,6,8")
    ap.add_argument("--color", default=None, help="con --capas: color del logo plano (#RRGGBB; por defecto, el primer relleno del dibujo o #000000)")
    a = ap.parse_args()
    ent = Path(a.entrada)
    if not ent.exists():
        salir(f"No existe {ent}")
    ext = ent.suffix.lower()
    sal = Path(a.salida) if a.salida else ent.parent
    sal.mkdir(parents=True, exist_ok=True)
    nombre = a.nombre or re.sub(r"[^\w\-]+", "-", ent.stem.lower()).strip("-") or "logo"
    ancho = max(400, min(8000, a.ancho))
    try:
        if ext in (".ai", ".pdf") and (a.listar_capas or a.capas):
            conv = convertir(ent)
            if a.listar_capas:
                listar_capas(conv, a.vista)
                return
            numeros = [int(x) for x in re.findall(r"\d+", a.capas)]
            color = a.color or next((c["color"] for c in conv.capas if c["color"]), "#000000")
            if not re.fullmatch(r"#[0-9A-Fa-f]{6}", color):
                salir(f"--color debe ser #RRGGBB (recibido {color})")
            svg, w, h = svg_plano(conv, numeros, color, BASE_CSS)
            (sal / f"{nombre}.svg").write_text(svg, encoding="utf-8")
            (sal / f"{nombre}-blanco.svg").write_text(svg_plano(conv, numeros, "#ffffff", BASE_CSS)[0], encoding="utf-8")
            im = renderizar(svg, w, h, ancho)
        elif ext in (".ai", ".pdf"):
            svg, w, h = pdf_a_svg(ent, BASE_CSS)
            (sal / f"{nombre}.svg").write_text(svg, encoding="utf-8")
            im = renderizar(svg, w, h, ancho)
        elif ext == ".svg":
            svg, w, h = svg_a_ancho(ent.read_text(encoding="utf-8", errors="replace"), BASE_CSS)
            im = renderizar(svg, w, h, ancho)
        elif ext in (".png", ".webp", ".jpg", ".jpeg"):
            im = desde_raster(ent)
        else:
            salir(f"Formato {ext} no soportado: usa .ai, .pdf, .svg, .png, .webp o .jpg")
        im = recortar(im)
    except ValueError as e:
        salir(str(e))
    except ImportError as e:
        salir(f"Falta una biblioteca ({e}): esta herramienta corre con temp/logo/.venv y scripts/requirements-logo.txt (references/logo.md). Pide confirmación al usuario antes de crearlo.")
    color, blanco = im, en_blanco(im)
    color.save(sal / f"{nombre}.png", optimize=True)
    blanco.save(sal / f"{nombre}-blanco.png", optimize=True)
    print(f"{sal / (nombre + '.png')}  ({color.width}x{color.height}, a color, fondo transparente)")
    print(f"{sal / (nombre + '-blanco.png')}  (la misma silueta en blanco, para fondos azules u oscuros)")
    if ext in (".ai", ".pdf"):
        print(f"{sal / (nombre + '.svg')}  (vector)" + (f"  y {sal / (nombre + '-blanco.svg')}" if a.capas else ""))
    if a.vista:
        hoja_de_revision(color, blanco, a.vista)
        print(f"{a.vista}  (revísala: el logo a color sobre blanco y en blanco sobre azul)")
    if color.width < 800:
        print(f"AVISO: el logo mide solo {color.width} px de ancho: se verá borroso en pantallas grandes. Pide un archivo vectorial.", file=sys.stderr)
    for av in AVISOS:
        print(f"AVISO: {av}", file=sys.stderr)


if __name__ == "__main__":
    main()
