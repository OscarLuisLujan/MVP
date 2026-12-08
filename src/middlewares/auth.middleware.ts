import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/environment';
import { AppError } from '../utils/app-error';
import type { AuthPayload } from '../types/express';

const BEARER_PREFIX = 'Bearer ';

/** Verifica que el payload decodificado tenga la forma esperada. */
const isAuthPayload = (p: any): p is AuthPayload =>
  !!p &&
  typeof p.id_usuario === 'number' &&
  typeof p.id_rol === 'number' &&
  typeof p.rol === 'string' &&
  (p.id_empresa === null || typeof p.id_empresa === 'number');

/** Extrae el token del header Authorization, si existe. */
const extractToken = (req: Request): string | null => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith(BEARER_PREFIX)) return null;
  const token = header.substring(BEARER_PREFIX.length).trim();
  return token.length > 0 ? token : null;
};

/**
 * Middleware de autenticación estricta.
 * - Sin token → 401.
 * - Token inválido/expirado → 401.
 * - Payload incompleto → 401.
 */
export const authenticate = (req: Request, _res: Response, next: NextFunction) => {
  const token = extractToken(req);
  if (!token) return next(new AppError('Token no proporcionado', 401));

  try {
    const decoded = jwt.verify(token, env.jwt.secret);
    if (!isAuthPayload(decoded)) {
      return next(new AppError('Token con payload inválido', 401));
    }
    req.user = decoded;
    next();
  } catch (err: any) {
    if (err?.name === 'TokenExpiredError') {
      return next(new AppError('Token expirado', 401));
    }
    return next(new AppError('Token inválido', 401));
  }
};

/**
 * Middleware opcional: si hay token válido lo adjunta;
 * si no hay token o es inválido, continúa como anónimo.
 * No lanza error (útil para catálogo público enriquecido).
 */
export const optionalAuth = (req: Request, _res: Response, next: NextFunction) => {
  const token = extractToken(req);
  if (!token) return next();

  try {
    const decoded = jwt.verify(token, env.jwt.secret);
    if (isAuthPayload(decoded)) req.user = decoded;
  } catch {
    /* silencioso: se trata como anónimo */
  }
  next();
};