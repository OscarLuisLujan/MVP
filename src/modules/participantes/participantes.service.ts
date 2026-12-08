import { AppError } from '../../utils/app-error';
import * as reservasRepo from '../reservas/reservas.repository';
import * as repo from './participantes.repository';
import type {
  CreateParticipanteInput,
  UpdateParticipanteInput,
} from './participantes.schemas';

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

/* ─────────── Consultas ─────────── */

export const listarPorReserva = async (
  idReserva: number,
  actor: { id_usuario: number; rol: string }
) => {
  await validarPropiedadReserva(idReserva, actor);
  return repo.findByReserva(idReserva);
};

/* ─────────── Crear ─────────── */

export const crear = async (
  data: CreateParticipanteInput,
  actor: { id_usuario: number; rol: string }
) => {
  await validarPropiedadReserva(data.id_reserva, actor);
  try {
    return await repo.create(data);
  } catch (err: any) {
    throw new AppError(err.message || 'No se pudo agregar el participante', 400);
  }
};

/* ─────────── Actualizar ─────────── */

export const actualizar = async (
  id: number,
  data: UpdateParticipanteInput,
  actor: { id_usuario: number; rol: string }
) => {
  const p = await repo.findById(id);
  if (!p) throw new AppError('Participante no encontrado', 404);
  await validarPropiedadReserva(p.id_reserva, actor);

  const reserva = await reservasRepo.findById(p.id_reserva);
  if (!reserva) throw new AppError('Reserva no encontrada', 404);
  if (!['pendiente_pago', 'pendiente_revision'].includes(reserva.estado)) {
    throw new AppError(
      `No se puede editar un participante en una reserva '${reserva.estado}'`,
      409
    );
  }

  const upd = await repo.update(id, data);
  if (!upd) throw new AppError('Participante no encontrado', 404);
  return upd;
};

/* ─────────── Eliminar ─────────── */

export const eliminar = async (
  id: number,
  actor: { id_usuario: number; rol: string }
) => {
  const p = await repo.findById(id);
  if (!p) throw new AppError('Participante no encontrado', 404);
  await validarPropiedadReserva(p.id_reserva, actor);

  try {
    const ok = await repo.remove(id);
    if (!ok) throw new AppError('Participante no encontrado', 404);
  } catch (err: any) {
    throw new AppError(err.message || 'No se pudo eliminar el participante', 400);
  }
};