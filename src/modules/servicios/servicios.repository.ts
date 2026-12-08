import { query } from '../../config/database';
import type { CreateServicioInput, UpdateServicioInput } from './servicios.schemas';

export interface ServicioRow {
  id_servicio: number;
  nombre: string;
  descripcion: string | null;
}

export const findAll = async (): Promise<ServicioRow[]> => {
  const { rows } = await query<ServicioRow>(
    `SELECT id_servicio, nombre, descripcion
     FROM servicios ORDER BY nombre`
  );
  return rows;
};

export const findById = async (id: number): Promise<ServicioRow | null> => {
  const { rows } = await query<ServicioRow>(
    `SELECT id_servicio, nombre, descripcion FROM servicios WHERE id_servicio = $1`,
    [id]
  );
  return rows[0] || null;
};

export const findByNombre = async (nombre: string): Promise<ServicioRow | null> => {
  const { rows } = await query<ServicioRow>(
    `SELECT id_servicio, nombre, descripcion
     FROM servicios WHERE LOWER(nombre) = LOWER($1)`,
    [nombre]
  );
  return rows[0] || null;
};

export const create = async (data: CreateServicioInput): Promise<ServicioRow> => {
  const { rows } = await query<ServicioRow>(
    `INSERT INTO servicios (nombre, descripcion)
     VALUES ($1, $2) RETURNING id_servicio, nombre, descripcion`,
    [data.nombre, data.descripcion ?? null]
  );
  return rows[0];
};

export const update = async (
  id: number,
  data: UpdateServicioInput
): Promise<ServicioRow | null> => {
  const campos: string[] = [];
  const vals: any[] = [];
  let i = 1;

  const asignables: (keyof UpdateServicioInput)[] = ['nombre', 'descripcion'];
  for (const campo of asignables) {
    if (data[campo] !== undefined) {
      campos.push(`${String(campo)} = $${i++}`);
      vals.push(data[campo]);
    }
  }
  if (campos.length === 0) return findById(id);

  const { rows } = await query<ServicioRow>(
    `UPDATE servicios SET ${campos.join(', ')} WHERE id_servicio = $${i}
     RETURNING id_servicio, nombre, descripcion`,
    [...vals, id]
  );
  return rows[0] || null;
};

export const countUsosEnPaquetes = async (id: number): Promise<number> => {
  const { rows } = await query<{ total: number }>(
    `SELECT COUNT(*)::int AS total FROM paquete_servicios WHERE id_servicio = $1`,
    [id]
  );
  return rows[0].total;
};

export const remove = async (id: number): Promise<boolean> => {
  const { rowCount } = await query(`DELETE FROM servicios WHERE id_servicio = $1`, [id]);
  return (rowCount ?? 0) > 0;
};