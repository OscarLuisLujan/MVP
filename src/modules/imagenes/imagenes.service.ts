import fs from 'fs/promises';
import path from 'path';
import { AppError } from '../../utils/app-error';
import * as paquetesRepo from '../paquetes/paquetes.repository';
import * as repo from './imagenes.repository';
import type { UpdateImagenInput } from './imagenes.schemas';

const MAX_IMAGENES_POR_PAQUETE = 10;

const validarPropiedad = async (
  idPaquete: number,
  actor: { id_empresa: number | null; rol: string }
) => {
  const paquete = await paquetesRepo.findById(idPaquete);
  if (!paquete) throw new AppError('Paquete no encontrado', 404);
  if (actor.rol !== 'superadmin' && paquete.id_empresa !== actor.id_empresa) {
    throw new AppError('No autorizado sobre este paquete', 403);
  }
  return paquete;
};

export const listarPorPaquete = (idPaquete: number) => repo.findByPaquete(idPaquete);

export const subir = async (
  idPaquete: number,
  archivos: Express.Multer.File[],
  esPortada: boolean,
  descripcion: string | undefined,
  actor: { id_empresa: number | null; rol: string }
) => {
  await validarPropiedad(idPaquete, actor);

  if (!archivos || archivos.length === 0) {
    throw new AppError('Debe adjuntar al menos una imagen', 400);
  }

  const actuales = await repo.countByPaquete(idPaquete);
  if (actuales + archivos.length > MAX_IMAGENES_POR_PAQUETE) {
    throw new AppError(
      `Cada paquete admite hasta ${MAX_IMAGENES_POR_PAQUETE} imágenes (actuales: ${actuales})`,
      409
    );
  }

  const rutas = archivos.map((a) => ({
    ruta: path.relative(process.cwd(), a.path).split(path.sep).join('/'),
    descripcion,
  }));

  return repo.createMany(idPaquete, rutas, esPortada);
};

export const actualizar = async (
  id: number,
  data: UpdateImagenInput,
  actor: { id_empresa: number | null; rol: string }
) => {
  const img = await repo.findById(id);
  if (!img) throw new AppError('Imagen no encontrada', 404);
  await validarPropiedad(img.id_paquete, actor);

  if (data.es_portada === true) {
    return repo.setPortada(id);
  }
  const upd = await repo.update(id, { descripcion: data.descripcion });
  if (!upd) throw new AppError('Imagen no encontrada', 404);
  return upd;
};

export const eliminar = async (
  id: number,
  actor: { id_empresa: number | null; rol: string }
) => {
  const img = await repo.findById(id);
  if (!img) throw new AppError('Imagen no encontrada', 404);
  await validarPropiedad(img.id_paquete, actor);

  const ok = await repo.remove(id);
  if (!ok) throw new AppError('Imagen no encontrada', 404);

  // Borrado físico best-effort del archivo en disco
  try {
    await fs.unlink(path.resolve(img.ruta_imagen));
  } catch {
    /* si no existe o no se puede borrar, no rompemos la operación */
  }
};