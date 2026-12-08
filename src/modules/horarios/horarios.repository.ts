import { query } from '../../config/database';
import type { CreateHorarioInput, UpdateHorarioInput } from './horarios.schemas';

/* ─────────── Interfaces ─────────── */

export interface HorarioRow {
  id_horario: number;
  id_salida: number;
  id_paquete_actividad: number;
  hora_inicio: string;
  hora_fin: string | null;
  observaciones: string | null;
}

export interface HorarioConActividad extends HorarioRow {
  actividad_nombre: string;
  orden_actividad: number;
}

/* ─────────── Consultas ─────────── */

export const findBySalida = async (idSalida: number): Promise<HorarioConActividad[]> => {
  const { rows } = await query<HorarioConActividad>(
    `SELECT h.id_horario, h.id_salida, h.id_paquete_actividad,
            h.hora_inicio::text, h.hora_fin::text, h.observaciones,
            a.nombre       AS actividad_nombre,
            pa.orden       AS orden_actividad
     FROM horarios_actividades h
     JOIN paquete_actividades pa ON pa.id_paquete_actividad = h.id_paquete_actividad
     JOIN actividades a          ON a.id_actividad = pa.id_actividad
     WHERE h.id_salida = $1
     ORDER BY h.hora_inicio, pa.orden`,
    [idSalida]
  );
  return rows;
};

export const findById = async (id: number): Promise<HorarioRow | null> => {
  const { rows } = await query<HorarioRow>(
    `SELECT id_horario, id_salida, id_paquete_actividad,
            hora_inicio::text, hora_fin::text, observaciones
     FROM horarios_actividades
     WHERE id_horario = $1`,
    [id]
  );
  return rows[0] || null;
};

/** Verifica que una actividad pertenezca al mismo paquete que la salida. */
export const actividadPerteneceAlPaqueteDeSalida = async (
  idPaqueteActividad: number,
  idSalida: number
): Promise<boolean> => {
  const { rows } = await query<{ ok: boolean }>(
    `SELECT TRUE AS ok
     FROM paquete_actividades pa
     JOIN salidas_turisticas st ON st.id_paquete = pa.id_paquete
     WHERE pa.id_paquete_actividad = $1 AND st.id_salida = $2`,
    [idPaqueteActividad, idSalida]
  );
  return rows.length > 0;
};

/** Detecta solapamiento de un horario nuevo con otros ya programados en la misma salida. */
export const existeSolapamiento = async (
  idSalida: number,
  horaInicio: string,
  horaFin: string | null,
  excluirId?: number
): Promise<boolean> => {
  if (!horaFin) return false;
  const { rows } = await query<{ total: number }>(
    `SELECT COUNT(*)::int AS total
     FROM horarios_actividades
     WHERE id_salida = $1
       AND ($4::int IS NULL OR id_horario <> $4)
       AND hora_fin IS NOT NULL
       AND (hora_inicio < $3::time AND hora_fin > $2::time)`,
    [idSalida, horaInicio, horaFin, excluirId ?? null]
  );
  return rows[0].total > 0;
};

export const create = async (data: CreateHorarioInput): Promise<HorarioRow> => {
  const { rows } = await query<HorarioRow>(
    `INSERT INTO horarios_actividades
      (id_salida, id_paquete_actividad, hora_inicio, hora_fin, observaciones)
     VALUES ($1,$2,$3,$4,$5)
     RETURNING id_horario, id_salida, id_paquete_actividad,
               hora_inicio::text, hora_fin::text, observaciones`,
    [
      data.id_salida,
      data.id_paquete_actividad,
      data.hora_inicio,
      data.hora_fin ?? null,
      data.observaciones ?? null,
    ]
  );
  return rows[0];
};

export const update = async (
  id: number,
  data: UpdateHorarioInput
): Promise<HorarioRow | null> => {
  const campos: string[] = [];
  const vals: any[] = [];
  let i = 1;

  const asignables: (keyof UpdateHorarioInput)[] = ['hora_inicio', 'hora_fin', 'observaciones'];
  for (const campo of asignables) {
    if (data[campo] !== undefined) {
      campos.push(`${String(campo)} = $${i++}`);
      vals.push(data[campo]);
    }
  }
  if (campos.length === 0) return findById(id);

  const { rows } = await query<HorarioRow>(
    `UPDATE horarios_actividades SET ${campos.join(', ')}
     WHERE id_horario = $${i}
     RETURNING id_horario, id_salida, id_paquete_actividad,
               hora_inicio::text, hora_fin::text, observaciones`,
    [...vals, id]
  );
  return rows[0] || null;
};

export const remove = async (id: number): Promise<boolean> => {
  const { rowCount } = await query(
    `DELETE FROM horarios_actividades WHERE id_horario = $1`,
    [id]
  );
  return (rowCount ?? 0) > 0;
};

/**
 * Cuenta los horarios de una actividad que pertenecen a salidas futuras
 * (fecha_salida >= hoy) o en curso. Se usa para bloquear la eliminación
 * de una actividad de paquete cuando ya tiene itinerario programado.
 */
export const countHorariosEnSalidasFuturas = async (
  idPaqueteActividad: number
): Promise<number> => {
  const { rows } = await query<{ total: number }>(
    `SELECT COUNT(*)::int AS total
     FROM horarios_actividades h
     JOIN salidas_turisticas st ON st.id_salida = h.id_salida
     WHERE h.id_paquete_actividad = $1
       AND st.fecha_salida >= CURRENT_DATE`,
    [idPaqueteActividad]
  );
  return rows[0].total;
};

/**
 * Devuelve las actividades del paquete que tienen al menos un horario
 * en salidas futuras, junto con el conteo. Se usa para mensajes de error
 * detallados al usuario.
 */
export const findActividadesConHorariosFuturos = async (
  idPaquete: number
): Promise<Array<{ id_paquete_actividad: number; id_actividad: number; nombre: string; horarios: number }>> => {
  const { rows } = await query<{
    id_paquete_actividad: number;
    id_actividad: number;
    nombre: string;
    horarios: number;
  }>(
    `SELECT pa.id_paquete_actividad,
            pa.id_actividad,
            a.nombre,
            COUNT(h.id_horario)::int AS horarios
     FROM paquete_actividades pa
     JOIN actividades a          ON a.id_actividad = pa.id_actividad
     JOIN horarios_actividades h ON h.id_paquete_actividad = pa.id_paquete_actividad
     JOIN salidas_turisticas st  ON st.id_salida = h.id_salida
     WHERE pa.id_paquete = $1
       AND st.fecha_salida >= CURRENT_DATE
     GROUP BY pa.id_paquete_actividad, pa.id_actividad, a.nombre
     ORDER BY a.nombre`,
    [idPaquete]
  );
  return rows;
};