import 'dotenv/config';
import express from 'express';
import pg from 'pg';

const { Pool } = pg;
const app = express();
const port = Number(process.env.API_PORT ?? 3001);
const connectionString = process.env.DATABASE_URL;

app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));

if (!connectionString) {
  console.error('DATABASE_URL is required. Copy .env.example to .env and start PostgreSQL.');
  process.exit(1);
}

const pool = new Pool({ connectionString, max: 5, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 3_000 });

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('select 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch {
    res.status(503).json({ status: 'degraded', database: 'unavailable' });
  }
});

app.get('/api/fighters', async (_req, res) => {
  try {
    const result = await pool.query(
      `select id, display_name as "displayName", nickname, description, height_cm as "heightCm", archetype, is_selectable as "isSelectable"
       from fighters where is_selectable = true order by display_name`
    );
    res.setHeader('Cache-Control', 'no-store');
    res.json({ fighters: result.rows });
  } catch (error) {
    console.error('Roster query failed', error);
    res.status(503).json({ error: 'Roster temporarily unavailable' });
  }
});

const server = app.listen(port, '127.0.0.1', () => {
  console.log(`Friends Fighters API listening on http://127.0.0.1:${port}`);
});

async function shutdown() {
  server.close();
  await pool.end();
}
process.on('SIGINT', () => void shutdown());
process.on('SIGTERM', () => void shutdown());
