import { query } from '../../config/database';
import type { CreateActividadInput, UpdateActividadInput } from './actividades.schemas';

export interface ActividadRow {
  id_actividad: number;
  nombre: string;
  descripcion: string | null;
}

export const findAll = async (): Promise<ActividadRow[]> => {
  const { rows } = await query<ActividadRow>(
    `SELECT id_actividad, nombre, descripcion
     FROM actividades ORDER BY nombre`
  );
  return rows;
};

export const findById = async (id: number): Promise<ActividadRow | null> => {
  const { rows } = await query<ActividadRow>(
    `SELECT id_actividad, nombre, descripcion FROM actividades WHERE id_actividad = $1`,
    [id]
  );
  return rows[0] || null;
};

export const findByNombre = async (nombre: string): Promise<ActividadRow | null> => {
  const { rows } = await query<ActividadRow>(
    `SELECT id_actividad, nombre, descripcion
     FROM actividades WHERE LOWER(nombre) = LOWER($1)`,
    [nombre]
  );
  return rows[0] || null;
};

export const create = async (data: CreateActividadInput): Promise<ActividadRow> => {
  const { rows } = await query<ActividadRow>(
    `INSERT INTO actividades (nombre, descripcion)
     VALUES ($1, $2) RETURNING id_actividad, nombre, descripcion`,
    [data.nombre, data.descripcion ?? null]
  );
  return rows[0];
};

export const update = async (
  id: number,
  data: UpdateActividadInput
): Promise<ActividadRow | null> => {
  const campos: string[] = [];
  const vals: any[] = [];
  let i = 1;

  const asignables: (keyof UpdateActividadInput)[] = ['nombre', 'descripcion'];
  for (const campo of asignables) {
    if (data[campo] !== undefined) {
      campos.push(`${String(campo)} = $${i++}`);
      vals.push(data[campo]);
    }
  }
  if (campos.length === 0) return findById(id);

  const { rows } = await query<ActividadRow>(
    `UPDATE actividades SET ${campos.join(', ')} WHERE id_actividad = $${i}
     RETURNING id_actividad, nombre, descripcion`,
    [...vals, id]
  );
  return rows[0] || null;
};

export const countUsosEnPaquetes = async (id: number): Promise<number> => {
  const { rows } = await query<{ total: number }>(
    `SELECT COUNT(*)::int AS total FROM paquete_actividades WHERE id_actividad = $1`,
    [id]
  );
  return rows[0].total;
};

export const remove = async (id: number): Promise<boolean> => {
  const { rowCount } = await query(`DELETE FROM actividades WHERE id_actividad = $1`, [id]);
  return (rowCount ?? 0) > 0;
};