require("dotenv").config();

module.exports = {
  db: {
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    host: process.env.DB_HOST,
    port: process.env.DB_PORT, 
    name: process.env.DB_NAME
  },
  jwtSecret: process.env.JWT_SECRET,
  port: process.env.PORT || 4000
};