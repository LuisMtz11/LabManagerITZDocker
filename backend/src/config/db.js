
const { Pool,types } = require("pg");
const config = require("./config"); 

types.setTypeParser(1082, (val) => val);
const pool = new Pool({
  user: config.db.user,
  password: config.db.password,
  host: config.db.host,
  port: config.db.port,
  database: config.db.name, 
});

module.exports = pool;