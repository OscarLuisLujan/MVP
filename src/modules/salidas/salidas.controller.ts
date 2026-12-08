import { Request, Response, NextFunction } from 'express';
import * as service from './salidas.service';
import {
  createSalidaSchema,
  updateSalidaSchema,
  cambiarEstadoSalidaSchema,
  listSalidasQuerySchema,
} from './salidas.schemas';

/* ─────────── Consultas (públicas) ─────────── */

export const listarPorPaquete = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filtros = listSalidasQuerySchema.parse(req.query);
    res.json(await service.listarPorPaquete(Number(req.params.idPaquete), filtros));
  } catch (e) { next(e); }
};

export const obtener = async (req: Request, res: Response, next: NextFunction) => {
  try { res.json(await service.obtener(Number(req.params.id))); }
  catch (e) { next(e); }
};

/* ─────────── Crear ─────────── */

export const crear = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = createSalidaSchema.parse(req.body);
    res.status(201).json(await service.crear(data, req.user!));
  } catch (e) { next(e); }
};

/* ─────────── Actualizar ─────────── */

export const actualizar = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = updateSalidaSchema.parse(req.body);
    res.json(await service.actualizar(Number(req.params.id), data, req.user!));
  } catch (e) { next(e); }
};

/* ─────────── Cambio de estado ─────────── */

export const cambiarEstado = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = cambiarEstadoSalidaSchema.parse(req.body);
    res.json(await service.cambiarEstado(Number(req.params.id), data, req.user!));
  } catch (e) { next(e); }
};

/* ─────────── Eliminar ─────────── */

export const eliminar = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await service.eliminar(Number(req.params.id), req.user!);
    res.status(204).send();
  } catch (e) { next(e); }
};