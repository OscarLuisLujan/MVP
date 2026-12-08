import { AppError } from '../../utils/app-error';
import * as salidasRepo from '../salidas/salidas.repository';
import * as paquetesRepo from '../paquetes/paquetes.repository';
import * as repo from './horarios.repository';
import type { CreateHorarioInput, UpdateHorarioInput } from './horarios.schemas';

/* ─────────── Helpers ─────────── */

const validarPropiedad = async (
  idSalida: number,
  actor: { id_empresa: number | null; rol: string }
) => {
  const salida = await salidasRepo.findById(idSalida);
  if (!salida) throw new AppError('Salida no encontrada', 404);
  const paquete = await paquetesRepo.findById(salida.id_paquete);
  if (!paquete) throw new AppError('Paquete no encontrado', 404);
  if (actor.rol !== 'superadmin' && paquete.id_empresa !== actor.id_empresa) {
    throw new AppError('No autorizado sobre esta salida', 403);
  }
  return salida;
};

/* ─────────── Consultas ─────────── */

export const listarPorSalida = (idSalida: number) => repo.findBySalida(idSalida);

export const obtener = async (id: number) => {
  const h = await repo.findById(id);
  if (!h) throw new AppError('Horario no encontrado', 404);
  return h;
};

/* ─────────── Crear ─────────── */

export const crear = async (
  data: CreateHorarioInput,
  actor: { id_empresa: number | null; rol: string }
) => {
  const salida = await validarPropiedad(data.id_salida, actor);

  if (salida.estado !== 'programada') {
    throw new AppError('Solo se pueden agregar horarios a salidas en estado programada', 409);
  }

  const pertenece = await repo.actividadPerteneceAlPaqueteDeSalida(
    data.id_paquete_actividad,
    data.id_salida
  );
  if (!pertenece) {
    throw new AppError('La actividad no pertenece al paquete de esta salida', 400);
  }

  const solapa = await repo.existeSolapamiento(
    data.id_salida,
    data.hora_inicio,
    data.hora_fin ?? null
  );
  if (solapa) {
    throw new AppError('El horario se solapa con otro ya programado en esta salida', 409);
  }

  return repo.create(data);
};

/* ─────────── Actualizar ─────────── */

export const actualizar = async (
  id: number,
  data: UpdateHorarioInput,
  actor: { id_empresa: number | null; rol: string }
) => {
  const h = await repo.findById(id);
  if (!h) throw new AppError('Horario no encontrado', 404);
  await validarPropiedad(h.id_salida, actor);

  // Validar solapamiento solo si cambian horas
  if (data.hora_inicio !== undefined || data.hora_fin !== undefined) {
    const horaInicio = data.hora_inicio ?? h.hora_inicio;
    const horaFin = data.hora_fin ?? h.hora_fin;
    const solapa = await repo.existeSolapamiento(h.id_salida, horaInicio, horaFin, id);
    if (solapa) {
      throw new AppError('El horario se solapa con otro ya programado en esta salida', 409);
    }
  }

  const upd = await repo.update(id, data);
  if (!upd) throw new AppError('Horario no encontrado', 404);
  return upd;
};

/* ─────────── Eliminar ─────────── */

export const eliminar = async (
  id: number,
  actor: { id_empresa: number | null; rol: string }
) => {
  const h = await repo.findById(id);
  if (!h) throw new AppError('Horario no encontrado', 404);
  await validarPropiedad(h.id_salida, actor);

  const ok = await repo.remove(id);
  if (!ok) throw new AppError('Horario no encontrado', 404);
};