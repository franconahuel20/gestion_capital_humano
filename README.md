# gestion_capital_humano

Base de datos PostgreSQL (gestion_puestos_rnpn) para Gestión del Capital Humano: análisis, descripción y especificación de puestos según el Manual de Organización de la Dirección de Informática del RNPN. Incluye script SQL (41 tablas, vistas y triggers), modelo entidad-relación e instructivo de defensa del Grupo 7.

Sobre ese modelo se construyó **GCH Talento**, un sistema web de gestión del capital humano y del talento que pondera candidatos con un motor ATS (Applicant Tracking System) explicable.

## Funcionalidades

| Módulo | Qué hace |
| --- | --- |
| Portal de empleo (público) | Lista las vacantes abiertas con el perfil del puesto. Los candidatos se postulan completando un formulario (formación, experiencia, competencias y cuestionario) o subiendo solo su CV (PDF, DOCX o TXT). |
| Tablero | Indicadores de personal y del proceso de selección, embudo, distribución de puntajes y actividad reciente. |
| Vacantes y ranking ATS | Alta y edición de vacantes con cuestionarios de filtro (preguntas excluyentes), ranking ponderado con detalle por criterio y motivo de descarte, filtros ATS, cambio de estado con trazabilidad y exportación a CSV. |
| Candidatos | Base de talento con búsqueda en el texto de los CV, perfil completo, evaluación de competencias, documentos, postulación a vacantes y eliminación (derecho de supresión). |
| Búsqueda de talento | Pondera a **toda** la base de candidatos contra cualquier puesto del manual y muestra los mejores para cada uno. |
| Repositorio de CV | Carga múltiple estilo Drive (arrastrar y soltar, avance por archivo), extracción automática del perfil y búsqueda de texto completo en español con resaltado. |
| Puestos y perfil ATS | Los 20 perfiles del manual y su configuración ATS: competencias requeridas e indispensables, requisitos, palabras clave con sinónimos y pesos de cada criterio. |
| Empleados | Personal, puesto que ocupa, evaluaciones, capacitaciones y brechas de competencias (Plan de Nivelación). |
| Explorador de datos | Lectura y edición genérica de las 60 tablas y 10 vistas según permisos de lectura/escritura por tabla. |
| Usuarios y permisos | Usuarios con correo y contraseña, roles, permisos por módulo, por botón y por tabla, excepciones por usuario (conceder o denegar), sesiones y desbloqueo. |
| Auditoría | Registro de ingresos, cambios de permisos, descargas, exportaciones y modificaciones. |

## Stack

- **PostgreSQL 17/18**: el modelo, el motor de ponderación (funciones y vistas), los triggers y los permisos efectivos viven en SQL; se pueden ver y consultar desde pgAdmin.
- **Next.js 16** (App Router, Server Components y Server Actions) con **TypeScript**.
- **Prisma 7** como ORM (adaptador `pg`), **Tailwind CSS 4** para los estilos.
- **Docker** y **Docker Compose** (PostgreSQL 18, aplicación y pgAdmin 4).

## Puesta en marcha

### Puertos

| Servicio | Puerto en esta PC | Dónde se cambia | Notas |
| --- | --- | --- | --- |
| Aplicación | `3000` | `APP_PORT` (Docker) o `npm run dev -- -p <puerto>` | http://localhost:3000 |
| PostgreSQL en Docker | `5440` (5432 dentro del contenedor) | `DB_PORT` | Solo escucha en `127.0.0.1`. No usa el 5432 para no chocar con un PostgreSQL instalado en la PC. |
| pgAdmin 4 en Docker | `5050` | `PGADMIN_PORT` | Solo escucha en `127.0.0.1`. |
| PostgreSQL instalado en la PC | `5432` (el puerto por defecto del instalador) | `DATABASE_URL` | Para la opción B con un servidor propio. |

Si alguno de esos puertos ya está ocupado por otro programa o contenedor, cambiá la variable en `.env` y volvé a ejecutar `docker compose up -d`. `DB_PORT` y `PGADMIN_PORT` nunca deben ser 5432 si en la PC hay un PostgreSQL instalado.

### Opción A: todo con Docker

```bash
cp .env.example .env        # completar las claves (ver "Variables de entorno")
docker compose up -d --build
```

| Servicio | URL |
| --- | --- |
| Aplicación | http://localhost:3000 |
| pgAdmin 4 | http://localhost:5050 (servidor "GCH Talento (Docker)" ya registrado; contraseña = `POSTGRES_PASSWORD`) |
| PostgreSQL | `localhost:5440` (solo desde esta PC) |

Al arrancar, el contenedor de la aplicación ejecuta `scripts/setup/db-setup.mjs`: si la base está vacía crea las tablas y los datos de demostración, crea el superusuario definido en `.env` y convierte los CV de demostración a PDF.

### Opción B: con Next.js (sin contenerizar la aplicación)

Requiere Node.js 22.9 o superior y una base PostgreSQL 17/18, que puede ser la de Docker o un servidor instalado en la PC. Según cuál uses, `DATABASE_URL` en `.env` queda así:

| Base | `DATABASE_URL` |
| --- | --- |
| PostgreSQL en Docker (`docker compose up -d db`) | `postgresql://gch:<POSTGRES_PASSWORD>@localhost:5440/gestion_capital_humano` |
| PostgreSQL instalado en la PC | `postgresql://postgres:<contraseña de postgres>@localhost:5432/gestion_capital_humano` |

Con un servidor instalado, la base tiene que existir antes de prepararla (`db:setup` crea el esquema, no la base):

```bash
psql -h localhost -p 5432 -U postgres -c "CREATE DATABASE gestion_capital_humano ENCODING 'UTF8' TEMPLATE template0;"
```

Después:

```bash
cp .env.example .env        # y ajustar DATABASE_URL según la tabla anterior
npm install
docker compose up -d db     # solo si usás la base de Docker
npm run db:setup            # crea esquema, datos y superusuario
npm run dev                 # http://localhost:3000
```

Si cambiás `DATABASE_URL` con `npm run dev` en marcha, reiniciá el servidor: la conexión a la base se crea una sola vez al arrancar.

Para producción local: `npm run build` y `npm start`.

### Ver las tablas en pgAdmin

- **pgAdmin de Docker** (http://localhost:5050): el servidor "GCH Talento (Docker)" ya está registrado y apunta a la base del contenedor.
- **pgAdmin instalado en la PC**: registrá un servidor con host `localhost` y puerto `5440` (base de Docker, usuario `gch`) o `5432` (servidor instalado, usuario `postgres`).

En ambos casos las tablas están en `gestion_capital_humano` → Schemas → `gestion_puestos_rnpn` → Tables.

### Scripts

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` / `npm start` | Compilación y ejecución de producción |
| `npm run db:setup` | Prepara la base si no existe y asegura el superusuario |
| `npm run db:reset` | **Borra** el esquema y lo vuelve a crear con los datos de demostración |
| `npm run db:pull` | Regenera `prisma/schema.prisma` a partir de la base |
| `npm run lint` / `npm run typecheck` | ESLint y verificación de tipos |

## Variables de entorno

| Variable | Uso |
| --- | --- |
| `DATABASE_URL` | Conexión a PostgreSQL en el modo Next.js: puerto 5440 para la base de Docker o 5432 para un servidor instalado. Dentro de Docker la aplicación no la usa: se arma con `POSTGRES_*`. |
| `AUTH_SECRET` | Clave de al menos 32 caracteres para firmar las sesiones. |
| `SUPERADMIN_EMAIL`, `SUPERADMIN_PASSWORD`, `SUPERADMIN_NOMBRE` | Superusuario que se crea al preparar la base. Si la contraseña contiene `$`, escribila entre comillas simples. |
| `APP_TIMEZONE` | Zona horaria con la que se muestran fechas y horas. |
| `COOKIE_SECURE` | `true` solo si la aplicación se publica con HTTPS. |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Credenciales del contenedor de PostgreSQL. |
| `PGADMIN_DEFAULT_EMAIL`, `PGADMIN_DEFAULT_PASSWORD` | Acceso a pgAdmin. |
| `APP_PORT`, `DB_PORT`, `PGADMIN_PORT` | Puertos que publica Docker Compose (3000, 5440 y 5050 por defecto). |

El archivo `.env` nunca se versiona (`.gitignore`) ni se copia a la imagen (`.dockerignore`).

## Usuarios

- **Superusuario**: el correo y la contraseña de `SUPERADMIN_EMAIL` / `SUPERADMIN_PASSWORD`. Tiene todos los permisos y es quien da de alta a los demás usuarios y les asigna roles y permisos.
- **Usuarios de demostración** (contraseña `Demo2026!`): `rrhh.admin@gch.demo` (Administrador de RRHH), `reclutador@gch.demo` (Reclutador), `analista@gch.demo` (Analista de puestos), `consulta@gch.demo` (Consulta, con un permiso concedido y otro denegado) e `inactivo@gch.demo` (desactivado).

## Base de datos

Los scripts de `database/` se ejecutan en orden y también pueden correrse a mano en pgAdmin:

| Script | Contenido |
| --- | --- |
| `01_modelo_base.sql` | Modelo original de análisis y descripción de puestos (41 tablas, 8 triggers, 2 vistas). |
| `02_talento_ats.sql` | Perfil del candidato, repositorio de CV, configuración ATS, cuestionarios, ponderación, historial; funciones y vistas del motor. |
| `03_seguridad.sql` | Usuarios, roles, módulos, catálogo de permisos (módulos, botones y tablas), sesiones y auditoría. |
| `04_datos.sql` | Datos de demostración: las 60 tablas quedan pobladas. |

Resultado: **60 tablas, 10 vistas y 13 triggers** en el esquema `gestion_puestos_rnpn`.

### Cómo pondera el ATS

Para cada postulación se calculan cinco criterios de 0 a 100:

- **Educación**: nivel del candidato / nivel requerido.
- **Experiencia**: años del candidato / años mínimos.
- **Competencias**: nivel declarado / nivel requerido, promedio ponderado (las indispensables pesan el doble).
- **Palabras clave**: peso de los términos (o sinónimos) encontrados en el perfil y el CV / peso total.
- **Cuestionario**: peso de las respuestas correctas / peso total.

El puntaje total es el promedio ponderado por los pesos del puesto (por defecto 20/25/30/15/10). Los **filtros excluyentes** (nivel educativo obligatorio, años mínimos, competencia indispensable ausente, palabra clave excluyente o respuesta excluyente incorrecta) no restan puntos: marcan al candidato como "descartado por filtro" con el motivo y lo ubican después de los que cumplen todo. Las vistas `vw_ranking_postulacion` y `vw_puntaje_candidato_puesto` exponen ese cálculo en SQL.

## Seguridad

- Contraseñas con bcrypt; sesiones firmadas (HS256) en cookie `HttpOnly` y registradas en `sesion_usuario`, de modo que pueden revocarse.
- Bloqueo de 15 minutos tras 5 intentos fallidos, y protección del último superusuario activo (trigger).
- Permisos verificados en el servidor en cada página, Server Action y ruta de API; el menú y los botones se muestran según los permisos efectivos.
- Validación de archivos por contenido (no por extensión), límite de 5 MB, campo trampa y límite de envíos en el portal público.
- Consultas parametrizadas; el explorador toma nombres de tablas y columnas solo del catálogo de PostgreSQL.

## Documentación

- `docs/Manual_de_Usuario.pdf`: manual de usuario con capturas.
- `docs/Casos_de_Prueba.docx` y `docs/Casos_de_Prueba.pdf`: testing manual de cada funcionalidad según la plantilla de casos de prueba.

## Estructura

```
database/            scripts SQL (modelo, ATS, seguridad, datos)
docker/              entrypoint del contenedor y servidores de pgAdmin
docs/                manual de usuario y casos de prueba
prisma/              schema.prisma (introspección de la base)
scripts/setup/       preparación de la base (local y Docker)
src/app/             páginas, Server Actions y rutas de API
src/components/      componentes de interfaz
src/lib/             acceso a datos, autenticación, ATS, lectura de CV
```
