import { AppError } from '../../utils/app-error';
import { isCheckViolation, isForeignKeyViolation } from '../../utils/db-errors';
import * as paquetesRepo from '../paquetes/paquetes.repository';
import * as repo from './salidas.repository';
import type {
  CreateSalidaInput,
  UpdateSalidaInput,
  CambiarEstadoSalidaInput,
  ListSalidasQuery,
} from './salidas.schemas';

/* ─────────── Helpers ─────────── */

const validarPropiedadPaquete = async (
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

const validarPropiedadSalida = async (
  idSalida: number,
  actor: { id_empresa: number | null; rol: string }
) => {
  const salida = await repo.findById(idSalida);
  if (!salida) throw new AppError('Salida no encontrada', 404);
  await validarPropiedadPaquete(salida.id_paquete, actor);
  return salida;
};

const esFechaPasada = (fechaIso: string): boolean => {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  return new Date(fechaIso) < hoy;
};

/* ─────────── Consultas ─────────── */

export const listarPorPaquete = (
  idPaquete: number,
  filtros: ListSalidasQuery
) => {
  return repo.findByPaquete(idPaquete, {
    desde: filtros.desde,
    hasta: filtros.hasta,
    estado: filtros.estado,
    soloDisponibles: filtros.solo_disponibles === 'true',
  });
};

export const obtener = async (id: number) => {
  const s = await repo.findById(id);

  if (!s) {
    throw new AppError('Salida no encontrada', 404);
  }

  // Obtener la fecha actual en formato YYYY-MM-DD (hora local).
  const hoy = new Date();
  const fechaHoy = [
    hoy.getFullYear(),
    String(hoy.getMonth() + 1).padStart(2, '0'),
    String(hoy.getDate()).padStart(2, '0'),
  ].join('-');

  // No mostrar salidas pasadas o que no estén programadas.
  if (s.fecha_salida < fechaHoy || s.estado !== 'programada') {
    throw new AppError('Salida no encontrada', 404);
  }

  // Comprobar que el paquete esté publicado y aprobado.
  const paquete = await paquetesRepo.findById(s.id_paquete);

  if (
    !paquete ||
    paquete.estado !== 'activo' ||
    paquete.estado_aprobacion !== 'aprobado'
  ) {
    throw new AppError('Salida no encontrada', 404);
  }

  return s;
};

/* ─────────── Crear ─────────── */

export const crear = async (
  data: CreateSalidaInput,
  actor: { id_empresa: number | null; rol: string }
) => {
  const paquete = await validarPropiedadPaquete(data.id_paquete, actor);

  if (paquete.estado_aprobacion !== 'aprobado' || paquete.estado !== 'activo') {
    throw new AppError('Solo se pueden programar salidas de paquetes aprobados y activos', 409);
  }
  if (esFechaPasada(data.fecha_salida)) {
    throw new AppError('No se puede programar una salida en una fecha pasada', 400);
  }

  try {
    return await repo.create(data);
  } catch (err) {
    if (isForeignKeyViolation(err)) {
      throw new AppError('Paquete no válido', 400);
    }
    if (isCheckViolation(err)) {
      throw new AppError('Datos de la salida no cumplen las restricciones', 400);
    }
    throw err;
  }
};

/* ─────────── Actualizar ─────────── */

export const actualizar = async (
  id: number,
  data: UpdateSalidaInput,
  actor: { id_empresa: number | null; rol: string }
) => {
  const salida = await validarPropiedadSalida(id, actor);

  if (salida.estado !== 'programada') {
    throw new AppError('Solo se pueden editar salidas en estado programada', 409);
  }

  // No permitir fecha pasada
  if (data.fecha_salida && esFechaPasada(data.fecha_salida)) {
    throw new AppError('No se puede mover una salida a una fecha pasada', 400);
  }

  // No reducir capacidad por debajo de lo vendido
  if (data.capacidad_maxima !== undefined) {
    const ocupados = await repo.countParticipantesActivos(id);
    if (data.capacidad_maxima < ocupados) {
      throw new AppError(
        `La capacidad no puede ser menor a los cupos ya vendidos (${ocupados})`,
        409
      );
    }
  }

  // No cambiar fecha de una salida con reservas activas
  if (data.fecha_salida && data.fecha_salida !== salida.fecha_salida) {
    const reservasActivas = await repo.countReservasActivas(id);
    if (reservasActivas > 0) {
      throw new AppError(
        'No se puede cambiar la fecha de una salida con reservas activas',
        409
      );
    }
  }

  const upd = await repo.update(id, data);
  if (!upd) throw new AppError('Salida no encontrada', 404);
  return repo.findById(id);
};

/* ─────────── Cambio de estado ─────────── */

export const cambiarEstado = async (
  id: number,
  data: CambiarEstadoSalidaInput,
  actor: { id_empresa: number | null; rol: string }
) => {
  const salida = await validarPropiedadSalida(id, actor);

  if (salida.estado === data.estado) {
    throw new AppError(`La salida ya está en estado '${data.estado}'`, 409);
  }
  if (salida.estado === 'finalizada' && data.estado !== 'finalizada') {
    throw new AppError('No se puede reabrir una salida finalizada', 409);
  }

  const upd = await repo.setEstado(id, data.estado);
  return upd;
};

/* ─────────── Eliminar ─────────── */

export const eliminar = async (
  id: number,
  actor: { id_empresa: number | null; rol: string }
) => {
  await validarPropiedadSalida(id, actor);

  const reservas = await repo.countReservasActivas(id);
  if (reservas > 0) {
    throw new AppError(
      `No se puede eliminar: la salida tiene ${reservas} reserva(s) activa(s). Cámbiela a 'cancelada'.`,
      409
    );
  }

  const ok = await repo.remove(id);
  if (!ok) throw new AppError('Salida no encontrada', 404);
};