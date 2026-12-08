import { Request, Response, NextFunction } from 'express';
import * as service from './participantes.service';
import {
  createParticipanteSchema,
  updateParticipanteSchema,
} from './participantes.schemas';

export const listarPorReserva = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await service.listarPorReserva(Number(req.params.idReserva), req.user!));
  } catch (e) { next(e); }
};

export const crear = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = createParticipanteSchema.parse(req.body);
    res.status(201).json(await service.crear(data, req.user!));
  } catch (e) { next(e); }
};

export const actualizar = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = updateParticipanteSchema.parse(req.body);
    res.json(await service.actualizar(Number(req.params.id), data, req.user!));
  } catch (e) { next(e); }
};

export const eliminar = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await service.eliminar(Number(req.params.id), req.user!);
    res.status(204).send();
  } catch (e) { next(e); }
};