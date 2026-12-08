import { AppError } from '../../utils/app-error';
import { env } from '../../config/environment';
import * as salidasRepo from '../salidas/salidas.repository';
import * as repo from './liquidaciones.repository';
import type {
  GenerarLiquidacionInput,
  ListLiquidacionesQuery,
} from './liquidaciones.schemas';

/* ─────────── Helpers ─────────── */

const calcularFechaProgramada = (fechaSalidaIso: string): string => {
  const d = new Date(fechaSalidaIso);
  d.setDate(d.getDate() - 1);
  return d.toISOString().split('T')[0];
};

/* ─────────── Generar ─────────── */

export const generar = async (data: GenerarLiquidacionInput) => {
  const salida = await salidasRepo.findById(data.id_salida);
  if (!salida) throw new AppError('Salida no encontrada', 404);
  if (salida.estado === 'cancelada') {
    throw new AppError('No se puede liquidar una salida cancelada', 409);
  }

  const porcentaje = data.porcentaje_comision ?? env.negocio.comisionPlataforma;
  const fechaProgramada = calcularFechaProgramada(salida.fecha_salida);

  try {
    return await repo.generar(data, porcentaje, fechaProgramada);
  } catch (err: any) {
    throw new AppError(err.message || 'No se pudo generar la liquidación', 400);
  }
};

/* ─────────── Consultas ─────────── */

export const listar = async (filtros: ListLiquidacionesQuery) => {
  const { items, total } = await repo.findAll(filtros);
  return { items, total, page: filtros.page, limit: filtros.limit };
};

export const obtener = async (id: number) => {
  const l = await repo.findDetalle(id);
  if (!l) throw new AppError('Liquidación no encontrada', 404);
  return l;
};

/* ─────────── Registrar transferencia ─────────── */

export const transferir = async (id: number, comprobante: string | null) => {
  const liq = await repo.findById(id);
  if (!liq) throw new AppError('Liquidación no encontrada', 404);
  if (liq.estado !== 'programada') {
    throw new AppError(
      `La liquidación está en estado '${liq.estado}' y no se puede transferir`,
      409
    );
  }

  try {
    const upd = await repo.registrarTransferencia(id, comprobante);
    if (!upd) throw new AppError('Liquidación no encontrada', 404);
    return upd;
  } catch (err: any) {
    throw new AppError(err.message || 'No se pudo registrar la transferencia', 400);
  }
};