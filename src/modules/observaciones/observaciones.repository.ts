import { query } from '../../config/database';
import type {
  CreateObservacionInput,
  UpdateObservacionInput,
} from './observaciones.schemas';

/* ─────────── Interfaces ─────────── */

export interface ObservacionRow {
  id_observacion: number;
  id_reserva: number;
  calificacion: number;
  comentario: string | null;
  fecha_publicacion: Date;
}

/** Vista pública: sin datos personales del viajero. */
export interface ObservacionPublica {
  id_observacion: number;
  calificacion: number;
  comentario: string | null;
  fecha_publicacion: Date;
  autor: string; // "Nombre A." con apellido abreviado
}

/* ─────────── Consultas ─────────── */

export const findById = async (id: number): Promise<ObservacionRow | null> => {
  const { rows } = await query<ObservacionRow>(
    `SELECT * FROM observaciones_reserva WHERE id_observacion = $1`,
    [id]
  );
  return rows[0] || null;
};

export const findByReserva = async (idReserva: number): Promise<ObservacionRow | null> => {
  const { rows } = await query<ObservacionRow>(
    `SELECT * FROM observaciones_reserva WHERE id_reserva = $1`,
    [idReserva]
  );
  return rows[0] || null;
};

/**
 * Listado público por paquete: solo nombre + inicial del apellido.
 * Devuelve además el promedio y total.
 */
export const findByPaquete = async (
  idPaquete: number,
  page: number,
  limit: number
): Promise<{
  items: ObservacionPublica[];
  total: number;
  promedio: number | null;
}> => {
  const totalRes = await query<{ total: number; promedio: string | null }>(
    `SELECT COUNT(*)::int AS total,
            AVG(o.calificacion)::text AS promedio
     FROM observaciones_reserva o
     JOIN reservas r             ON r.id_reserva = o.id_reserva
     JOIN salidas_turisticas st  ON st.id_salida = r.id_salida
     WHERE st.id_paquete = $1`,
    [idPaquete]
  );

  const offset = (page - 1) * limit;
  const { rows } = await query<ObservacionPublica>(
    `SELECT o.id_observacion,
            o.calificacion,
            o.comentario,
            o.fecha_publicacion,
            (u.nombres || ' ' || LEFT(u.apellidos, 1) || '.') AS autor
     FROM observaciones_reserva o
     JOIN reservas r             ON r.id_reserva = o.id_reserva
     JOIN salidas_turisticas st  ON st.id_salida = r.id_salida
     JOIN usuarios u             ON u.id_usuario = r.id_usuario
     WHERE st.id_paquete = $1
     ORDER BY o.fecha_publicacion DESC
     LIMIT $2 OFFSET $3`,
    [idPaquete, limit, offset]
  );

  return {
    items: rows,
    total: totalRes.rows[0].total,
    promedio:
      totalRes.rows[0].promedio !== null
        ? +Number(totalRes.rows[0].promedio).toFixed(2)
        : null,
  };
};

/* ─────────── Crear ─────────── */

export const create = async (data: CreateObservacionInput): Promise<ObservacionRow> => {
  const { rows } = await query<ObservacionRow>(
    `INSERT INTO observaciones_reserva (id_reserva, calificacion, comentario)
     VALUES ($1,$2,$3) RETURNING *`,
    [data.id_reserva, data.calificacion, data.comentario ?? null]
  );
  return rows[0];
};

/* ─────────── Actualizar ─────────── */

export const update = async (
  id: number,
  data: UpdateObservacionInput
): Promise<ObservacionRow | null> => {
  const campos: string[] = [];
  const vals: any[] = [];
  let i = 1;

  const asignables: (keyof UpdateObservacionInput)[] = ['calificacion', 'comentario'];
  for (const campo of asignables) {
    if (data[campo] !== undefined) {
      campos.push(`${String(campo)} = $${i++}`);
      vals.push(data[campo]);
    }
  }
  if (campos.length === 0) return findById(id);

  const { rows } = await query<ObservacionRow>(
    `UPDATE observaciones_reserva SET ${campos.join(', ')}
     WHERE id_observacion = $${i} RETURNING *`,
    [...vals, id]
  );
  return rows[0] || null;
};

/* ─────────── Eliminar (moderación) ─────────── */

export const remove = async (id: number): Promise<boolean> => {
  const { rowCount } = await query(
    `DELETE FROM observaciones_reserva WHERE id_observacion = $1`,
    [id]
  );
  return (rowCount ?? 0) > 0;
};