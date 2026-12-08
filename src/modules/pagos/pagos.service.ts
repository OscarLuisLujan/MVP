import { AppError } from '../../utils/app-error';
import { env } from '../../config/environment';
import * as reservasRepo from '../reservas/reservas.repository';
import * as repo from './pagos.repository';
import type {
  RegistrarAnticipoInput,
  RegistrarReembolsoInput,
  VerificarPagoInput,
  ListPagosQuery,
} from './pagos.schemas';

/* ─────────── Registrar anticipo (normal o reenvío tras rechazo) ─────────── */

export const registrarAnticipo = async (
  data: RegistrarAnticipoInput,
  comprobante: string,
  actor: { id_usuario: number; rol: string }
) => {
  const reserva = await reservasRepo.findById(data.id_reserva);
  if (!reserva) throw new AppError('Reserva no encontrada', 404);

  if (actor.rol !== 'superadmin' && reserva.id_usuario !== actor.id_usuario) {
    throw new AppError('No autorizado sobre esta reserva', 403);
  }

  const estadosPermitidos = ['pendiente_pago', 'pendiente_revision', 'rechazada'];
  if (!estadosPermitidos.includes(reserva.estado)) {
    throw new AppError(
      `No se puede registrar un anticipo en estado '${reserva.estado}'`,
      409
    );
  }

  const anticipoEsperado = +(Number(reserva.precio_total) * env.negocio.anticipoPorcentaje).toFixed(2);
  const montoEnviado = +Number(data.monto).toFixed(2);
  if (Math.abs(montoEnviado - anticipoEsperado) > 0.01) {
    throw new AppError(
      `El anticipo debe ser ${anticipoEsperado.toFixed(2)} (${env.negocio.anticipoPorcentaje * 100} % del total)`,
      400
    );
  }

  // Solo bloquea si hay un anticipo activo (pendiente o verificado).
  // Los rechazados NO bloquean: son justamente los que se están corrigiendo.
  if (await repo.existeAnticipoActivo(data.id_reserva)) {
    throw new AppError('Ya existe un anticipo registrado para esta reserva', 409);
  }

  try {
    return await repo.registrarAnticipo({
      id_reserva: data.id_reserva,
      monto: montoEnviado,
      comprobante,
    });
  } catch (err: any) {
    throw new AppError(err.message || 'No se pudo registrar el anticipo', 400);
  }
};

/* ─────────── Consultas ─────────── */

export const listarPorReserva = async (
  idReserva: number,
  actor: { id_usuario: number; rol: string; id_empresa: number | null }
) => {
  const reserva = await reservasRepo.findById(idReserva);
  if (!reserva) throw new AppError('Reserva no encontrada', 404);

  const detalle = await reservasRepo.getDetalle(idReserva);
  if (!detalle) throw new AppError('Reserva no encontrada', 404);

  const esDueño = detalle.id_usuario === actor.id_usuario;
  const esEmpresa = actor.rol === 'empresa' && detalle.paquete.id_empresa === actor.id_empresa;
  const esSuper = actor.rol === 'superadmin';
  if (!esDueño && !esEmpresa && !esSuper) {
    throw new AppError('No autorizado sobre esta reserva', 403);
  }

  return repo.findByReserva(idReserva);
};

export const listarTodos = async (filtros: ListPagosQuery) => {
  const { items, total } = await repo.findAll({
    estado: filtros.estado,
    id_reserva: filtros.id_reserva,
    page: filtros.page,
    limit: filtros.limit,
  });
  return { items, total, page: filtros.page, limit: filtros.limit };
};

export const obtenerDetalle = async (id: number) => {
  const d = await repo.findDetalle(id);
  if (!d) throw new AppError('Pago no encontrado', 404);
  return d;
};

/**
 * Devuelve el último pago rechazado de una reserva (con su motivo),
 * para que el viajero sepa qué corregir antes de reenviar.
 */
export const obtenerUltimoRechazo = async (
  idReserva: number,
  actor: { id_usuario: number; rol: string }
) => {
  const reserva = await reservasRepo.findById(idReserva);
  if (!reserva) throw new AppError('Reserva no encontrada', 404);
  if (actor.rol !== 'superadmin' && reserva.id_usuario !== actor.id_usuario) {
    throw new AppError('No autorizado sobre esta reserva', 403);
  }
  const rechazo = await repo.findUltimoRechazadoDeReserva(idReserva);
  if (!rechazo) throw new AppError('No hay rechazos registrados para esta reserva', 404);
  return rechazo;
};

/* ─────────── Verificar (superadmin) ─────────── */

export const verificar = async (id: number, data: VerificarPagoInput) => {
  if (!data.aprobado && !data.motivo) {
    throw new AppError('Se requiere un motivo cuando se rechaza un pago', 400);
  }
  try {
    return await repo.verificar(id, data.aprobado, data.motivo ?? null);
  } catch (err: any) {
    const msg = err?.message || 'No se pudo verificar el pago';
    // Errores de estado → 409; resto → 400
    const esConflictoEstado =
        msg.includes('ya está en estado') ||
        msg.includes('No se puede confirmar') ||
        msg.includes('No se puede rechazar') ||
        msg.includes('No se puede verificar');
    throw new AppError(msg, esConflictoEstado ? 409 : 400);
  }
};

/* ─────────── Reembolso (superadmin) ─────────── */

export const registrarReembolso = async (data: RegistrarReembolsoInput) => {
  const reserva = await reservasRepo.findById(data.id_reserva);
  if (!reserva) throw new AppError('Reserva no encontrada', 404);
  if (reserva.estado !== 'cancelada') {
    throw new AppError(
      `Solo se puede registrar reembolso de reservas canceladas (actual: '${reserva.estado}')`,
      409
    );
  }

  const anticipoVerificado = await repo.sumAnticiposVerificados(data.id_reserva);
  if (anticipoVerificado <= 0) {
    throw new AppError('No existe anticipo verificado para esta reserva', 409);
  }

  const reembolsoEsperado = +(
    anticipoVerificado * (1 - env.negocio.penalizacionCancelacion)
  ).toFixed(2);
  const montoEnviado = +Number(data.monto).toFixed(2);

  if (Math.abs(montoEnviado - reembolsoEsperado) > 0.01) {
    throw new AppError(
      `El reembolso debe ser ${reembolsoEsperado.toFixed(2)} (${(1 - env.negocio.penalizacionCancelacion) * 100} % del anticipo verificado)`,
      400
    );
  }

  try {
    return await repo.registrarReembolso({
      id_reserva: data.id_reserva,
      monto: montoEnviado,
      comprobante: data.comprobante ?? null,
    });
  } catch (err: any) {
    throw new AppError(err.message || 'No se pudo registrar el reembolso', 400);
  }
};