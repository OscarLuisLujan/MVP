import { Request, Response, NextFunction } from 'express';
import * as service from './actividades.service';
import { createActividadSchema, updateActividadSchema } from './actividades.schemas';

export const listar = async (_req: Request, res: Response, next: NextFunction) => {
  try { res.json(await service.listar()); }
  catch (e) { next(e); }
};

export const obtener = async (req: Request, res: Response, next: NextFunction) => {
  try { res.json(await service.obtener(Number(req.params.id))); }
  catch (e) { next(e); }
};

export const crear = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = createActividadSchema.parse(req.body);
    res.status(201).json(await service.crear(data));
  } catch (e) { next(e); }
};

export const actualizar = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = updateActividadSchema.parse(req.body);
    res.json(await service.actualizar(Number(req.params.id), data));
  } catch (e) { next(e); }
};

export const eliminar = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await service.eliminar(Number(req.params.id));
    res.status(204).send();
  } catch (e) { next(e); }
};