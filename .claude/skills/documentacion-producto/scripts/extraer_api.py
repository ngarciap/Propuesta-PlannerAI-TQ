import argparse
import importlib
import inspect
import json
import os
import re
import sys
import traceback
from pathlib import Path

sys.dont_write_bytecode = True

AYUDA = """Introspección del backend FastAPI: endpoints con su contrato OpenAPI y su seguridad, tablas de SQLAlchemy con
columnas, claves foráneas e índices, y los nombres (nunca los valores) de las variables de configuración.
Se ejecuta con el Python del API; importa main.app con BE_USE_MOCK=BACK_MOCK y BE_AUTH_DISABLED=false."""

RX_SESION = re.compile(r"current_user|usuario_actual|get_user|autentic", re.I)
RX_ROL = re.compile(r"(^|_)rol(es)?(_|$)", re.I)


def relativo(ruta, api):
    try:
        return Path(ruta).resolve().relative_to(api).as_posix()
    except (TypeError, ValueError):
        return ""


def modulo_de(nombre_modulo):
    partes = (nombre_modulo or "").split(".")
    return partes[1] if len(partes) > 2 and partes[0] == "modules" else None


def nombre_dependencia(call):
    return getattr(call, "__qualname__", None) or getattr(call, "__name__", None) or type(call).__name__


def roles_de(call):
    try:
        cerradas = inspect.getclosurevars(call).nonlocals
    except (TypeError, ValueError):
        return []
    roles = []
    for valor in cerradas.values():
        if isinstance(valor, str):
            roles.append(valor)
        elif isinstance(valor, (tuple, list, set, frozenset)) and all(isinstance(x, str) for x in valor):
            roles.extend(valor)
    return roles


def seguridad(dependant):
    from fastapi.security.api_key import APIKeyBase
    from fastapi.security.base import SecurityBase

    nombres, apikey, roles, deps_sesion, deps_rol = [], False, [], [], []

    def recorrer(d):
        nonlocal apikey
        for sub in d.dependencies:
            call = sub.call
            if call is None:
                continue
            nombre = nombre_dependencia(call)
            nombres.append(nombre)
            if isinstance(call, APIKeyBase):
                apikey = True
            elif RX_SESION.search(nombre) or (isinstance(call, SecurityBase) and not deps_sesion):
                deps_sesion.append(nombre)
            externo = nombre.split(".<locals>")[0]
            if RX_ROL.search(externo):
                deps_rol.append(externo)
                roles.extend(roles_de(call) or [externo])
            recorrer(sub)

    recorrer(dependant)
    unicos = lambda xs: list(dict.fromkeys(xs))
    return {"dependencias": unicos(nombres), "sesion": bool(deps_sesion or deps_rol), "apikey": apikey, "roles": unicos(roles),
            "dependencias_sesion": unicos(deps_sesion), "dependencias_rol": unicos(deps_rol)}


def rutas_api(app):
    from fastapi import routing

    if hasattr(routing, "iter_route_contexts"):
        return [c for c in routing.iter_route_contexts(app.routes) if isinstance(c.original_route, routing.APIRoute)]
    return [r for r in app.routes if isinstance(r, routing.APIRoute)]


def rutas(app, api):
    salida = []
    for ruta in rutas_api(app):
        endpoint = inspect.unwrap(ruta.endpoint)
        try:
            archivo = relativo(inspect.getsourcefile(endpoint), api)
        except TypeError:
            archivo = ""
        seg = seguridad(ruta.dependant)
        salida.append({
            "metodos": sorted(m for m in ruta.methods if m != "HEAD"),
            "ruta": ruta.path,
            "nombre": ruta.name,
            "operacion": ruta.unique_id,
            "modulo": modulo_de(endpoint.__module__),
            "archivo": archivo,
            "publico": not (seg["sesion"] or seg["apikey"] or seg["roles"]),
            **seg,
        })
    return salida


def importar_modelos(api):
    importados, fallidos = [], []
    for nombre in ("models.py", "tables.py"):
        for ruta in sorted((api / "modules").rglob(nombre)):
            modulo = ".".join(ruta.relative_to(api).with_suffix("").parts)
            try:
                importados.append(importlib.import_module(modulo))
            except Exception as e:
                fallidos.append(f"{modulo}: {type(e).__name__}: {e}")
    return importados, fallidos


def metadatos(importados):
    from sqlalchemy import MetaData

    vistos = {}
    candidatos = [m for n, m in list(sys.modules.items()) if n == "common" or n.startswith("common.")] + importados
    for mod in candidatos:
        for valor in list(vars(mod).values()):
            meta = valor if isinstance(valor, MetaData) else getattr(valor, "metadata", None) if isinstance(valor, type) else None
            if isinstance(meta, MetaData):
                vistos[id(meta)] = meta
    return list(vistos.values())


def duenos_de_tablas(metas, importados, api):
    from sqlalchemy import Table

    duenos = {}
    for meta in metas:
        registro = None
        for mod in list(sys.modules.values()):
            base = getattr(mod, "Base", None)
            if isinstance(base, type) and getattr(base, "metadata", None) is meta and hasattr(base, "registry"):
                registro = base.registry
                break
        if registro is None:
            continue
        for mapper in registro.mappers:
            cls = mapper.class_
            for tabla in mapper.tables:
                duenos.setdefault(id(tabla), (cls.__module__, cls.__name__, relativo(inspect.getsourcefile(cls), api)))
    for mod in importados:
        for valor in vars(mod).values():
            if isinstance(valor, Table):
                duenos.setdefault(id(valor), (mod.__name__, None, relativo(getattr(mod, "__file__", ""), api)))
    return duenos


def nombres_ddl(tabla):
    from sqlalchemy.dialects import mssql
    from sqlalchemy.schema import CreateIndex, CreateTable

    fks, indices = {}, {}
    dialecto = mssql.dialect()
    try:
        ddl = str(CreateTable(tabla).compile(dialect=dialecto))
        for m in re.finditer(r"CONSTRAINT \[?(\w+)\]? FOREIGN KEY \(([^)]*)\)", ddl):
            fks[tuple(c.strip(" []") for c in m[2].split(","))] = m[1]
    except Exception:
        pass
    for idx in tabla.indexes:
        try:
            m = re.search(r"INDEX \[?(\w+)\]?", str(CreateIndex(idx).compile(dialect=dialecto)))
            if m:
                indices[id(idx)] = m[1]
        except Exception:
            pass
    return fks, indices


def tipo_sql(columna):
    from sqlalchemy.dialects import mssql

    try:
        return columna.type.compile(dialect=mssql.dialect())
    except Exception:
        return type(columna.type).__name__


def tablas(metas, importados, api):
    from sqlalchemy import UniqueConstraint

    duenos = duenos_de_tablas(metas, importados, api)
    salida = []
    for meta in metas:
        for tabla in meta.sorted_tables:
            modulo_py, clase, archivo = duenos.get(id(tabla), ("", None, ""))
            nombres_fk, nombres_idx = nombres_ddl(tabla)
            fks = []
            for fk in tabla.foreign_key_constraints:
                cols = [c.name for c in fk.columns]
                refcols = [e.column.name for e in fk.elements]
                fks.append({"col": ", ".join(cols), "ref": fk.referred_table.name, "refesquema": fk.referred_table.schema,
                            "refcol": ", ".join(refcols), "nombre": nombres_fk.get(tuple(cols)) or (fk.name if isinstance(fk.name, str) else ""),
                            "ondelete": fk.ondelete or ""})
            indices = [{"nombre": nombres_idx.get(id(i)) or (i.name if isinstance(i.name, str) else ""), "columnas": [c.name for c in i.columns], "unico": bool(i.unique)}
                       for i in tabla.indexes]
            indices += [{"nombre": u.name if isinstance(u.name, str) else "", "columnas": [c.name for c in u.columns], "unico": True}
                        for u in tabla.constraints if isinstance(u, UniqueConstraint)]
            salida.append({
                "nombre": tabla.name,
                "esquema": tabla.schema,
                "clase": clase,
                "modulo": modulo_de(modulo_py),
                "archivo": archivo,
                "columnas": [{"nombre": c.name, "tipo": tipo_sql(c), "pk": bool(c.primary_key), "nulo": bool(c.nullable)} for c in tabla.columns],
                "fks": fks,
                "indices": indices,
            })
    return salida


def configuracion(api):
    from pydantic_settings import BaseSettings

    try:
        mod = importlib.import_module("core.config")
    except Exception:
        return {"archivo": "", "clases": []}
    clases = [v for v in vars(mod).values() if isinstance(v, type) and issubclass(v, BaseSettings) and v is not BaseSettings]
    return {"archivo": relativo(mod.__file__, api), "clases": [{"nombre": c.__name__, "variables": list(c.model_fields)} for c in clases]}


def aplicacion(app):
    manejadores = [k.__name__ if isinstance(k, type) else str(k) for k in app.exception_handlers]
    middlewares = [getattr(m.cls, "__name__", str(m.cls)) for m in app.user_middleware]
    return {"titulo": app.title, "version": app.version, "openapi_url": app.openapi_url, "docs_url": app.docs_url,
            "redoc_url": app.redoc_url, "middlewares": middlewares, "manejadores_error": manejadores}


def main():
    parser = argparse.ArgumentParser(description=AYUDA)
    parser.add_argument("--api", type=Path, default=Path.cwd(), help="carpeta del API (la que tiene main.py)")
    parser.add_argument("--salida", type=Path, required=True, help="archivo JSON de salida")
    opciones = parser.parse_args()
    api = opciones.api.resolve()
    salida = opciones.salida.resolve()
    if not (api / "main.py").is_file():
        sys.exit(f"ERROR: no hay main.py en {api}")
    os.environ["BE_USE_MOCK"] = "BACK_MOCK"
    os.environ["BE_AUTH_DISABLED"] = "false"
    os.chdir(api)
    sys.path.insert(0, str(api))
    try:
        app = importlib.import_module("main").app
        especificacion = app.openapi()
    except Exception as e:
        traceback.print_exc(limit=3, file=sys.stderr)
        sys.exit(f"ERROR: no se pudo importar main.app ni generar su OpenAPI ({type(e).__name__}: {e}). "
                 "Revisa que el Python sea el del API y tenga sus dependencias instaladas.")
    importados, fallidos = importar_modelos(api)
    datos = {
        "app": aplicacion(app),
        "openapi": especificacion,
        "rutas": rutas(app, api),
        "tablas": tablas(metadatos(importados), importados, api),
        "config": configuracion(api),
        "modulos": sorted(p.name for p in (api / "modules").iterdir() if p.is_dir() and not p.name.startswith(("_", "."))) if (api / "modules").is_dir() else [],
        "avisos": [f"No se pudo importar {f}" for f in fallidos],
    }
    salida.parent.mkdir(parents=True, exist_ok=True)
    salida.write_text(json.dumps(datos, ensure_ascii=False, indent=1, default=str), encoding="utf-8")
    fks = sum(len(t["fks"]) for t in datos["tablas"])
    print(f"API: {len(datos['rutas'])} endpoints · {len(datos['tablas'])} tablas · {fks} claves foráneas · "
          f"{len(datos['modulos'])} módulos · {len(fallidos)} modelos sin importar → {salida}")


if __name__ == "__main__":
    main()
