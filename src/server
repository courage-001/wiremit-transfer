// =============================================================
// Starts the API. Run with: npm start
// =============================================================
const { createApp } = require('./app');
const { createPool } = require('./db');

const port = Number(process.env.PORT || 3000);
const pool = createPool();
const app = createApp(pool);

const server = app.listen(port, () => {
  console.log(`Wiremit transfers API listening on port ${port}`);
});

// Docker sends SIGTERM when stopping a container: finish requests, then close the database
process.on('SIGTERM', () => {
  server.close(() => pool.end().then(() => process.exit(0)));
});
