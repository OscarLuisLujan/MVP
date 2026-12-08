import { Request, Response, NextFunction } from 'express';
import * as service from './ubicaciones.service';
import {
  createDepartamentoSchema,
  updateDepartamentoSchema,
  createMunicipioSchema,
  updateMunicipioSchema,
  listMunicipiosQuerySchema,
} from './ubicaciones.schemas';

/* ─────────── Departamentos ─────────── */

export const listarDepartamentos = async (
  _req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    res.json(await service.listarDepartamentos());
  } catch (e) { next(e); }
};

export const obtenerDepartamento = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    res.json(await service.obtenerDepartamento(Number(req.params.id)));
  } catch (e) { next(e); }
};

export const crearDepartamento = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const data = createDepartamentoSchema.parse(req.body);
    res.status(201).json(await service.crearDepartamento(data));
  } catch (e) { next(e); }
};

export const actualizarDepartamento = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const data = updateDepartamentoSchema.parse(req.body);
    res.json(await service.actualizarDepartamento(Number(req.params.id), data));
  } catch (e) { next(e); }
};

export const eliminarDepartamento = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    await service.eliminarDepartamento(Number(req.params.id));
    res.status(204).send();
  } catch (e) { next(e); }
};

/* ─────────── Municipios ─────────── */

export const listarMunicipios = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const filtros = listMunicipiosQuerySchema.parse(req.query);
    res.json(await service.listarMunicipios(filtros));
  } catch (e) { next(e); }
};

export const obtenerMunicipio = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    res.json(await service.obtenerMunicipio(Number(req.params.id)));
  } catch (e) { next(e); }
};

export const crearMunicipio = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const data = createMunicipioSchema.parse(req.body);
    res.status(201).json(await service.crearMunicipio(data));
  } catch (e) { next(e); }
};

export const actualizarMunicipio = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const data = updateMunicipioSchema.parse(req.body);
    res.json(await service.actualizarMunicipio(Number(req.params.id), data));
  } catch (e) { next(e); }
};

export const eliminarMunicipio = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    await service.eliminarMunicipio(Number(req.params.id));
    res.status(204).send();
  } catch (e) { next(e); }
};