import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/app-error';

/**
 * Autoriza solo si el usuario autenticado tiene alguno de los roles indicados.
 * Uso: router.get('/admin', authenticate, requireRole('superadmin'), handler)
 */
export const requireRole = (...roles: string[]) => {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(new AppError('No autenticado', 401));
    if (!roles.includes(req.user.rol)) {
      return next(new AppError('No autorizado para esta operación', 403));
    }
    next();
  };
};

/**
 * Autoriza si el usuario es el dueño del recurso (mismo id_usuario)
 * o si tiene uno de los roles indicados (por defecto: superadmin).
 * `getOwnerId` recibe la request y devuelve el id_usuario dueño del recurso.
 *
 * Uso típico:
 *   requireSelfOrRole(req => req.params.idUsuario, 'superadmin')
 */
export const requireSelfOrRole = (
  getOwnerId: (req: Request) => number,
  ...roles: string[]
) => {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(new AppError('No autenticado', 401));
    const esDueño = req.user.id_usuario === getOwnerId(req);
    const tieneRol = roles.length === 0
      ? req.user.rol === 'superadmin'
      : roles.includes(req.user.rol);
    if (!esDueño && !tieneRol) {
      return next(new AppError('No autorizado sobre este recurso', 403));
    }
    next();
  };
};

/**
 * Autoriza solo a usuarios de empresa autenticados con id_empresa asignado.
 * Lo usa el panel de empresas. El superadmin también puede pasar.
 *
 * Uso: router.get('/mi-empresa', authenticate, requireEmpresa(), handler)
 */
export const requireEmpresa = () => {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(new AppError('No autenticado', 401));
    if (req.user.rol === 'superadmin') return next();
    if (req.user.rol !== 'empresa' || req.user.id_empresa === null) {
      return next(new AppError('Usuario sin empresa asignada', 403));
    }
    next();
  };
};