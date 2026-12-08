import { Request, Response, NextFunction } from 'express';
import * as service from './reservas.service';
import {
  createReservaSchema,
  updateReservaContactoSchema,
  cambiarEstadoReservaSchema,
  listReservasQuerySchema,
} from './reservas.schemas';

/* ─────────── Crear ─────────── */

export const crear = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = createReservaSchema.parse(req.body);
    res.status(201).json(await service.crear(data, req.user!.id_usuario));
  } catch (e) { next(e); }
};

/* ─────────── Mis reservas ─────────── */

export const misReservas = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await service.listarMisReservas(req.user!.id_usuario));
  } catch (e) { next(e); }
};

/* ─────────── Por empresa ─────────── */

export const porEmpresa = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filtros = listReservasQuerySchema.parse(req.query);
    if (req.user!.rol === 'empresa' && req.user!.id_empresa === null) {
      return res.status(403).json({ error: 'Usuario sin empresa asignada' });
    }
    const idEmpresa = req.user!.rol === 'superadmin'
      ? Number(req.query.id_empresa) || 0
      : req.user!.id_empresa!;
    if (!idEmpresa) {
      return res.status(400).json({ error: 'Debe indicar id_empresa' });
    }
    res.json(await service.listarPorEmpresa(idEmpresa, filtros));
  } catch (e) { next(e); }
};

/* ─────────── Todas (superadmin) ─────────── */

export const todas = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filtros = listReservasQuerySchema.parse(req.query);
    res.json(await service.listarTodas(filtros));
  } catch (e) { next(e); }
};

/* ─────────── Detalle ─────────── */

export const detalle = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await service.obtener(Number(req.params.id), req.user!));
  } catch (e) { next(e); }
};

/* ─────────── Editar contacto ─────────── */

export const actualizarContacto = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = updateReservaContactoSchema.parse(req.body);
    res.json(await service.actualizarContacto(Number(req.params.id), data, req.user!));
  } catch (e) { next(e); }
};

/* ─────────── Cancelar (viajero) ─────────── */

export const cancelar = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await service.cancelar(Number(req.params.id), req.user!));
  } catch (e) { next(e); }
};

/* ─────────── Cambio de estado (superadmin) ─────────── */

export const cambiarEstado = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = cambiarEstadoReservaSchema.parse(req.body);
    res.json(await service.cambiarEstado(Number(req.params.id), data));
  } catch (e) { next(e); }
};