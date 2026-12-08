import { AppError } from '../../utils/app-error';
import { env } from '../../config/environment';
import * as repo from './reservas.repository';
import type {
  CreateReservaInput,
  UpdateReservaContactoInput,
  CambiarEstadoReservaInput,
  ListReservasQuery,
} from './reservas.schemas';

/* ─────────── Helpers ─────────── */

const esFechaFueraDePlazoCancelacion = (fechaSalidaIso: string): boolean => {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const salida = new Date(fechaSalidaIso);
  const limite = new Date(hoy);
  limite.setDate(limite.getDate() + env.negocio.diasLimiteCancelacion);
  return salida < limite;
};

/* ─────────── Crear ─────────── */

export const crear = async (data: CreateReservaInput, idUsuario: number) => {
  try {
    return await repo.crearConCupos(data, idUsuario);
  } catch (err: any) {
    throw new AppError(err.message || 'No se pudo crear la reserva', 400);
  }
};

/* ─────────── Consultas ─────────── */

export const listarMisReservas = async (idUsuario: number) => {
  return repo.findByUsuario(idUsuario);
};

export const listarPorEmpresa = async (
  idEmpresa: number,
  filtros: ListReservasQuery
) => {
  const { items, total } = await repo.findByEmpresa(idEmpresa, {
    estado: filtros.estado,
    id_salida: filtros.id_salida,
    page: filtros.page,
    limit: filtros.limit,
  });
  return { items, total, page: filtros.page, limit: filtros.limit };
};

export const listarTodas = async (filtros: ListReservasQuery) => {
  const { items, total } = await repo.findAll({
    estado: filtros.estado,
    id_salida: filtros.id_salida,
    id_empresa: filtros.id_empresa,
    page: filtros.page,
    limit: filtros.limit,
  });
  return { items, total, page: filtros.page, limit: filtros.limit };
};

export const obtener = async (
  id: number,
  actor: { id_usuario: number; rol: string; id_empresa: number | null }
) => {
  const detalle = await repo.getDetalle(id);
  if (!detalle) throw new AppError('Reserva no encontrada', 404);

  const esDueño = detalle.id_usuario === actor.id_usuario;
  const esEmpresa = actor.rol === 'empresa' && detalle.paquete.id_empresa === actor.id_empresa;
  const esSuper = actor.rol === 'superadmin';

  if (!esDueño && !esEmpresa && !esSuper) {
    throw new AppError('No autorizado sobre esta reserva', 403);
  }
  return detalle;
};

/* ─────────── Actualizar contacto ─────────── */

export const actualizarContacto = async (
  id: number,
  data: UpdateReservaContactoInput,
  actor: { id_usuario: number; rol: string }
) => {
  const reserva = await repo.findById(id);
  if (!reserva) throw new AppError('Reserva no encontrada', 404);

  if (actor.rol !== 'superadmin' && reserva.id_usuario !== actor.id_usuario) {
    throw new AppError('No autorizado sobre esta reserva', 403);
  }

  // Incluye 'rechazada': el viajero corrige contacto mientras reenvía el comprobante
  const estadosEditables = ['pendiente_pago', 'pendiente_revision', 'rechazada'];
  if (!estadosEditables.includes(reserva.estado)) {
    throw new AppError(
      `No se puede editar una reserva en estado '${reserva.estado}'`,
      409
    );
  }

  return repo.updateContacto(id, data);
};

/* ─────────── Cancelar (viajero) ─────────── */

/**
 * Cancelación:
 * - 'rechazada': siempre permitida, sin penalización (no hay anticipo verificado)
 * - 'pendiente_pago' / 'pendiente_revision' / 'confirmada': hasta 7 días antes
 */
export const cancelar = async (
  id: number,
  actor: { id_usuario: number; rol: string }
) => {
  const reserva = await repo.findById(id);
  if (!reserva) throw new AppError('Reserva no encontrada', 404);

  if (actor.rol !== 'superadmin' && reserva.id_usuario !== actor.id_usuario) {
    throw new AppError('No autorizado sobre esta reserva', 403);
  }

  const estadosCancelables = ['pendiente_pago', 'pendiente_revision', 'confirmada', 'rechazada'];
  if (!estadosCancelables.includes(reserva.estado)) {
    throw new AppError(
      `No se puede cancelar una reserva en estado '${reserva.estado}'`,
      409
    );
  }

  // Regla especial: una reserva 'rechazada' se puede cancelar sin importar el plazo,
  // porque no hay anticipo verificado (no hay nada que devolver).
  if (reserva.estado !== 'rechazada') {
    const detalle = await repo.getDetalle(id);
    if (!detalle) throw new AppError('Reserva no encontrada', 404);
    if (esFechaFueraDePlazoCancelacion(detalle.salida.fecha_salida)) {
      throw new AppError(
        `Solo se permite cancelar hasta ${env.negocio.diasLimiteCancelacion} días antes de la salida`,
        409
      );
    }
  }

  return repo.setEstado(id, 'cancelada');
};

/* ─────────── Cambio de estado (superadmin) ─────────── */

export const cambiarEstado = async (
  id: number,
  data: CambiarEstadoReservaInput
) => {
  const reserva = await repo.findById(id);
  if (!reserva) throw new AppError('Reserva no encontrada', 404);

  if (reserva.estado === data.estado) {
    throw new AppError(`La reserva ya está en estado '${data.estado}'`, 409);
  }

  if (
    ['cancelada', 'anulada'].includes(reserva.estado) &&
    !['cancelada', 'anulada'].includes(data.estado)
  ) {
    throw new AppError('No se puede reactivar una reserva cancelada o anulada', 409);
  }

  return repo.setEstado(id, data.estado);
};