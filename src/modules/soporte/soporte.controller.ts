import { Request, Response, NextFunction } from 'express';
import * as service from './soporte.service';
import { createContactoSchema, updateContactoSchema } from './soporte.schemas';

/* ─────────── Público ─────────── */

export const activos = async (_req: Request, res: Response, next: NextFunction) => {
  try { res.json(await service.listarActivos()); }
  catch (e) { next(e); }
};

/* ─────────── Superadmin ─────────── */

export const todos = async (_req: Request, res: Response, next: NextFunction) => {
  try { res.json(await service.listarTodos()); }
  catch (e) { next(e); }
};

export const obtener = async (req: Request, res: Response, next: NextFunction) => {
  try { res.json(await service.obtener(Number(req.params.id))); }
  catch (e) { next(e); }
};

export const crear = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = createContactoSchema.parse(req.body);
    res.status(201).json(await service.crear(data));
  } catch (e) { next(e); }
};

export const actualizar = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = updateContactoSchema.parse(req.body);
    res.json(await service.actualizar(Number(req.params.id), data));
  } catch (e) { next(e); }
};

export const desactivar = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await service.desactivar(Number(req.params.id)));
  } catch (e) { next(e); }
};