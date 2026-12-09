import fs from 'fs';
import path from 'path';
import bcrypt from 'bcrypt';
import dotenv from 'dotenv';
import { seedEmpresaDemo } from './seed-demo';
import { Pool } from 'pg';

dotenv.config();

const SEED_FILE = path.resolve(process.cwd(), 'database', 'seed.sql');

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'conectacomunidad',
});

const ADMIN_EMAIL    = process.env.SEED_ADMIN_EMAIL    || 'admin@conectacomunidad.bo';
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || 'Admin123!';
const ADMIN_NOMBRES  = process.env.SEED_ADMIN_NOMBRES  || 'Super';
const ADMIN_APELLIDOS= process.env.SEED_ADMIN_APELLIDOS|| 'Admin';

/** 1) Aplica el seed.sql base (roles, departamentos, municipios, admin). */
const ejecutarSeedSql = async (): Promise<void> => {
  if (!fs.existsSync(SEED_FILE)) {
    console.log('   ↪ No existe database/seed.sql, se omite');
    return;
  }
  const sql = fs.readFileSync(SEED_FILE, 'utf-8');
  if (!sql.trim()) {
    console.log('   ↪ seed.sql está vacío, se omite');
    return;
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(sql);
    await client.query('COMMIT');
    console.log('   ✅ database/seed.sql aplicado');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

/**
 * 2) Fuerza el superadmin con un hash bcrypt válido.
 * Idempotente: si ya existe, lo actualiza. Si no, lo crea.
 */
const garantizarSuperadmin = async (reset: boolean): Promise<void> => {
  const hash = await bcrypt.hash(ADMIN_PASSWORD, 10);

  const rolRes = await pool.query<{ id_rol: number }>(
    `SELECT id_rol FROM roles WHERE nombre = 'superadmin'`
  );
  if (!rolRes.rows[0]) {
    throw new Error("Rol 'superadmin' no existe. Revise database/seed.sql");
  }
  const idRol = rolRes.rows[0].id_rol;

  const existeRes = await pool.query<{ id_usuario: number }>(
    `SELECT id_usuario FROM usuarios WHERE correo = $1`,
    [ADMIN_EMAIL]
  );

  if (existeRes.rows[0]) {
    if (reset) {
      await pool.query(
        `UPDATE usuarios
         SET password_hash = $1, nombres = $2, apellidos = $3, estado = 'activo'
         WHERE correo = $4`,
        [hash, ADMIN_NOMBRES, ADMIN_APELLIDOS, ADMIN_EMAIL]
      );
      console.log(`   🔄 Superadmin actualizado: ${ADMIN_EMAIL}`);
    } else {
      // Aun sin --reset, nos aseguramos de que el hash corresponde a la password
      // declarada por env, para que el login funcione siempre en desarrollo.
      await pool.query(
        `UPDATE usuarios SET password_hash = $1 WHERE correo = $2`,
        [hash, ADMIN_EMAIL]
      );
      console.log(`   ↪ Superadmin existente; hash sincronizado con SEED_ADMIN_PASSWORD`);
    }
  } else {
    await pool.query(
      `INSERT INTO usuarios (id_rol, nombres, apellidos, correo, password_hash, estado)
       VALUES ($1,$2,$3,$4,$5,'activo')`,
      [idRol, ADMIN_NOMBRES, ADMIN_APELLIDOS, ADMIN_EMAIL, hash]
    );
    console.log(`   ✅ Superadmin creado: ${ADMIN_EMAIL}`);
  }
};

const sembrarCatalogos = async (): Promise<void> => {
  // ── Actividades base ─────────────────────────────────────
  const actividades: Array<[string, string]> = [
    ['Caminata guiada', 'Recorrido a pie por senderos locales'],
    ['Visita a mirador', 'Parada panorámica con guía'],
    ['Paseo en bote', 'Navegación breve por lago o río'],
    ['Avistamiento de aves', 'Observación de aves nativas'],
    ['Visita cultural', 'Recorrido por sitios históricos o comunidades'],
  ];
  for (const [nombre, descripcion] of actividades) {
    await pool.query(
      `INSERT INTO actividades (nombre, descripcion)
       SELECT $1::varchar(150), $2::text
       WHERE NOT EXISTS (
         SELECT 1 FROM actividades WHERE LOWER(nombre) = LOWER($1::varchar(150))
       )`,
      [nombre, descripcion]
    );
  }

  // ── Servicios base ───────────────────────────────────────
  const servicios: Array<[string, string]> = [
    ['Transporte', 'Traslado ida y vuelta desde punto de encuentro'],
    ['Almuerzo', 'Almuerzo típico incluido'],
    ['Guía local', 'Guía certificado durante todo el recorrido'],
    ['Seguro de viaje', 'Cobertura básica de accidentes'],
    ['Entradas', 'Pago de entradas a atractivos'],
    ['Hospedaje', 'Alojamiento según itinerario'],
    ['Desayuno', 'Desayuno incluido'],
    ['Refrigerio', 'Snack durante el recorrido'],
  ];
  for (const [nombre, descripcion] of servicios) {
    await pool.query(
      `INSERT INTO servicios (nombre, descripcion)
       SELECT $1::varchar(150), $2::text
       WHERE NOT EXISTS (
         SELECT 1 FROM servicios WHERE LOWER(nombre) = LOWER($1::varchar(150))
       )`,
      [nombre, descripcion]
    );
  }

  // ── Contactos de soporte ─────────────────────────────────
  const soporte: Array<[string, string, string]> = [
    ['correo', 'soporte@conectacomunidad.bo', 'Atención general'],
    ['telefono', '+591 70000000', 'Lunes a viernes 09:00-18:00'],
    ['whatsapp', '+591 70000000', 'Consultas rápidas'],
  ];
  for (const [tipo, valor, descripcion] of soporte) {
    await pool.query(
      `INSERT INTO contactos_soporte (tipo, valor, descripcion, activo)
       SELECT $1::varchar(50), $2::varchar(255), $3::text, TRUE
       WHERE NOT EXISTS (
         SELECT 1 FROM contactos_soporte
         WHERE tipo = $1::varchar(50) AND LOWER(valor) = LOWER($2::varchar(255))
       )`,
      [tipo, valor, descripcion]
    );
  }

  console.log('   ✅ Catálogos mínimos asegurados (actividades, servicios, soporte)');
};

const run = async (): Promise<void> => {
  const reset = process.argv.includes('--reset-admin');

  try {
    console.log('🌱 Seed ConectaComunidad');
    console.log(`   Base de datos: ${process.env.DB_NAME || 'conectacomunidad'} @ ${process.env.DB_HOST || 'localhost'}`);
    console.log('');

    console.log('📦 Aplicando seed.sql...');
    await ejecutarSeedSql();

    console.log('👤 Garantizando superadministrador...');
    await garantizarSuperadmin(reset);

    console.log('📚 Sembrando catálogos...');
    await sembrarCatalogos();

    console.log('');
    console.log('═══════════════════════════════════════════════');
    console.log('✅ Seed completado');
    console.log(`   Login superadmin: ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}`);
    console.log('═══════════════════════════════════════════════');
    console.log('🏢 Sembrando empresa demo...');
  await seedEmpresaDemo(pool);
  } catch (err) {
    console.error('');
    console.error('❌ Falló el seed:', err);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }

};

run();