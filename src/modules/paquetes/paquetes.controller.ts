import { Request, Response, NextFunction } from 'express';
import * as service from './paquetes.service';
import * as horariosRepo from '../horarios/horarios.repository';
import {
  createPaqueteSchema,
  updatePaqueteSchema,
  aprobarPaqueteSchema,
  listPaquetesQuerySchema,
  listMisPaquetesQuerySchema,
} from './paquetes.schemas';


/* ─────────── Catálogo público ─────────── */



export const listar = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filtros = listPaquetesQuerySchema.parse(req.query);
    res.json(await service.listarCatalogo(filtros));
  } catch (e) { next(e); }
};

export const detalle = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await service.detallePublico(Number(req.params.id)));
  } catch (e) { next(e); }
};

export const porCodigo = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await service.detallePorCodigo(req.params.codigo));
  } catch (e) { next(e); }
};

/* ─────────── Panel de empresa ─────────── */

export const misPaquetes = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filtros = listMisPaquetesQuerySchema.parse(req.query);
    if (req.user!.rol === 'empresa' && req.user!.id_empresa === null) {
      return res.status(403).json({ error: 'Usuario sin empresa asignada' });
    }
    const idEmpresa = req.user!.rol === 'superadmin'
      ? Number(req.query.id_empresa) || 0
      : req.user!.id_empresa!;
    if (!idEmpresa) {
      return res.status(400).json({ error: 'Debe indicar id_empresa' });
    }
    res.json(await service.listarMisPaquetes(idEmpresa, filtros));
  } catch (e) { next(e); }
};

export const detallePrivado = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await service.detallePrivado(Number(req.params.id), req.user!));
  } catch (e) { next(e); }
};

/* ─────────── Crear ─────────── */

export const crear = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = createPaqueteSchema.parse(req.body);
    const idEmpresa = req.user!.rol === 'superadmin'
      ? Number(req.body.id_empresa) || null
      : req.user!.id_empresa;
    res.status(201).json(await service.crear(data, idEmpresa));
  } catch (e) { next(e); }
};

/* ─────────── Editar ─────────── */

export const actualizar = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = updatePaqueteSchema.parse(req.body);
    res.json(await service.actualizar(Number(req.params.id), data, req.user!));
  } catch (e) { next(e); }
};

/* ─────────── Enviar a aprobación ─────────── */

export const enviarAprobacion = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await service.enviarAprobacion(Number(req.params.id), req.user!));
  } catch (e) { next(e); }
};

/* ─────────── Aprobar/rechazar (superadmin) ─────────── */

export const resolverAprobacion = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = aprobarPaqueteSchema.parse(req.body);
    res.json(await service.resolverAprobacion(Number(req.params.id), data, req.user!.id_usuario));
  } catch (e) { next(e); }
};

export const pendientes = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await service.listarPendientesAprobacion());
  } catch (e) { next(e); }
};

/* ─────────── Archivar ─────────── */

export const archivar = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await service.archivar(Number(req.params.id), req.user!));
  } catch (e) { next(e); }
};


export const actividadesConHorarios = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    res.json(
      await service.listarActividadesConHorarios(Number(req.params.id), req.user!)
    );
  } catch (e) { next(e); }
};