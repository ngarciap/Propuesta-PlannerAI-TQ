---
id: PAN-02
nombre: Cargue del presupuesto
tipo: proceso
ruta: /ventas/presupuesto
roles: [Administrador]
modelo: MOD-01
codigo: [Ejemplo.API/modules/presupuesto, Ejemplo.WEB/src/modules/presupuesto]
estado: desa
ado: pendiente
---

# PAN-02 · Cargue del presupuesto

**Objetivo:** dejar cargado el presupuesto del año, o una revisión, completo y de una vez.
**Fuera de alcance:** editar cifras en pantalla; se corrigen en el archivo y se vuelve a cargar.
**Quién lo usa:** el Administrador, una vez al año y en cada una de las 3 revisiones.

## Cargue del archivo

**Qué ve:** el selector de versión (Presupuesto, Revisión 1, 2 y 3), la zona de archivo, el enlace «Descargar plantilla» y el historial de cargues.
**Qué puede hacer:**
1. Elegir la versión.
2. Subir el archivo.
3. Revisar el resumen: filas, marcas y total por mes.
4. Confirmar.
**Escribe:** el presupuesto de la versión y una fila en el historial de cargues con usuario y fecha.
**Si falla:**
- Archivo con columnas distintas a la plantilla → rechazo inmediato; nada cambia y no queda en el historial.
- Marca inexistente o cifra negativa → el resumen lista cada fila con su motivo y no deja confirmar.
**Captura:** `presupuesto-cargue`

- **RN-06** 🟩 Confirmar reemplaza toda la versión: todo o nada.
- **RN-07** 🟩 Una revisión reemplaza el presupuesto desde su mes de aprobación; los meses anteriores no cambian.

**Insumo:** Presupuesto 2027 cargado con enero 100 y febrero 200 para la marca A; archivo de la Revisión 1 aprobada en febrero, con febrero 250.
- **CA-02-01** Cargar la Revisión 1 y confirmar → enero sigue en 100, febrero queda en 250 y el historial dice «Completado».
- **CA-02-02** Archivo sin la columna «Marca» → «El archivo no tiene las columnas de la plantilla» y el historial no cambia.
- **CA-02-03** Archivo con la marca «Z» y una cifra −5 → el resumen lista 2 filas con su motivo y «Confirmar» queda deshabilitado.
- **CA-02-04** Un Usuario abre la ruta → «Acceso denegado» y la API responde 403.

## Historial de cargues

**Qué ve:** los últimos 20 cargues con versión, archivo, usuario, fecha, filas y estado.
**Captura:** `presupuesto-historial`

**Insumo:** 25 cargues sintéticos.
- **CA-02-05** Abrir el historial → 20 filas, la más reciente primero.

## Lo que no hace

- No valida que el presupuesto cuadre con el plan financiero.

## Historial

| Versión | Fecha | Cambio | Justificación | PR o ADO | Aprobó |
|---|---|---|---|---|---|
| 1.0 | 2026-11-25 | Versión inicial | — | — | Líder de Planeación Comercial |
