"""Gate de la regla de comentarios de AGENTS.md.

Corre como hook PostToolUse y devuelve a Claude los comentarios y docstrings que agrego, para
que los justifique o los borre. No se fia del payload de la herramienta: lee el diff del
arbol de trabajo, porque un archivo editado con Bash (sed, heredoc) no pasa por Edit/Write
y de otro modo escaparia del gate.

Los docstrings no se reconocen linea a linea (una comilla triple abre o cierra cualquier
string): se ubican con ast en el archivo actual y cuentan si tocan una linea agregada.

Cada hallazgo se reporta una sola vez: los ya reportados se recuerdan en .git/ para que uno
que sobrevivio a la revision no vuelva a interrumpir en cada edicion posterior. Un docstring
que cambia de texto se vuelve a reportar.
"""
import ast
import hashlib
import json
import os
import re
import subprocess
import sys

EXT_HASH = {'.py'}
EXT_SLASH = {'.ts', '.tsx', '.js', '.jsx', '.css'}
EXTS = EXT_HASH | EXT_SLASH

# Las migraciones documentan una decision de esquema irreversible: AGENTS.md las exceptua.
EXCLUIDOS = ('migrations/versions/', 'node_modules/', '.claude/hooks/')

PRAGMAS = ('#!', '# type:', '# noqa', '# pragma', '# ruff:', '# mypy:', '# -*-',
           '// eslint', '/* eslint', '// @ts-', '// prettier', '// biome-ignore')

MAX_HALLAZGOS = 12
MAX_BYTES_NUEVO = 200_000
HUNK = re.compile(r'^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@')

MENSAJE = """\
[AGENTS.md - comentarios] Agregaste {n} comentario(s) o docstring(s). Antes de seguir, pasa
cada uno por esta prueba y EDITA el archivo para borrar los que no la pasen:

  1. Lo dice ya el codigo? (la firma, el nombre, el assert de la linea siguiente) -> BORRAR.
  2. Narra el arreglo o la decision ("era la causa de", "decision del usuario",
     "se mide sobre X porque")? -> BORRAR.
  3. Ya lo dijiste en otro archivo o en el nombre de un test? -> BORRAR el duplicado.
  4. Es un docstring que repite la firma o el nombre, o que crece a varios parrafos?
     -> BORRAR o dejar una linea.

Solo sobrevive lo que el codigo no puede decir por si mismo: una rareza del motor, un
invariante que no se ve en la firma, por que se descarto la alternativa obvia.

{hallazgos}

Si alguno pasa la prueba, dejalo y sigue; no se vuelve a reportar."""


def sh(args):
    r = subprocess.run(args, capture_output=True, text=True, encoding='utf-8', errors='replace')
    return r.stdout if r.returncode == 0 else ''


def es_comentario(linea, ext):
    s = linea.strip()
    if not s or s.startswith(PRAGMAS):
        return False
    if ext in EXT_HASH:
        return s.startswith('#')
    return s.startswith(('//', '/*')) or (s.startswith('*') and not s.startswith('*/'))


def incluido(ruta):
    return os.path.splitext(ruta)[1] in EXTS and not any(x in ruta for x in EXCLUIDOS)


def cambios(raiz):
    """(comentarios agregados, {ruta .py: lineas agregadas, o None si el archivo es nuevo})."""
    comentarios, lineas_py = [], {}
    diff = sh(['git', '-C', raiz, 'diff', '-U0', 'HEAD', '--', *(f'*{e}' for e in EXTS)])
    ruta, numero = None, 0
    for linea in diff.splitlines():
        if linea.startswith('+++ '):
            ruta = linea[6:] if linea.startswith('+++ b/') else None
            continue
        if ruta is None or not incluido(ruta):
            continue
        hunk = HUNK.match(linea)
        if hunk:
            numero = int(hunk.group(1))
            continue
        if linea.startswith('+'):
            ext = os.path.splitext(ruta)[1]
            if es_comentario(linea[1:], ext):
                comentarios.append((ruta, linea[1:].strip()))
            if ext in EXT_HASH:
                lineas_py.setdefault(ruta, set()).add(numero)
            numero += 1

    for ruta in sh(['git', '-C', raiz, 'ls-files', '--others', '--exclude-standard']).splitlines():
        if not incluido(ruta):
            continue
        entero = os.path.join(raiz, ruta)
        try:
            if os.path.getsize(entero) > MAX_BYTES_NUEVO:
                continue
            with open(entero, encoding='utf-8', errors='replace') as fh:
                for linea in fh:
                    if es_comentario(linea, os.path.splitext(ruta)[1]):
                        comentarios.append((ruta, linea.strip()))
        except OSError:
            continue
        if ruta.endswith('.py'):
            lineas_py[ruta] = None
    return comentarios, lineas_py


def docstrings(raiz, lineas_py):
    for ruta, agregadas in lineas_py.items():
        try:
            with open(os.path.join(raiz, ruta), encoding='utf-8', errors='replace') as fh:
                arbol = ast.parse(fh.read())
        except (OSError, SyntaxError, ValueError):
            continue
        for nodo in ast.walk(arbol):
            if not isinstance(nodo, (ast.Module, ast.ClassDef, ast.FunctionDef, ast.AsyncFunctionDef)) or not nodo.body:
                continue
            primero = nodo.body[0]
            if not (isinstance(primero, ast.Expr) and isinstance(primero.value, ast.Constant) and isinstance(primero.value.value, str)):
                continue
            rango = set(range(primero.lineno, primero.end_lineno + 1))
            if agregadas is not None and not agregadas & rango:
                continue
            texto = primero.value.value.strip()
            titulo = texto.splitlines()[0] if texto else ''
            yield ruta, f'docstring de {len(rango)} linea(s), linea {primero.lineno}: {titulo}', texto


def main():
    try:
        sys.stderr.reconfigure(encoding='utf-8', errors='replace')
    except (AttributeError, OSError):
        pass
    try:
        json.load(sys.stdin)
    except Exception:
        pass

    ubicacion = sh(['git', 'rev-parse', '--show-toplevel', '--absolute-git-dir']).split()
    if len(ubicacion) != 2:
        return 0
    raiz, gitdir = ubicacion

    memoria = os.path.join(gitdir, 'claude-comentarios-vistos')
    try:
        with open(memoria, encoding='utf-8') as fh:
            vistos = set(fh.read().split())
    except OSError:
        vistos = set()

    comentarios, lineas_py = cambios(raiz)
    hallazgos = [(r, t, t) for r, t in comentarios] + list(docstrings(raiz, lineas_py))

    nuevos, huellas = [], []
    for ruta, mostrado, clave in hallazgos:
        h = hashlib.sha1(f'{ruta}\x00{clave}'.encode('utf-8')).hexdigest()
        if h in vistos or h in huellas:
            continue
        huellas.append(h)
        nuevos.append((ruta, mostrado))

    if not nuevos:
        return 0

    try:
        with open(memoria, 'a', encoding='utf-8') as fh:
            fh.write('\n'.join(huellas) + '\n')
    except OSError:
        pass

    muestra = nuevos[:MAX_HALLAZGOS]
    render = '\n'.join(f'  {r}: {t}' for r, t in muestra)
    if len(nuevos) > len(muestra):
        render += f'\n  ... y {len(nuevos) - len(muestra)} mas'
    sys.stderr.write(MENSAJE.format(n=len(nuevos), hallazgos=render) + '\n')
    return 2


if __name__ == '__main__':
    sys.exit(main())
