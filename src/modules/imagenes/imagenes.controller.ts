import { Request, Response, NextFunction } from 'express';
import * as service from './imagenes.service';
import { updateImagenSchema, uploadImagenesSchema } from './imagenes.schemas';

export const listar = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await service.listarPorPaquete(Number(req.params.idPaquete)));
  } catch (e) { next(e); }
};

export const subir = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = uploadImagenesSchema.parse(req.body);
    const archivos = (req.files as Express.Multer.File[]) ?? [];
    res.status(201).json(
      await service.subir(
        Number(req.params.idPaquete),
        archivos,
        !!data.es_portada,
        data.descripcion,
        req.user!
      )
    );
  } catch (e) { next(e); }
};

export const actualizar = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = updateImagenSchema.parse(req.body);
    res.json(await service.actualizar(Number(req.params.id), data, req.user!));
  } catch (e) { next(e); }
};

export const eliminar = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await service.eliminar(Number(req.params.id), req.user!);
    res.status(204).send();
  } catch (e) { next(e); }
};