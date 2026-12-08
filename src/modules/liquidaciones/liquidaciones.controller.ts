import { Request, Response, NextFunction } from 'express';
import * as service from './liquidaciones.service';
import {
  generarLiquidacionSchema,
  listLiquidacionesQuerySchema,
} from './liquidaciones.schemas';

/* ─────────── Generar ─────────── */

export const generar = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = generarLiquidacionSchema.parse(req.body);
    res.status(201).json(await service.generar(data));
  } catch (e) { next(e); }
};

/* ─────────── Consultas ─────────── */

export const listar = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filtros = listLiquidacionesQuerySchema.parse(req.query);
    res.json(await service.listar(filtros));
  } catch (e) { next(e); }
};

export const detalle = async (req: Request, res: Response, next: NextFunction) => {
  try { res.json(await service.obtener(Number(req.params.id))); }
  catch (e) { next(e); }
};

/* ─────────── Transferencia ─────────── */

export const transferir = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const comprobante = req.file ? req.file.path : (req.body.comprobante_transferencia ?? null);
    res.json(await service.transferir(Number(req.params.id), comprobante));
  } catch (e) { next(e); }
};