# Red Gerencial y Mandos Medios del GCBA

Aplicación React, Vite y TypeScript conectada al schema `red_conexion_gerencial`
del proyecto Supabase **BASE GCBA** (`pnhskmlejdaklwkvasxp`). Se publica en
https://rgmm.vercel.app.

Para ejecutar localmente, copiá `.env.example` a `.env.local`, completá la URL y
la clave **publicable** de ese proyecto y ejecutá `npm install` y `npm run dev`.
Nunca uses una clave secreta o `service_role` en una variable `VITE_*`.

El portal permite consultar integrantes y sus áreas, compartir experiencias
mediante newsletters y administrar solicitudes de ingreso. Los XLSX de origen
y los datos personales no se versionan. Las cantidades de integrantes y áreas
se consultan en la aplicación: no son valores fijos del desarrollo.

## Secciones

| Sección | Funciones | Acceso |
| --- | --- | --- |
| Directorio | Búsqueda, filtros, perfiles y copia de contactos. | Integrantes y administradores |
| Portal | Secciones, ejes temáticos, publicaciones, recursos adjuntos y reacciones. | Integrantes y administradores |
| Administración | Solicitudes, Directorio gerencial, Cruce con Dotación y revisión editorial. | Administradores |
| Métricas | Evolución de integrantes, ingresos, lecturas y búsquedas. | Administradores |
| Mi cuenta | Perfil, foto, solicitudes y contraseña. | Usuarios autenticados, según su habilitación |

El ingreso abre `/portal`. Las publicaciones propias se gestionan en
`/mis-publicaciones`. El formulario de ingreso está disponible en
`/solicitar-acceso`, antes de tener acceso al Directorio.

## Directorio

- Orden alfabético por **apellido A–Z o Z–A**; ante apellidos iguales, por nombre.
  También permite ordenar por actividad editorial reciente.
- La búsqueda incluye nombre, cargo, dependencia y también los **temas de consulta**
  (`advisory_topics`) y la descripción (`bio`). Cuando la coincidencia está en los temas,
  la tarjeta muestra el fragmento que coincide.
- La búsqueda, los filtros, el orden y la página se guardan en la URL (`buscar`,
  `ministerio`, `secretaria`, `direccion`, `estado`, `orden`, `pagina`): se pueden
  compartir y se conservan al volver atrás desde un perfil.
- Ministerio, secretaría y dirección se toman de **Dotación** por CUIT
  (`get_directory_units`, en `supabase/rcg_directory_units.sql`) y no de lo que cada persona
  escribió a mano: así los filtros no repiten opciones por tildes o errores. Lo cargado a mano
  no se modifica; el editor de integrantes lo sigue usando, y solo se muestra (unificado) para
  quienes no figuran en Dotación. Los datos son los de la última actualización de Dotación.
- **Dar de baja** (administradores) no borra al integrante: usa la acción auditada
  `admin_manage_member` (`deactivate`), suspende su acceso y se puede deshacer desde el
  aviso o reactivar desde Administración.
- “Breve descripción” muestra la respuesta completa a **“Los temas laborales por
  los que me pueden consultar son”** del formulario anterior (`advisory_topics`).
  Si falta, utiliza la descripción existente (`bio`).
- **Activo:** tiene al menos un ingreso registrado en este nuevo portal.
- **Inactivo:** no tiene ingresos registrados en este nuevo portal.

El estado de uso es independiente de la habilitación administrativa
(`people.is_active`): no bloquea cuentas ni da de baja integrantes.
El filtro no cuenta el historial importado del directorio anterior ni accesos a
otras aplicaciones que comparten Supabase Auth. Depende de visitas efectivamente
registradas; no se deduce a partir de la existencia de una cuenta.

## Ingreso, administración y publicaciones

El solicitante indica su correo y CUIT/CUIL, verifica el correo y revisa sus
datos. Si figura como gerente en el padrón guardado, el formulario autocompleta
datos editables. Los demás solicitantes pueden completarlos manualmente.
El motivo de ingreso es opcional y la habilitación requiere revisión administrativa.

Las cuentas iniciales provisionadas por la Red usan el CUIT para el primer
ingreso y requieren cambio de contraseña. Las contraseñas nuevas requieren al
menos ocho caracteres, una mayúscula, una minúscula y un número. Las cuentas
existentes de BASE GCBA conservan su clave.

Administración incluye **Solicitudes**, **Directorio gerencial** y **Cruce con
Dotación**. La revisión permite aprobar acceso si se confirma el cargo gerencial,
aprobar como excepción en los otros casos, o rechazar con observación.

El cruce utiliza un padrón acotado guardado en Supabase: gerentes, subgerentes y
los registros necesarios para contrastar integrantes. Permite revisar cambios de
cargo o área, otros puestos, personas no encontradas, excepciones y candidatos.
No copia toda la Dotación de empleados. La actualización explícita consulta
MySQL desde el servidor mediante TLS. Los contactos de candidatos están
reservados a administradores.

Los botones de correo ofrecen Gmail, Outlook y opciones de copia. Preparan un
mensaje para que el usuario lo envíe desde su correo; no envían invitaciones
automáticamente.

Los newsletters tienen editor de texto enriquecido, portadas, reacciones e
historial editorial. El editor guarda una copia local en el navegador mientras se
escribe, ofrece recuperarla al volver y avisa antes de cerrar la pestaña con cambios
sin guardar. La copia no incluye la portada ni los adjuntos nuevos. Administración permite solicitar cambios, aprobar,
corregir, ocultar, archivar y restaurar. Una edición pendiente conserva la versión
publicada hasta su aprobación. El filtro editorial abre en **Todos**.

## Portal

Cada publicación pertenece a una sección y puede llevar varias etiquetas de ejes temáticos.
Las etiquetas permiten filtrar publicaciones dentro de una sección, en todo el Portal y en la bandeja editorial.
Aplicar `supabase/rcg_portal_tag_filters.sql` después de `supabase/rcg_portal.sql` para actualizar esta última.

Los integrantes envían publicaciones a revisión desde **Compartí con la Red**.
Administración puede publicar en las seis secciones y sigue moderando desde el
panel editorial. Las publicaciones existentes aparecen en **Compartí con la Red**,
con sus temáticas históricas disponibles en el filtro.

Cada publicación admite hasta cinco adjuntos de 25 MB. El visor integrado abre
PDF e imágenes. Para Word y PowerPoint, se adjunta el original y una copia en PDF
para la vista previa. Los archivos se guardan en el bucket privado
`rcg-portal-attachments` y se abren con URLs firmadas de corta duración.
Cada versión editorial conserva sus propios adjuntos.

El listado del Portal se pagina de a 12 publicaciones (`pagina` en la URL).

Para habilitar adjuntos y publicar en las secciones institucionales, aplicar `supabase/rcg_portal.sql` después de `supabase/rcg_editorial.sql`. Durante el despliegue previo a la migración, las publicaciones de texto siguen disponibles en **Compartí con la Red**.

## Organigrama

El Organigrama se conserva como proyecto independiente en la carpeta hermana
`Organigrama GCBA`, con su propia aplicación, scripts y pruebas. La Red ya no
incluye esa sección ni la revisión de autoridades. Sus migraciones históricas
se conservan para compatibilidad con la base y las pruebas del Directorio.

## Arquitectura y configuración

El frontend usa React 19, TypeScript, Vite y React Router. `src/pages/` y
`src/components/` contienen las pantallas; `src/app/` gestiona sesión y estado;
`src/services/` concentra consultas. `api/` y `server/` implementan ingreso y
Dotación. Vite integra esas API en desarrollo y Vercel las ejecuta en producción.

Se requiere Node.js y npm; Vercel está configurado con Node.js 24.

```powershell
npm ci
Copy-Item .env.example .env.local
# Completar las variables antes de iniciar.
npm run dev
```

Variables mínimas del frontend: `VITE_SUPABASE_URL` y
`VITE_SUPABASE_PUBLISHABLE_KEY`. Las variables privadas de servidor se describen
en `.env.example`; pueden guardarse localmente en `.env.dotacion.local`, ignorado
por Git. En producción se configuran en Vercel. La actualización de Dotación
requiere las variables `DOTACION_DB_*` y no debe desactivar la verificación TLS.

`supabase/red_conexion_gerencial.sql` contiene la base inicial y
`supabase/rcg_crud.sql` agrega las tablas, funciones, permisos y políticas del
CRUD. `supabase/rcg_grant_admin.sql` habilita la cuenta administradora una vez
creada y confirmada en Supabase Auth. La clave publicable puede estar en el
frontend; las contraseñas y claves secretas no deben guardarse en este repo.

La Data API expone este schema para usuarios autenticados. RLS bloquea a los
anónimos, limita la escritura del directorio a administradores y vincula cada
newsletter a la identidad del autor. Las portadas se almacenan en el bucket
privado `rcg-newsletters`.

La sección Métricas (solo administradores) muestra la evolución de integrantes por cargo, los
ingresos a la Red, las vistas por sección del Portal, las publicaciones más leídas y quiénes nunca
ingresaron. `supabase/rcg_metrics.sql` registra la actividad agregada por
persona y día en `rcg_private`; `scripts/import_metrics_history.py` aplica la
migración y carga la historia de la Red anterior desde el XLSX local (ensayo
con reversión por defecto, `--apply` para confirmar).
Los ingresos al directorio anterior (`source = 'xlsx'`) y a este se muestran por separado.
`scripts/import_people.py` agrega al Directorio solo a quienes faltan según ese mismo XLSX,
comparando por correo y CUIT, sin modificar los perfiles existentes ni crear cuentas.

`supabase/rcg_notifications_realtime.sql` (opcional, después de
`rcg_administration_intake.sql`) envía los avisos nuevos en tiempo real por un canal
privado de Supabase Realtime por usuario. Sin esta migración, los avisos se consultan
cada 60 segundos y al volver a la pestaña.

`supabase/rcg_directory_portal_activity.sql` requiere `rcg_metrics.sql`.
Conserva el primer ingreso propio del nuevo portal en
`rcg_private.portal_entries` y expone solo el indicador de uso mediante
`directory_portal_activity()`, para usuarios habilitados. El historial anterior
permanece disponible para métricas, separado del estado del Directorio.

Las ampliaciones de administración, cuentas, ingreso, padrón gerencial,
editorial, fotos, reacciones y métricas están en archivos `supabase/rcg_*.sql`.
Revisar los requisitos de cada archivo antes de aplicarlo; no ejecutar toda la
carpeta indiscriminadamente. Los archivos `*_check.sql` son comprobaciones,
no migraciones de instalación.

## Verificación y despliegue

```powershell
npm run lint
npm run typecheck
npm test
npm run build
```

Prettier está configurado (`.prettierrc.json`); `npm run format` formatea `src/`. Por ahora
solo están formateados los archivos modificados recientemente.

Los estilos nuevos usan los tokens de color y de movimiento definidos en `:root`
(`src/index.css`). Las reglas de animación están en la skill del proyecto
`.claude/skills/animaciones-red/SKILL.md`.

`tests/` incluye pruebas del frontend, servicios y SQL con PGlite. También hay
comprobaciones transaccionales en `supabase/rcg_*_check.sql`.

Vercel compila con `npm run build`, publica `dist` y conserva las rutas `/api/`
para las funciones del servidor. Los cambios enviados a `main` activan el
despliegue conectado a GitHub. Las migraciones SQL se aplican por separado:
un push no actualiza automáticamente la base de datos.
