const express = require("express");
const cors = require("cors");
const path = require("path");
const pool = require("./config/db");
require("dotenv").config();

const rutas = require("./routes/routes");

const app = express();

// Permite localhost en desarrollo o peticiones desde el mismo servidor en producción
app.use(cors({
  origin: process.env.FRONTEND_URL || true,
  credentials: true,
  exposedHeaders: ["RateLimit-Limit", "RateLimit-Remaining", "RateLimit-Reset"],
}));

app.use(express.json());

// 1. Rutas de la API y pruebas
app.use("/api", rutas);

app.get("/test-db", async (req, res) => {
  try {
    const result = await pool.query("SELECT NOW()");
    res.json({ 
      message: "Si prendio tú", 
      time: result.rows[0].now 
    });
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ error: "Error conectando a la base de datos" });
  }
});

// 2. Servir los archivos estáticos compilados de React/Vite (carpeta 'public' en Docker)
const frontendPath = path.join(__dirname, "../public");
app.use(express.static(frontendPath));

// 3. Cualquier otra ruta del navegador carga React (Sintaxis Express 5)
app.get("/{*splat}", (req, res) => {
  res.sendFile(path.join(frontendPath, "index.html"));
});

module.exports = app;