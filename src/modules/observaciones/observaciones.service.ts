import { AppError } from '../../utils/app-error';
import { isUniqueViolation } from '../../utils/db-errors';
import * as reservasRepo from '../reservas/reservas.repository';
import * as repo from './observaciones.repository';
import type {
  CreateObservacionInput,
  UpdateObservacionInput,
  ListObservacionesQuery,
} from './observaciones.schemas';

/* ─────────── Helpers ─────────── */

const validarPropiedadReserva = async (
  idReserva: number,
  actor: { id_usuario: number; rol: string }
) => {
  const reserva = await reservasRepo.findById(idReserva);
  if (!reserva) throw new AppError('Reserva no encontrada', 404);
  if (actor.rol !== 'superadmin' && reserva.id_usuario !== actor.id_usuario) {
    throw new AppError('No autorizado sobre esta reserva', 403);
  }
  return reserva;
};

/**
 * Verifica que la experiencia esté completada:
 * la reserva debe estar `confirmada` y la fecha de salida ya pasó.
 */
const validarExperienciaCompletada = async (idReserva: number) => {
  const detalle = await reservasRepo.getDetalle(idReserva);
  if (!detalle) throw new AppError('Reserva no encontrada', 404);

  if (detalle.estado !== 'confirmada') {
    throw new AppError(
      'Solo se pueden valorar reservas confirmadas',
      409
    );
  }

  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const salida = new Date(detalle.salida.fecha_salida);
  if (salida >= hoy) {
    throw new AppError(
      'Solo se pueden valorar experiencias ya finalizadas',
      409
    );
  }

  return detalle;
};

/* ─────────── Crear ─────────── */

export const crear = async (
  data: CreateObservacionInput,
  actor: { id_usuario: number; rol: string }
) => {
  const reserva = await validarPropiedadReserva(data.id_reserva, actor);

  if (actor.rol !== 'superadmin' && reserva.id_usuario !== actor.id_usuario) {
    throw new AppError('No autorizado sobre esta reserva', 403);
  }

  await validarExperienciaCompletada(data.id_reserva);

  if (await repo.findByReserva(data.id_reserva)) {
    throw new AppError('Ya existe una observación para esta reserva', 409);
  }

  try {
    return await repo.create(data);
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw new AppError('Ya existe una observación para esta reserva', 409);
    }
    throw err;
  }
};

/* ─────────── Editar ─────────── */

export const actualizar = async (
  id: number,
  data: UpdateObservacionInput,
  actor: { id_usuario: number; rol: string }
) => {
  const obs = await repo.findById(id);
  if (!obs) throw new AppError('Observación no encontrada', 404);

  const reserva = await reservasRepo.findById(obs.id_reserva);
  if (!reserva) throw new AppError('Reserva no encontrada', 404);

  if (actor.rol !== 'superadmin' && reserva.id_usuario !== actor.id_usuario) {
    throw new AppError('No autorizado sobre esta observación', 403);
  }

  const upd = await repo.update(id, data);
  if (!upd) throw new AppError('Observación no encontrada', 404);
  return upd;
};

/* ─────────── Consultas ─────────── */

export const listarPorPaquete = (
  idPaquete: number,
  filtros: ListObservacionesQuery
) => repo.findByPaquete(idPaquete, filtros.page, filtros.limit);

export const obtenerPorReserva = async (
  idReserva: number,
  actor: { id_usuario: number; rol: string }
) => {
  await validarPropiedadReserva(idReserva, actor);
  const obs = await repo.findByReserva(idReserva);
  if (!obs) throw new AppError('Observación no encontrada para esta reserva', 404);
  return obs;
};

/* ─────────── Eliminar (superadmin) ─────────── */

export const eliminar = async (id: number) => {
  const obs = await repo.findById(id);
  if (!obs) throw new AppError('Observación no encontrada', 404);
  const ok = await repo.remove(id);
  if (!ok) throw new AppError('Observación no encontrada', 404);
};