#!/usr/bin/env bash
# Ambiente local: SQL Server en Colima, API FastAPI (8001) y frontend Vite (4200).
#   ./levantar-ambiente.sh iniciar   levanta la base, el API y el frontend
#   ./levantar-ambiente.sh detener   apaga el frontend, el API y la base (y Colima si no queda otro contenedor)
#   ./levantar-ambiente.sh detener sbd   apaga el frontend y el API; la base sigue arriba
#   ./levantar-ambiente.sh estado    muestra qué está arriba
set -euo pipefail

RAIZ="$(cd "$(dirname "$0")" && pwd)"
API="$(find "$RAIZ" -maxdepth 1 -type d -name '*.API' | head -n 1)"
WEB="$(find "$RAIZ" -maxdepth 1 -type d -name '*.WEB' | head -n 1)"
ESTADO="$RAIZ/temp/ambiente"
ENV_LOCAL="$API/.env.local"
PUERTO_API=8001
PUERTO_WEB=4200
COMPOSE=(docker compose --project-directory "$RAIZ" --env-file "$ENV_LOCAL")

paso() { printf '\n\033[1m%s\033[0m\n' "$1"; }
falla() { printf '\033[31m%s\033[0m\n' "$1" >&2; exit 1; }

valor_env() {
    grep -E "^$1=" "$ENV_LOCAL" | tail -n 1 | cut -d= -f2-
}

proceso_vivo() {
    [ -f "$ESTADO/$1.pid" ] && kill -0 "$(cat "$ESTADO/$1.pid")" 2>/dev/null
}

puerto_ocupado() {
    lsof -ti "tcp:$1" -sTCP:LISTEN >/dev/null 2>&1
}

detener_proceso() {
    local nombre="$1" pid
    if proceso_vivo "$nombre"; then
        pid="$(cat "$ESTADO/$nombre.pid")"
        pkill -TERM -P "$pid" 2>/dev/null || true
        kill -TERM "$pid" 2>/dev/null || true
        for _ in 1 2 3 4 5 6 7 8 9 10; do kill -0 "$pid" 2>/dev/null || break; sleep 0.5; done
        kill -0 "$pid" 2>/dev/null && kill -KILL "$pid" 2>/dev/null || true
        echo "  $nombre detenido"
    else
        echo "  $nombre no estaba corriendo"
    fi
    rm -f "$ESTADO/$nombre.pid"
}

esperar_url() {
    local url="$1" nombre="$2"
    for _ in $(seq 1 60); do
        curl -fsS "$url" >/dev/null 2>&1 && return 0
        sleep 1
    done
    falla "$nombre no respondió en 60 s; revise $ESTADO/$nombre.log"
}

verificar_requisitos() {
    [ -n "$API" ] && [ -n "$WEB" ] || falla "No encuentro las carpetas *.API y *.WEB en $RAIZ"
    for comando in colima docker curl lsof node npm; do
        command -v "$comando" >/dev/null || falla "Falta el comando «$comando»."
    done
    [ -f "$ENV_LOCAL" ] || falla "Falta $ENV_LOCAL (ver README, «Inicio Rápido»)."
    local clave
    clave="$(valor_env BE_DB_PASS)"
    if [ -z "$clave" ] || [ "$clave" = "MY_SECRET_HERE" ]; then
        falla "Defina BE_DB_PASS en $ENV_LOCAL antes de levantar la base."
    fi
}

iniciar_base() {
    paso "Base de datos (SQL Server en Colima)"
    if ! colima status >/dev/null 2>&1; then
        colima start --vm-type vz --vz-rosetta --memory 4
    else
        echo "  Colima ya está corriendo"
    fi
    "${COMPOSE[@]}" up -d --wait
    local base
    base="$(valor_env BE_DB_NAME)"
    [[ "$base" =~ ^[A-Za-z0-9_]+$ ]] || falla "BE_DB_NAME debe tener solo letras, números y _."
    "${COMPOSE[@]}" exec -T sqlserver bash -c \
        "/opt/mssql-tools18/bin/sqlcmd -C -S localhost -U sa -P \"\$MSSQL_SA_PASSWORD\" -b -Q \"IF DB_ID(N'$base') IS NULL CREATE DATABASE [$base]\"" >/dev/null
    echo "  SQL Server en 127.0.0.1:1433, base $base"
}

iniciar_api() {
    paso "API (FastAPI)"
    if proceso_vivo api; then echo "  Ya está corriendo (PID $(cat "$ESTADO/api.pid"))"; return; fi
    puerto_ocupado "$PUERTO_API" && falla "El puerto $PUERTO_API está ocupado por otro proceso."
    if [ ! -x "$API/.venv/bin/python" ]; then
        echo "  Creando el entorno virtual e instalando dependencias…"
        python3.12 -m venv "$API/.venv"
        "$API/.venv/bin/pip" install -q -r "$API/requirements-dev.txt"
    fi
    if [ "$(valor_env BE_USE_MOCK)" != "BACK_DB" ] && [ ! -f "$API/data/parquet/data/base_plana.parquet" ]; then
        echo "  Generando los datos sintéticos de demostración…"
        "$API/.venv/bin/python" "$RAIZ/scripts/datos_demo.py" >/dev/null
    fi
    (cd "$API" && nohup .venv/bin/uvicorn main:app --port "$PUERTO_API" --reload >"$ESTADO/api.log" 2>&1 & echo $! >"$ESTADO/api.pid")
    esperar_url "http://127.0.0.1:$PUERTO_API/health" api
    echo "  http://localhost:$PUERTO_API (log: temp/ambiente/api.log)"
}

iniciar_web() {
    paso "Frontend (Vite)"
    if proceso_vivo web; then echo "  Ya está corriendo (PID $(cat "$ESTADO/web.pid"))"; return; fi
    puerto_ocupado "$PUERTO_WEB" && falla "El puerto $PUERTO_WEB está ocupado por otro proceso."
    if [ ! -d "$WEB/node_modules" ]; then
        echo "  Instalando dependencias (npm ci)…"
        (cd "$WEB" && npm ci --ignore-scripts >/dev/null)
    fi
    (cd "$WEB" && nohup node_modules/.bin/vite --port "$PUERTO_WEB" --strictPort >"$ESTADO/web.log" 2>&1 & echo $! >"$ESTADO/web.pid")
    esperar_url "http://localhost:$PUERTO_WEB" web
    echo "  http://localhost:$PUERTO_WEB (log: temp/ambiente/web.log)"
}

iniciar() {
    verificar_requisitos
    mkdir -p "$ESTADO"
    iniciar_base
    iniciar_api
    iniciar_web
    paso "Ambiente arriba: http://localhost:$PUERTO_WEB/planeacion"
}

detener_app() {
    mkdir -p "$ESTADO"
    paso "Deteniendo la aplicación"
    detener_proceso web
    detener_proceso api
}

detener() {
    detener_app
    paso "Deteniendo la base de datos"
    if colima status >/dev/null 2>&1; then
        "${COMPOSE[@]}" stop
        if [ -z "$(docker ps -q)" ]; then
            colima stop
        else
            echo "  Colima sigue arriba: hay otros contenedores corriendo"
        fi
    else
        echo "  Colima no estaba corriendo"
    fi
    paso "Ambiente detenido (los datos de la base se conservan en el volumen)"
}

estado() {
    paso "Estado del ambiente"
    if colima status >/dev/null 2>&1; then
        echo "  Colima: arriba"
        "${COMPOSE[@]}" ps --format 'SQL Server: {{.State}} ({{.Status}})' 2>/dev/null | sed 's/^/  /' || echo "  SQL Server: abajo"
    else
        echo "  Colima: abajo"
    fi
    for nombre in api web; do
        if proceso_vivo "$nombre"; then echo "  $nombre: arriba (PID $(cat "$ESTADO/$nombre.pid"))"; else echo "  $nombre: abajo"; fi
    done
}

case "${1:-}" in
    iniciar) iniciar ;;
    detener)
        case "${2:-}" in
            "") detener ;;
            sbd) detener_app; paso "Aplicación detenida; la base de datos sigue arriba" ;;
            *) echo "Uso: $0 detener [sbd]" >&2; exit 2 ;;
        esac ;;
    estado) estado ;;
    *) echo "Uso: $0 {iniciar|detener [sbd]|estado}" >&2; exit 2 ;;
esac
