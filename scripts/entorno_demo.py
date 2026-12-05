import argparse
import json
import os
import subprocess
import sys
from pathlib import Path

import datos_demo

RAIZ = Path(__file__).resolve().parents[1]
API = next((p for p in sorted(RAIZ.glob("*.API")) if p.is_dir()), RAIZ / "API")
SUFIJO_PRUEBAS = "_pruebas"
LOTE = 50_000


def importar_api():
    os.chdir(API)
    sys.path.insert(0, str(API))
    os.environ["BE_USE_MOCK"] = "BACK_DB"
    from core import database
    from core.config import settings

    return settings, database


def nombre_base(configurada: str) -> str:
    if not configurada:
        raise SystemExit("Configure en el .env.local del API la conexión a SQL Server (BE_DB_HOST, BE_DB_NAME y credenciales).")
    if configurada.endswith(SUFIJO_PRUEBAS):
        return configurada
    return configurada + SUFIJO_PRUEBAS


def crear_base() -> str:
    import pyodbc

    settings, database = importar_api()
    base = nombre_base(settings.BE_DB_NAME)
    with pyodbc.connect(database.cadena_conexion("master"), autocommit=True) as conexion:
        conexion.execute(f"IF DB_ID(?) IS NULL CREATE DATABASE [{base.replace(']', ']]')}]", base)
    return base


def escribir(conexion, tabla: str, datos) -> None:
    cursor = conexion.cursor()
    cursor.fast_executemany = True
    columnas = ", ".join(f"[{c}]" for c in datos.columns)
    sql = f"INSERT INTO {tabla} ({columnas}) VALUES ({', '.join('?' * len(datos.columns))})"
    filas = list(datos.astype(object).where(datos.notna(), None).itertuples(index=False, name=None))
    for inicio in range(0, len(filas), LOTE):
        cursor.executemany(sql, filas[inicio:inicio + LOTE])


def sembrar(resembrar: bool) -> None:
    _, database = importar_api()
    from core.migraciones import migrar

    migrar()
    tablas = getattr(datos_demo, "TABLAS", [])
    conexion = database.engine.raw_connection()
    try:
        sembrada = not tablas or conexion.cursor().execute(f"SELECT TOP 1 1 FROM {tablas[-1]}").fetchone() is not None
        if sembrada and not resembrar:
            if hasattr(datos_demo, "reiniciar"):
                datos_demo.reiniciar(conexion)
                conexion.commit()
            return
        for tabla in reversed(tablas):
            conexion.cursor().execute(f"DELETE FROM {tabla}")
        for tabla, datos in datos_demo.filas(datos_demo.SEMILLA):
            escribir(conexion, tabla, datos)
            conexion.commit()
    finally:
        conexion.close()


def base_de_pruebas(resembrar: bool = False, migrar_solo: bool = False) -> str:
    base = crear_base()
    pasos = ["--paso", "migrar" if migrar_solo else "sembrar"] + (["--resembrar"] if resembrar else [])
    entorno = {**os.environ, "BE_USE_MOCK": "BACK_DB", "BE_DB_NAME": base}
    resultado = subprocess.run([sys.executable, str(Path(__file__).resolve()), *pasos], env=entorno, cwd=RAIZ)
    if resultado.returncode != 0:
        raise SystemExit(f"No se pudo preparar la base de pruebas {base}.")
    return base


SIN_LIMITE_GENERAL = {"BE_LIMITE_GENERAL": "1000000/minute"}


def entorno(trabajo: Path, resembrar: bool) -> dict[str, str]:
    if datos_demo.MODELO == "sql":
        return {**SIN_LIMITE_GENERAL, "BE_USE_MOCK": "BACK_DB", "BE_DB_NAME": base_de_pruebas(resembrar)}
    parquet = trabajo.resolve() / "parquet"
    datos_demo.main(["--destino", str(parquet / "data" / "base_plana.parquet")])
    mock = {**SIN_LIMITE_GENERAL, "BE_USE_MOCK": "BACK_MOCK", "BE_PARQUET_DIR": str(parquet)}
    if hasattr(datos_demo, "reiniciar") and importar_api()[0].BE_DB_NAME:
        mock["BE_DB_NAME"] = base_de_pruebas()
    return mock


def main(argumentos: list[str] | None = None) -> int:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    parser = argparse.ArgumentParser(
        description="Prepara los datos sintéticos con que corren el E2E, las capturas y los videos, e imprime en la última línea "
                    "el entorno del API en JSON. Con --base solo crea y migra la base de pruebas (pytest -m integracion)."
    )
    parser.add_argument("trabajo", nargs="?", type=Path, help="Carpeta de trabajo (para el Parquet del MOCK)")
    parser.add_argument("--base", action="store_true", help="Crea y migra la base de pruebas e imprime su nombre")
    parser.add_argument("--resembrar", action="store_true", help="Reemplaza los datos aunque la base ya esté sembrada")
    parser.add_argument("--paso", choices=["migrar", "sembrar"], help=argparse.SUPPRESS)
    opciones = parser.parse_args(argumentos)

    if opciones.paso:
        if opciones.paso == "migrar":
            importar_api()
            from core.migraciones import migrar

            migrar()
        else:
            sembrar(opciones.resembrar)
        return 0
    if opciones.base:
        print(base_de_pruebas(migrar_solo=True))
        return 0
    if not opciones.trabajo:
        parser.error("indique la carpeta de trabajo o --base")
    print(json.dumps(entorno(opciones.trabajo, opciones.resembrar)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
