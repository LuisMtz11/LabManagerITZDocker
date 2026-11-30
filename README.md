# LabManager — Sistema de Gestión de Inventario y Laboratorios de Cómputo

Aplicación web full-stack diseñada para centralizar el control de inventario de equipos de cómputo, periféricos, mantenimientos preventivos/correctivos, préstamos, movimientos entre áreas y solicitudes de eventos en laboratorios de cómputo.

## Stack Tecnológico

- **Frontend (Raíz):** React 19, Vite 7, Tailwind CSS 4, React Router 7, Axios, Recharts, Lucide React, SweetAlert2, ExcelJS, PDFKit.
- **Backend (`./backend`):** Node.js, Express 5, PostgreSQL (`pg`), JWT, bcryptjs, Multer, SheetJS (`xlsx`), ExcelJS, PDFKit.
- **Infraestructura:** Docker (build multi-etapa) y Docker Compose con PostgreSQL 16.

## Estructura del Proyecto

```text
├── src/                    # Código fuente del frontend (vistas, componentes, servicios)
├── backend/                # API REST, conexión a PostgreSQL y archivos estáticos compilados
│   ├── server.js           # Punto de entrada del servidor Express
│   └── README.md           # Documentación específica del backend y base de datos
├── Dockerfile              # Construcción multi-etapa (compila React en backend/public)
├── docker-compose.yml      # Orquestación de contenedores (app + PostgreSQL 16)
├── package.json            # Dependencias y scripts del frontend
└── README.md               # Documentación general del proyecto
```

> Para detalles sobre endpoints, roles, reglas de negocio y variables de entorno del servidor, consulta [backend/README.md](./backend/README.md).

## Despliegue con Docker (Recomendado)

El proyecto incluye un `Dockerfile` multi-etapa que compila automáticamente el frontend con Vite y lo sirve desde Express (`./public`), junto con una base de datos PostgreSQL 16 persistente.

1. Revisa y ajusta las credenciales y el `JWT_SECRET` en `docker-compose.yml`.
2. Levanta los servicios en segundo plano desde la raíz del proyecto:
   ```bash
   docker-compose up -d --build
   ```
3. Accede al sistema desde tu navegador en `http://localhost` (puerto `80` mapeado al puerto `4000` del contenedor).
   - La base de datos PostgreSQL queda expuesta localmente en el puerto `5433` para administración externa si se requiere.

## Instalación y Ejecución Local (Desarrollo)

### Requisitos Previos

- **Node.js** (v20 o superior)
- **PostgreSQL** (v14 o superior)

### 1. Configurar e iniciar el Backend

```bash
cd backend
npm install
```

Crea un archivo `.env` dentro de `backend/` (consulta las variables exactas en [backend/README.md](./backend/README.md)) e inicia el servidor en el puerto `4000`:

```bash
npm start
```

### 2. Configurar e iniciar el Frontend

En una nueva terminal, desde la carpeta raíz del proyecto:

```bash
npm install
```

Inicia el servidor de desarrollo con Vite:

```bash
npm run dev
```

## Scripts Disponibles (Frontend)

| Comando           | Descripción                                                  |
| :---------------- | :----------------------------------------------------------- |
| `npm run dev`     | Inicia el servidor de desarrollo con Vite.                   |
| `npm run build`   | Genera la compilación optimizada para producción en `dist/`. |
| `npm run preview` | Previsualiza localmente la build de producción.              |
| `npm run lint`    | Ejecuta ESLint para verificar la calidad del código.         |

## Módulos Principales

- **Inventario de Equipos:** Registro individual y carga masiva mediante plantillas Excel (`.xlsx`), seguimiento de estados (`Activo`, `En mantenimiento`, `Inactivo`, `Baja`, `Extraviado`, `En Evento`) y visualización de periféricos vinculados.
- **Gestión de Periféricos:** Control de monitores, teclados y mouses con importación masiva, asignación única por tipo de equipo, cambio rápido de estado e historial de incidencias.
- **Mantenimiento:** Control de tickets preventivos y correctivos, bitácora de seguimiento y programación semestral por área.
- **Movimientos y Eventos:** Préstamos internos/externos con fecha de retorno, confirmación de devolución y reserva de equipos para eventos institucionales.
- **Catálogos y Usuarios:** Administración de edificios, áreas, carreras, marcas, modelos y control de acceso basado en roles (`admin`, `auxiliar`, `servicio`).

## Licencia

Este proyecto está bajo la **MIT License**. Consulta el archivo [LICENSE](./LICENSE) para más detalles.
