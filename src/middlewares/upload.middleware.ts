import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { env } from '../config/environment';
import { AppError } from '../utils/app-error';

const ensureDir = (dir: string): void => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
};

const buildStorage = (subfolder: string) =>
  multer.diskStorage({
    destination: (_req, _file, cb) => {
      const base = path.join(env.upload.dir, subfolder);
      try {
        ensureDir(base);
        cb(null, base);
      } catch (err) {
        cb(err as Error, '');
      }
    },
    filename: (_req, file, cb) => {
      const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      cb(null, `${unique}${path.extname(file.originalname).toLowerCase()}`);
    },
  });

/** Envuelve un fileFilter que devuelve boolean y lo transforma en multer callback. */
const makeFileFilter =
  (allowedExt: RegExp, allowedMime: RegExp, mensaje: string) =>
  (_req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
    const extOk = allowedExt.test(path.extname(file.originalname).toLowerCase());
    const mimeOk = allowedMime.test(file.mimetype);
    if (extOk && mimeOk) return cb(null, true);
    cb(new AppError(mensaje, 400));
  };

const maxSizeBytes = env.upload.maxFileSizeMb * 1024 * 1024;

/** Imágenes de paquetes: jpg, jpeg, png, webp */
export const uploadImagen = multer({
  storage: buildStorage('paquetes'),
  limits: { fileSize: maxSizeBytes },
  fileFilter: makeFileFilter(
    /jpeg|jpg|png|webp/,
    /image\/(jpeg|jpg|png|webp)/,
    'Formato de imagen no permitido (jpg, png, webp)'
  ),
});

/** Comprobantes de pago: jpg, jpeg, png, pdf */
export const uploadComprobante = multer({
  storage: buildStorage('comprobantes'),
  limits: { fileSize: maxSizeBytes },
  fileFilter: makeFileFilter(
    /jpeg|jpg|png|pdf/,
    /(image\/(jpeg|jpg|png)|application\/pdf)/,
    'Formato de comprobante no permitido (jpg, png, pdf)'
  ),
});

/**
 * Helper para envolver un middleware de multer y traducir sus errores
 * al formato uniforme de la API.
 */
import { RequestHandler, Request, Response, NextFunction } from 'express';

export const runMulter = (middleware: RequestHandler): RequestHandler => {
  return (req: Request, res: Response, next: NextFunction) => {
    middleware(req, res, (err: any) => {
      if (!err) return next();
      if (err instanceof AppError) return next(err);
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return next(new AppError(`El archivo excede ${env.upload.maxFileSizeMb} MB`, 400));
        }
        if (err.code === 'LIMIT_UNEXPECTED_FILE') {
          return next(new AppError('Campo de archivo inesperado', 400));
        }
        return next(new AppError(`Error al subir archivo: ${err.code}`, 400));
      }
      return next(err);
    });
  };
};