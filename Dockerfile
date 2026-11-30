# Etapa 1: Compilar el Frontend (React + Vite)
FROM node:20-alpine AS frontend-builder
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY index.html vite.config.* ./
COPY src ./src
RUN npm run build

# Etapa 2: Configurar el Backend (Express) e integrar el Frontend
FROM node:20-alpine
WORKDIR /app

# Instalar dependencias del backend (incluye herramientas para compilar bcrypt)
COPY backend/package*.json ./
RUN npm install --omit=dev

# Copiar el código del backend
COPY backend/ ./

# Copiar la carpeta 'dist' compilada en la Etapa 1 hacia 'public' dentro del backend
COPY --from=frontend-builder /app/dist ./public

EXPOSE 4000
CMD ["npm", "start"]