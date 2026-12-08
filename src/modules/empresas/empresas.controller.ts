import { Request, Response, NextFunction } from 'express';
import * as service from './empresas.service';
import {
  createEmpresaSchema,
  updateEmpresaSchema,
  verificarEmpresaSchema,
  cambiarEstadoEmpresaSchema,
  listEmpresasQuerySchema,
} from './empresas.schemas';

/* ─────────── Consultas ─────────── */

export const listar = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filtros = listEmpresasQuerySchema.parse(req.query);
    res.json(await service.listar(filtros));
  } catch (e) { next(e); }
};

export const obtener = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await service.obtener(Number(req.params.id)));
  } catch (e) { next(e); }
};

/* ─────────── Creación ─────────── */

export const crear = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = createEmpresaSchema.parse(req.body);
    res.status(201).json(await service.crear(data));
  } catch (e) { next(e); }
};

/* ─────────── Edición ─────────── */

export const actualizar = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = updateEmpresaSchema.parse(req.body);
    const id = Number(req.params.id);

    // Un usuario de empresa solo puede editar su propia empresa
    if (
      req.user!.rol === 'empresa' &&
      req.user!.id_empresa !== id
    ) {
      return res.status(403).json({ error: 'No autorizado sobre esta empresa' });
    }

    res.json(await service.actualizar(id, data));
  } catch (e) { next(e); }
};

/* ─────────── Verificación ─────────── */

export const verificar = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = verificarEmpresaSchema.parse(req.body);
    res.json(await service.verificar(Number(req.params.id), data));
  } catch (e) { next(e); }
};

/* ─────────── Cambio de estado ─────────── */

export const cambiarEstado = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = cambiarEstadoEmpresaSchema.parse(req.body);
    res.json(await service.cambiarEstado(Number(req.params.id), data));
  } catch (e) { next(e); }
};