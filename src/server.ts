import app from './app';
import { env } from './config/environment';
import pool from './config/database';

const start = async (): Promise<void> => {
  try {
    // Verificación explícita de conexión a PostgreSQL antes de abrir el puerto
    await pool.query('SELECT 1');
    console.log('✅ Conexión a PostgreSQL verificada');
  } catch (err) {
    console.error('❌ No se pudo conectar a PostgreSQL. Revise las variables DB_*.');
    console.error(err);
    process.exit(1);
  }

  const server = app.listen(env.port, () => {
    console.log('');
    console.log('═══════════════════════════════════════════════');
    console.log(`  ConectaComunidad · Backend (${env.nodeEnv})`);
    console.log(`  Escuchando en http://localhost:${env.port}`);
    console.log(`  API disponible en http://localhost:${env.port}/api/v1`);
    console.log(`  Health check:     http://localhost:${env.port}/health`);
    console.log('═══════════════════════════════════════════════');
    console.log('');
  });

  // Apagado ordenado (Ctrl+C, PM2, Docker, etc.)
  const shutdown = async (signal: string): Promise<void> => {
    console.log(`\n🛑 Señal recibida: ${signal}. Cerrando servidor...`);
    server.close(async () => {
      try {
        await pool.end();
        console.log('✅ Conexiones cerradas correctamente');
        process.exit(0);
      } catch (err) {
        console.error('❌ Error al cerrar el pool:', err);
        process.exit(1);
      }
    });

    // Fuerza cierre si algo queda colgado
    setTimeout(() => {
      console.error('⚠️ Cierre forzado tras 10s de espera');
      process.exit(1);
    }, 10_000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  // Errores no controlados: log + cierre
  process.on('unhandledRejection', (reason) => {
    console.error('❌ Unhandled Rejection:', reason);
  });
  process.on('uncaughtException', (err) => {
    console.error('❌ Uncaught Exception:', err);
    process.exit(1);
  });
};

start();