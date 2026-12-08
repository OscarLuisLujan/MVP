import { Request, Response, NextFunction } from 'express';
import * as service from './usuarios.service';
import {
  createUsuarioEmpresaSchema,
  updateUsuarioSelfSchema,
  updateUsuarioAdminSchema,
  cambiarEstadoUsuarioSchema,
  resetPasswordSchema,
  listUsuariosQuerySchema,
} from './usuarios.schemas';

/* ─────────── Consultas ─────────── */

export const listar = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filtros = listUsuariosQuerySchema.parse(req.query);
    res.json(await service.listar(filtros));
  } catch (e) { next(e); }
};

export const obtener = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await service.obtener(Number(req.params.id)));
  } catch (e) { next(e); }
};

/* ─────────── Crear usuario de empresa ─────────── */

export const crearUsuarioEmpresa = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const data = createUsuarioEmpresaSchema.parse(req.body);
    res.status(201).json(await service.crearUsuarioEmpresa(data));
  } catch (e) { next(e); }
};

/* ─────────── Editar (autoedición o superadmin) ─────────── */

export const actualizar = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = Number(req.params.id);
    const esSelf = req.user!.id_usuario === id;
    const esSuper = req.user!.rol === 'superadmin';

    if (esSuper) {
      const data = updateUsuarioAdminSchema.parse(req.body);
      return res.json(await service.actualizarAdmin(id, data));
    }
    if (esSelf) {
      const data = updateUsuarioSelfSchema.parse(req.body);
      return res.json(await service.actualizarSelf(id, data));
    }
    return res.status(403).json({ error: 'No autorizado sobre este usuario' });
  } catch (e) { next(e); }
};

/* ─────────── Cambiar estado ─────────── */

export const cambiarEstado = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const data = cambiarEstadoUsuarioSchema.parse(req.body);
    res.json(await service.cambiarEstado(Number(req.params.id), data, req.user!));
  } catch (e) { next(e); }
};

/* ─────────── Reset de contraseña ─────────── */

export const resetPassword = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const data = resetPasswordSchema.parse(req.body);
    res.json(await service.resetPassword(Number(req.params.id), data));
  } catch (e) { next(e); }
};