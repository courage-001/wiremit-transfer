// =============================================================
// Database connection pool
// =============================================================
// Settings come from environment variables, never from the code.
// See .env.example for the names.
const { Pool } = require('pg');

function createPool() {
  return new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    max: 10, // at most 10 open connections
  });
}

module.exports = { createPool };
