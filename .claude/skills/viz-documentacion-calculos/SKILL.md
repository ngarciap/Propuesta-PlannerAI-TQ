---
name: viz-documentacion-calculos
description: "Genera VERIFICACION_CALCULOS.md del módulo: la partición frontend/backend de cada IND con su argumento, las excepciones y el checklist técnico que el desarrollador cumple y verifica contra los CV. La definición de negocio de cada indicador vive en el MOD de especificaciones/; este documento solo la cita. Usar después de viz-revision-calculos y antes de implementar el backend."
---

# Verificación de cálculos

**Prerrequisito:** `viz-revision-calculos` terminado. Los `IND` del `MOD` tienen fórmula y `CV`, y existen los tipos TS definitivos y
`CONTRATO_BACKEND.md`.

`src/modules/[modulo]/VERIFICACION_CALCULOS.md` es para el desarrollador. Dice dónde se calcula cada `IND` y por qué, y qué debe
cumplir la implementación. No repite la definición, la fórmula de negocio ni los umbrales: están en el `MOD` (skill
`especificacion-funcional`) y aquí se citan por ID.

Un `PAN` de proceso sin `IND` lleva este documento solo si calcula algo al escribir (una conversión de moneda, un factor por unidad);
entonces cada cálculo ocupa el lugar de un `IND` y cita la `RN` que lo define. Si solo valida y guarda, no lo lleva.

## 1. Partición por indicador

Una fila por `IND`, y una más por cada campo de presentación (colores, formatos):

| IND | Campo | Categoría | Ubicación | Razón |
|-----|-------|-----------|-----------|-------|
| IND-01 | `real` | Agregación simple | Backend | Suma sobre los datos filtrados |
| IND-02 | `cumplPct` | Ratio no aditivo | Backend, por nivel | Se recalcula desde venta y presupuesto de cada nivel; nunca se promedia |
| IND-04 | `somPct` | Re-agregación jerárquica | Frontend | El usuario cambia de nivel sin consultar; recibe `numeradores[]` y `denominadores[]` |
| — | `colorSemaforo` | Presentación | Frontend | Aplica los umbrales del IND-02 |

Categorías:
- directo;
- agregación simple;
- ratio simple;
- acumulado temporal;
- ratio no aditivo;
- re-agregación jerárquica;
- presentación.

Los criterios son las secciones 2 a 4 de [reglas-calculo-bi](../reglas-calculo-bi/SKILL.md). Cada razón cita el criterio que aplica;
no se inventan criterios nuevos.

## 2. Excepciones

Toda desviación de esas reglas, con su justificación. Una excepción sin documentar termina siendo un defecto.

| IND | Regla | Decisión | Justificación |
|-----|-------|----------|---------------|
| IND-02 | Colores en el frontend | Umbrales enviados por el backend | Cambiarlos sin desplegar |

## 3. Checklist técnico por indicador

Cada ítem es verificable. El cierre de cada `IND` es su `CV`.

```markdown
### IND-02 Cumplimiento
- [ ] Backend: `safePct(venta, presupuesto)` en cada nivel de la jerarquía; con presupuesto 0 → 0, nunca null ni excepción
- [ ] Backend: sin presupuesto del mes → `null` para que el frontend muestre «Sin presupuesto» (RN-03)
- [ ] Frontend: color por los umbrales del IND-02; formato con 1 decimal
- [ ] CV-02-01 pasa en pytest sobre `armar_tablero` (en el MOCK pasaba en Vitest; esa prueba se borra con los cálculos del navegador)
```

Validación cruzada que aplica a todo el módulo:
- [ ] El total de un nivel coincide con la suma de sus hijos en los campos aditivos.
- [ ] El ratio de un nivel no es el promedio de los ratios de sus hijos.
- [ ] El acumulado del año coincide con la suma de sus meses.
- [ ] El crecimiento coincide con el cálculo manual contra su período de comparación.

## 4. Documento

```markdown
# Verificación de cálculos — [Módulo] (MOD-NN, PAN-NN)

## Partición
[Tabla de la sección 1]

## Excepciones
[Tabla de la sección 2]

## Checklist
[Sección 3]
```

Siguiente: `viz-backend-query`.
