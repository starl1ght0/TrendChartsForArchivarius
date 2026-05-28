const { Pool } = require('pg');
require('dotenv').config();

function requiredEnv(name) {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env var: ${name}`);
  return v;
}

async function databaseExists(adminPool, dbName) {
  const res = await adminPool.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
  return res.rowCount > 0;
}

async function ensureDatabase(adminPool, dbName) {
  const exists = await databaseExists(adminPool, dbName);
  if (exists) return;
  // Identifiers cannot be parameterized; escape quotes safely.
  const safeName = dbName.replace(/"/g, '""');
  await adminPool.query(`CREATE DATABASE "${safeName}"`);
}

async function ensureSchema(appPool) {
  await appPool.query(`
    CREATE TABLE IF NOT EXISTS data_transmissions (
      id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      dt TIMESTAMPTZ NOT NULL,
      value DOUBLE PRECISION NOT NULL,
      p1 DOUBLE PRECISION NOT NULL,
      p2 DOUBLE PRECISION NOT NULL
    );
  `);

  await appPool.query(`
    CREATE INDEX IF NOT EXISTS idx_data_transmissions_dt_id
      ON data_transmissions (dt DESC, id DESC);
  `);
}

async function seed(appPool, rows = 300) {
  // Idempotency: if table already has data, do nothing.
  const existing = await appPool.query('SELECT COUNT(*)::int AS cnt FROM data_transmissions');
  if ((existing.rows[0]?.cnt ?? 0) >= rows) return { inserted: 0, skipped: true };

  await appPool.query('TRUNCATE TABLE data_transmissions RESTART IDENTITY');

  const now = Date.now();
  const base = now - rows * 1000;

  // Insert in a single statement for speed.
  const values = [];
  const params = [];
  for (let i = 0; i < rows; i += 1) {
    const dt = new Date(base + i * 1000);
    // Some plausible-looking demo values
    const v = 50 + 20 * Math.sin(i / 12) + (Math.random() - 0.5) * 6;
    const p1 = 100 + 10 * Math.cos(i / 10) + (Math.random() - 0.5) * 4;
    const p2 = 30 + 8 * Math.sin(i / 7) + (Math.random() - 0.5) * 3;

    const idx = i * 4;
    values.push(`($${idx + 1}, $${idx + 2}, $${idx + 3}, $${idx + 4})`);
    params.push(dt.toISOString(), v, p1, p2);
  }

  await appPool.query(
    `INSERT INTO data_transmissions (dt, value, p1, p2) VALUES ${values.join(', ')}`,
    params
  );

  return { inserted: rows, skipped: false };
}

async function main() {
  const host = requiredEnv('DB_HOST');
  const port = Number(requiredEnv('DB_PORT'));
  const database = requiredEnv('DB_NAME');
  const user = requiredEnv('DB_USER');
  const password = requiredEnv('DB_PASSWORD');

  // Connect to maintenance DB to create the target DB if needed.
  const adminPool = new Pool({ host, port, database: 'postgres', user, password });
  try {
    await ensureDatabase(adminPool, database);
  } finally {
    await adminPool.end();
  }

  const appPool = new Pool({ host, port, database, user, password });
  try {
    await ensureSchema(appPool);
    const res = await seed(appPool, 300);
    if (res.skipped) {
      console.log(`DB ready: ${database}. Seed skipped (already has >= 300 rows).`);
    } else {
      console.log(`DB ready: ${database}. Seeded ${res.inserted} rows.`);
    }
  } finally {
    await appPool.end();
  }
}

main().catch((e) => {
  console.error('init-test-db failed:', e.message);
  process.exitCode = 1;
});

