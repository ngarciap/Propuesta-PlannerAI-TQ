# Propuesta · Digitar con el teclado como en Excel en SO Móvil y Gráfica

- **Estado:** aprobada por el usuario e implementada el 2026-12-28.
- **Tipo:** cambio de comportamiento observable.

## Qué cambia

Hoy Enter confirma la cifra y cierra la celda; para seguir hay que hacer clic en la siguiente. Pasa a ser:

- **Clic en una celda:** la abre con todo su texto seleccionado; lo que se escribe o se pega lo reemplaza.
- **Enter:** confirma y abre el mes siguiente (hacia abajo en SO Móvil, hacia la derecha en la Gráfica). Salta trimestres y totales. En diciembre
  confirma y se detiene. **Shift+Enter** va al mes anterior.
- **Flechas:** confirman y abren la celda editable vecina. Izquierda y derecha solo si el texto sigue todo seleccionado; si no, mueven el cursor.
- **Ctrl+C y Ctrl+V (Cmd en Mac):** copian y pegan la cifra de una celda en otra. Lo pegado se confirma con Enter o una flecha.
- **Escape** cancela, como hoy. Una cifra inválida queda en rojo y no avanza.

## Defectos que hay que corregir en el mismo cambio

- **Cifras perdidas al digitar rápido.** `editar` (`useInformeEditable.tsx`) parte del plan anterior mientras el servidor responde. Si llega una segunda cifra
  antes de esa respuesta, la primera se descarta sin aviso. Las ediciones pasan a aplicarse en fila, cada una sobre el resultado de la anterior.
  «Guardar» espera la fila; «Deshacer» o cambiar un filtro descarta lo que falte de ella.
- **Cifras fijadas sin querer.** `Celda` compara el texto con el valor actual, no con el que tenía al abrirse. Si se recalcula mientras está abierta, salir sin
  tocarla fijaría el valor viejo. Pasa a comparar con el texto inicial.

## Archivos

- `Cuadricula.tsx` (`Celda`): selección del texto, teclas y texto inicial. La navegación solo se activa si la tabla la pide.
- `TablaSoMovil.tsx` y `TablaGrafica.tsx`: la activan.
- `useInformeEditable.tsx` y `usePlanes.ts`: ediciones en fila, que «Guardar» espera y «Deshacer» descarta.
- Sin dependencias nuevas ni cambios en el servidor.

## Delta de `docs/que-hace/`

- Modifica `so-movil.md` y `grafica.md`.
- Especificación: regla RN-132 y criterios nuevos en PAN-09 (desde CA-09-29) y PAN-11 (desde CA-11-17).

## Alternativas

- **Extender la celda actual (elegida):** copiar y pegar lo resuelve el navegador, porque la celda abierta es un campo de texto con todo seleccionado.
- **Librería de cuadrícula:** trae rangos y relleno, pero obliga a rehacer el formato del libro y RN-49 exige aprobación de TI.

## Pruebas

- Unitarias: Enter, Shift+Enter, flechas, diciembre, cifra inválida, salir sin cambiar tras un recálculo y dos cifras seguidas con el servidor lento.
- E2E en las dos pantallas: digitar tres meses seguidos solo con Enter, copiar y pegar entre celdas, guardar y recargar.
- Las pruebas existentes no se modifican.

## Límites

Se copia la cifra como se ve, con su redondeo. El mercado está en miles en la Gráfica y en unidades en SO Móvil: copiarlo de una pantalla a la otra
no convierte la unidad.

## Fuera de alcance

Planeación Tabla, seleccionar o pegar rangos de varias celdas (también desde Excel), arrastrar para rellenar y Ctrl+Z.
