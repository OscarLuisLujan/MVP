import dotenv from 'dotenv';
dotenv.config();

const isProd = (process.env.NODE_ENV || 'development') === 'production';

const jwtSecret = process.env.JWT_SECRET || '';

const PLACEHOLDERS = ['', 'dev_secret', 'cambia_este_secreto_en_produccion'];

if (PLACEHOLDERS.includes(jwtSecret)) {
  if (isProd) {
    throw new Error(
      'JWT_SECRET no está configurado correctamente. Define un secreto seguro en producción.'
    );
  } else {
    console.warn('⚠️ JWT_SECRET inseguro en desarrollo. Configúralo antes de producción.');
  }
}

if (isProd && jwtSecret.length < 32) {
  throw new Error('JWT_SECRET debe tener al menos 32 caracteres en producción.');
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd,
  port: parseInt(process.env.PORT || '3000', 10),
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    database: process.env.DB_NAME || 'conectacomunidad',
  },
  jwt: {
    secret: jwtSecret || 'dev_secret',
    expiresIn: process.env.JWT_EXPIRES_IN || '8h',
  },
  upload: {
    dir: process.env.UPLOAD_DIR || 'uploads',
    maxFileSizeMb: parseInt(process.env.MAX_FILE_SIZE_MB || '5', 10),
  },
  negocio: {
    comisionPlataforma: parseFloat(process.env.COMISION_PLATAFORMA || '0.10'),
    anticipoPorcentaje: parseFloat(process.env.ANTICIPO_PORCENTAJE || '0.50'),
    penalizacionCancelacion: parseFloat(process.env.PENALIZACION_CANCELACION || '0.50'),
    diasLimiteCancelacion: parseInt(process.env.DIAS_LIMITE_CANCELACION || '7', 10),
  },
};