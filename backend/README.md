# Backend — API de Gestión de Laboratorios de Cómputo

Servidor REST construido con **Node.js 20**, **Express 5** y **PostgreSQL** encargado de la autenticación, reglas de integridad de inventario, procesamiento de archivos Excel/PDF y entrega del frontend compilado en producción (`./public`).

## Stack y Dependencias

- **Framework:** Express 5 (`express`, `cors`, `express-rate-limit`)
- **Base de datos:** PostgreSQL (`pg`)
- **Seguridad:** `jsonwebtoken`, `bcryptjs`
- **Archivos y Reportes:** `multer`, `xlsx`, `exceljs`, `pdfkit`

## Variables de Entorno

Para ejecutar el backend de forma local sin Docker, crea un archivo `.env` dentro de la carpeta `backend/` con las siguientes variables:

| Variable      | Descripción                                                   | Ejemplo                |
| :------------ | :------------------------------------------------------------ | :--------------------- |
| `PORT`        | Puerto en el que escucha el servidor Express                  | `4000`                 |
| `DB_HOST`     | Host de la base de datos PostgreSQL (`db` en Docker)          | `localhost`            |
| `DB_PORT`     | Puerto de PostgreSQL (`5432` interno / `5433` en host Docker) | `5432`                 |
| `DB_USER`     | Usuario de PostgreSQL                                         | `admin_lab`            |
| `DB_PASSWORD` | Contraseña de PostgreSQL                                      | `tu_password`          |
| `DB_NAME`     | Nombre de la base de datos                                    | `labmanager_db`        |
| `JWT_SECRET`  | Clave secreta para firmar tokens de sesión                    | `clave_secreta_segura` |

## Ejecución Local

```bash
npm install
npm start
```

## Esquema de Base de Datos y Reglas de Negocio

El sistema opera sobre PostgreSQL con las siguientes entidades y restricciones clave:

- **Catálogos:** `edificios`, `areas`, `carreras`, `marcas` y `modelos`.
- **Usuarios (`usuarios`):** Identificados por `numero_control` (formato `^[A-Za-z]?[0-9]{8}$`). Roles soportados: `admin`, `auxiliar` y `servicio` (este último requiere `carrera_id` obligatoriamente). \* **Equipos (`equipos`):** Clave primaria `id_scomp` con formato estricto `^SCOMP-[0-9]{4}$` y llaves únicas para `no_inventario`, `no_serie` y `no_sep`.
- **Periféricos (`perifericos`):** Relacionados a `equipos` mediante índice único condicionado (`idx_equipo_tipo_periferico`), garantizando que una computadora tenga como máximo un periférico de cada `tipo` asignado simultáneamente.
- **Mantenimiento (`mantenimiento` y `mantenimiento_seguimiento`):** Índice único que impide abrir más de un mantenimiento activo (`Pendiente` o `En proceso`) para un mismo equipo.
- **Movimientos y Eventos (`movimientos`, `solicitudes_eventos`, `evento_equipos`):** Trazabilidad de préstamos entre áreas internas o ubicaciones externas con validación de devolución.

## Módulos de la API

- `/api/auth` — Inicio de sesión, validación de JWT y cambio de contraseña.
- `/api/equipos` — CRUD de equipos, consulta de periféricos vinculados, descarga de plantilla e importación masiva `.xlsx`.
- `/api/perifericos` — CRUD de periféricos, actualización rápida de estado, incidencias e importación masiva `.xlsx`.
- `/api/mantenimiento` — Gestión de órdenes de mantenimiento, historial de seguimiento y programa semestral.
- `/api/movimientos` — Registro de traslados, préstamos y confirmación de retornos.
- `/api/eventos` — Solicitudes de equipo para eventos y asignación de inventario disponible.
- `/api/catalogos` y `/api/usuarios` — Administración de catálogos base y cuentas de usuario.
