# Qué cambió

Esta rama es la versión 1.1.0 de la plantilla, no un producto: no hay pantallas ni indicadores de negocio en `especificaciones/`, por eso
el informe no trae la sección de trazabilidad. Las pruebas cubren lo que cada proyecto hereda:

- **Seguridad del API**: validación del token del IdentityServer (emisor, vencimiento, aplicación por `aud` o `client_id`, llaves que
  rotan sin descargarlas en cada token con una llave inventada), roles leídos del token o de userinfo, el usuario del token como autor
  de los cambios en la base, rechazos 401 y 403 registrados en el log sin detalles al cliente, límite general por IP en todo endpoint
  (sin que falsear el encabezado de la IP lo evada), cabeceras de seguridad y carga de archivos con tope de tamaño.
- **Base de datos**: conexión cifrada y con el certificado validado por defecto; contra SQL Server, el registro de la fecha de cargue
  sobre la base de pruebas, migrada y con datos sintéticos (prueba de integración).
- **Frontend**: inicio de sesión, roles, menú y diseño, diagnóstico de conexión, carga de la base plana, Centro de Ayuda y componentes
  comunes.
- **E2E**: en el navegador, el diagnóstico de conexión y el Centro de Ayuda, sobre datos sintéticos.

# Resultado

Todas las pruebas pasan y la cobertura supera la meta del 80 % en el backend y en el frontend. Tres archivos quedan bajo la meta; no
bloquean la liberación:

- `common/base_model.py` y `core/database.py`: lo que falta se ejercita contra SQL Server, que la integración cubre solo en parte.
- `Sidebar.tsx`: variantes visuales del menú (colapsado, grupos) sin prueba propia.

# Lo que estas pruebas no cubren

- **El IdentityServer real.** Las pruebas firman sus propios tokens. El inicio de sesión real se probó a mano, en local y en DESA
  después del despliegue a `desarrollo`: el diagnóstico autenticado sale operativo con el correo del usuario.
- **La infraestructura de Azure.** Variables del Variable Group, permisos de la cuenta de la base y Python 3.12 del App Service se
  verificaron en el despliegue a DESA, no aquí.
- **La seguridad del código** la revisa la auditoría `tq-ciber-audit-projectia`, que va aparte y antes del PR a `pruebas`.

La marca «con cambios sin commit» del encabezado se debe a archivos de trabajo sin versionar fuera del código; el código probado es el
del commit base.
