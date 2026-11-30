require("dotenv").config();
const app = require("./src/app");

const PORT = process.env.PORT || 4000;

const initDB = require("./src/config/initDB"); 

initDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Servidor corriendo en puerto ${PORT}`);
  });
});
