import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { Pool } from 'pg';

dotenv.config();

const DB_DIR = path.resolve(process.cwd(), 'database');
const MIGRATIONS_DIR = path.join(DB_DIR, 'migrations');
const SCHEMA_FILE = path.join(DB_DIR, 'schema.sql');

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'conectacomunidad',
});

/** Crea la tabla de control si no existe. */
const ensureMigrationsTable = async (): Promise<void> => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS migrations (
      id          SERIAL PRIMARY KEY,
      filename    VARCHAR(255) UNIQUE NOT NULL,
      applied_at  TIMESTAMP NOT NULL DEFAULT NOW()
    );
  `);
};

const isApplied = async (filename: string): Promise<boolean> => {
  const { rows } = await pool.query(
    `SELECT 1 FROM migrations WHERE filename = $1`,
    [filename]
  );
  return rows.length > 0;
};

const markApplied = async (filename: string): Promise<void> => {
  await pool.query(
    `INSERT INTO migrations (filename) VALUES ($1) ON CONFLICT (filename) DO NOTHING`,
    [filename]
  );
};

/** Aplica un archivo .sql en su propia transacción. */
const applyFile = async (filePath: string, filename: string): Promise<void> => {
  const sql = fs.readFileSync(filePath, 'utf-8');
  if (!sql.trim()) {
    console.log(`   ↪ ${filename} está vacío, se omite`);
    return;
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(sql);
    await client.query('COMMIT');
    await markApplied(filename);
    console.log(`   ✅ ${filename}`);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(`   ❌ Error aplicando ${filename}`);
    throw err;
  } finally {
    client.release();
  }
};

const run = async (): Promise<void> => {
  const onlyFile = process.argv[2]; // opcional: npm run migrate -- 001_x.sql

  try {
    console.log('🚀 Migraciones ConectaComunidad');
    console.log(`   Base de datos: ${process.env.DB_NAME || 'conectacomunidad'} @ ${process.env.DB_HOST || 'localhost'}`);
    console.log('');

    await ensureMigrationsTable();

    // 1) Schema base
    if (!onlyFile && fs.existsSync(SCHEMA_FILE)) {
      console.log('📦 Aplicando schema.sql...');
      const yaAplicado = await isApplied('schema.sql');
      if (yaAplicado) {
        console.log('   ↪ schema.sql ya estaba aplicado, se omite');
      } else {
        await applyFile(SCHEMA_FILE, 'schema.sql');
      }
    }

    // 2) Migraciones incrementales
    if (fs.existsSync(MIGRATIONS_DIR)) {
      const files = fs
        .readdirSync(MIGRATIONS_DIR)
        .filter((f) => f.endsWith('.sql'))
        .sort();

      if (files.length === 0) {
        console.log('📂 No hay migraciones incrementales en database/migrations/');
      } else {
        console.log(`📂 Migraciones encontradas: ${files.length}`);
        for (const file of files) {
          if (onlyFile && file !== onlyFile) continue;
          const ya = await isApplied(file);
          if (ya) {
            console.log(`   ↪ ${file} ya aplicada, se omite`);
            continue;
          }
          await applyFile(path.join(MIGRATIONS_DIR, file), file);
        }
      }
    } else {
      console.log('📂 No existe database/migrations/, se omite');
    }

    console.log('');
    console.log('✅ Migraciones finalizadas');
  } catch (err) {
    console.error('');
    console.error('❌ Falló la migración:', err);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
};

run();