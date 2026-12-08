import { AppError } from '../../utils/app-error';
import { isForeignKeyViolation } from '../../utils/db-errors';
import * as repo from './actividades.repository';
import type { CreateActividadInput, UpdateActividadInput } from './actividades.schemas';

export const listar = () => repo.findAll();

export const obtener = async (id: number) => {
  const a = await repo.findById(id);
  if (!a) throw new AppError('Actividad no encontrada', 404);
  return a;
};

export const crear = async (data: CreateActividadInput) => {
  const existente = await repo.findByNombre(data.nombre);
  if (existente) throw new AppError('Ya existe una actividad con ese nombre', 409);
  return repo.create(data);
};

export const actualizar = async (id: number, data: UpdateActividadInput) => {
  const actual = await obtener(id);

  if (data.nombre && data.nombre !== actual.nombre) {
    const existente = await repo.findByNombre(data.nombre);
    if (existente && existente.id_actividad !== id) {
      throw new AppError('Ya existe una actividad con ese nombre', 409);
    }
  }

  const upd = await repo.update(id, data);
  if (!upd) throw new AppError('Actividad no encontrada', 404);
  return upd;
};

export const eliminar = async (id: number) => {
  await obtener(id);

  const usos = await repo.countUsosEnPaquetes(id);
  if (usos > 0) {
    throw new AppError(
      `No se puede eliminar: está asociada a ${usos} paquete(s)`,
      409
    );
  }

  try {
    const ok = await repo.remove(id);
    if (!ok) throw new AppError('Actividad no encontrada', 404);
  } catch (err) {
    if (isForeignKeyViolation(err)) {
      throw new AppError('No se puede eliminar: tiene referencias activas', 409);
    }
    throw err;
  }
};