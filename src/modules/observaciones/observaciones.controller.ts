import { Request, Response, NextFunction } from 'express';
import * as service from './observaciones.service';
import {
  createObservacionSchema,
  updateObservacionSchema,
  listObservacionesQuerySchema,
} from './observaciones.schemas';

/* ─────────── Crear ─────────── */

export const crear = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = createObservacionSchema.parse(req.body);
    res.status(201).json(await service.crear(data, req.user!));
  } catch (e) { next(e); }
};

/* ─────────── Editar ─────────── */

export const actualizar = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = updateObservacionSchema.parse(req.body);
    res.json(await service.actualizar(Number(req.params.id), data, req.user!));
  } catch (e) { next(e); }
};

/* ─────────── Consultas ─────────── */

export const porPaquete = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filtros = listObservacionesQuerySchema.parse(req.query);
    res.json(await service.listarPorPaquete(Number(req.params.idPaquete), filtros));
  } catch (e) { next(e); }
};

export const porReserva = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await service.obtenerPorReserva(Number(req.params.idReserva), req.user!));
  } catch (e) { next(e); }
};

/* ─────────── Eliminar (superadmin) ─────────── */

export const eliminar = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await service.eliminar(Number(req.params.id));
    res.status(204).send();
  } catch (e) { next(e); }
};