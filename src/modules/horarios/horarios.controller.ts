import { Request, Response, NextFunction } from 'express';
import * as service from './horarios.service';
import { createHorarioSchema, updateHorarioSchema } from './horarios.schemas';

export const listarPorSalida = async (req: Request, res: Response, next: NextFunction) => {
  try { res.json(await service.listarPorSalida(Number(req.params.idSalida))); }
  catch (e) { next(e); }
};

export const obtener = async (req: Request, res: Response, next: NextFunction) => {
  try { res.json(await service.obtener(Number(req.params.id))); }
  catch (e) { next(e); }
};

export const crear = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = createHorarioSchema.parse(req.body);
    res.status(201).json(await service.crear(data, req.user!));
  } catch (e) { next(e); }
};

export const actualizar = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = updateHorarioSchema.parse(req.body);
    res.json(await service.actualizar(Number(req.params.id), data, req.user!));
  } catch (e) { next(e); }
};

export const eliminar = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await service.eliminar(Number(req.params.id), req.user!);
    res.status(204).send();
  } catch (e) { next(e); }
};