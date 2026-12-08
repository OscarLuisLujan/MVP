import { Request, Response, NextFunction } from 'express';
import * as service from './pagos.service';
import {
  registrarAnticipoSchema,
  registrarReembolsoSchema,
  verificarPagoSchema,
  listPagosQuerySchema,
} from './pagos.schemas';

export const registrarAnticipo = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.file) throw new Error('Comprobante requerido');
    const data = registrarAnticipoSchema.parse(req.body);
    res.status(201).json(await service.registrarAnticipo(data, req.file.path, req.user!));
  } catch (e) { next(e); }
};

export const listarPorReserva = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await service.listarPorReserva(Number(req.params.idReserva), req.user!));
  } catch (e) { next(e); }
};

export const listarTodos = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filtros = listPagosQuerySchema.parse(req.query);
    res.json(await service.listarTodos(filtros));
  } catch (e) { next(e); }
};

export const detalle = async (req: Request, res: Response, next: NextFunction) => {
  try { res.json(await service.obtenerDetalle(Number(req.params.id))); }
  catch (e) { next(e); }
};

export const ultimoRechazo = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await service.obtenerUltimoRechazo(Number(req.params.idReserva), req.user!));
  } catch (e) { next(e); }
};

export const verificar = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = verificarPagoSchema.parse(req.body);
    res.json(await service.verificar(Number(req.params.id), data));
  } catch (e) { next(e); }
};

export const registrarReembolso = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = registrarReembolsoSchema.parse(req.body);
    const comprobante = req.file ? req.file.path : data.comprobante;
    res.status(201).json(await service.registrarReembolso({ ...data, comprobante }));
  } catch (e) { next(e); }
};