import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/app-error';
import { env } from '../config/environment';

interface ErrorBody {
  error: string;
  codigo?: string;
  detalles?: unknown;
  requestId?: string;
}

/** Genera un id corto para correlacionar logs con respuesta. */
const shortId = () => Math.random().toString(36).slice(2, 10);

export const notFoundHandler = (req: Request, res: Response) => {
  res.status(404).json({
    error: 'Recurso no encontrado',
    codigo: 'NOT_FOUND',
    path: req.originalUrl,
  });
};

export const errorHandler = (
  err: any,
  _req: Request,
  res: Response,
  _next: NextFunction
) => {
  const requestId = shortId();

  // 1) Validación Zod
  if (err instanceof ZodError) {
    const body: ErrorBody = {
      error: 'Datos inválidos',
      codigo: 'VALIDATION_ERROR',
      requestId,
      detalles: err.errors.map((e) => ({
        campo: e.path.join('.') || '(raíz)',
        mensaje: e.message,
      })),
    };
    return res.status(400).json(body);
  }

  // 2) Errores controlados de la app
  if (err instanceof AppError) {
    if (err.statusCode >= 500) console.error(`[${requestId}]`, err);
    return res.status(err.statusCode).json({
      error: err.message,
      codigo: err.name === 'AppError' ? 'APP_ERROR' : err.name,
      requestId,
    });
  }

  // 3) Errores conocidos de PostgreSQL
  if (err?.code === '23505') {
    return res.status(409).json({
      error: 'Registro duplicado',
      codigo: 'UNIQUE_VIOLATION',
      requestId,
    });
  }
  if (err?.code === '23503') {
    return res.status(400).json({
      error: 'Referencia inválida (clave foránea)',
      codigo: 'FK_VIOLATION',
      requestId,
    });
  }
  if (err?.code === '23514') {
    return res.status(400).json({
      error: 'Valor no permitido por restricción de la base de datos',
      codigo: 'CHECK_VIOLATION',
      requestId,
    });
  }

  // 4) Errores de multer (por si alguno se escapa del wrapper)
  if (err?.name === 'MulterError') {
    return res.status(400).json({
      error: 'Error al subir el archivo',
      codigo: 'UPLOAD_ERROR',
      requestId,
    });
  }

  // 5) Error no controlado
  console.error(`[${requestId}] Error no controlado:`, err);

  const body: ErrorBody = {
    error: 'Error interno del servidor',
    codigo: 'INTERNAL_ERROR',
    requestId,
  };
  // En desarrollo adjuntamos el mensaje real para depurar
  if (!env.isProd && err?.message) body.detalles = err.message;

  return res.status(500).json(body);
};