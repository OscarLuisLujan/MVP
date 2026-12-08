import { query } from '../../config/database';
import type {
  CreateContactoInput,
  UpdateContactoInput,
} from './soporte.schemas';

/* ─────────── Interfaces ─────────── */

export interface ContactoRow {
  id_contacto: number;
  tipo: string;
  valor: string;
  descripcion: string | null;
  activo: boolean;
}

/* ─────────── Consultas ─────────── */

export const findActivos = async (): Promise<ContactoRow[]> => {
  const { rows } = await query<ContactoRow>(
    `SELECT * FROM contactos_soporte
     WHERE activo = TRUE
     ORDER BY tipo, id_contacto`
  );
  return rows;
};

/** Vista completa para el panel del superadmin (incluye inactivos). */
export const findAll = async (): Promise<ContactoRow[]> => {
  const { rows } = await query<ContactoRow>(
    `SELECT * FROM contactos_soporte ORDER BY tipo, id_contacto`
  );
  return rows;
};

export const findById = async (id: number): Promise<ContactoRow | null> => {
  const { rows } = await query<ContactoRow>(
    `SELECT * FROM contactos_soporte WHERE id_contacto = $1`,
    [id]
  );
  return rows[0] || null;
};

export const findByTipoValor = async (
  tipo: string,
  valor: string
): Promise<ContactoRow | null> => {
  const { rows } = await query<ContactoRow>(
    `SELECT * FROM contactos_soporte
     WHERE tipo = $1 AND LOWER(valor) = LOWER($2)`,
    [tipo, valor]
  );
  return rows[0] || null;
};

/* ─────────── Crear ─────────── */

export const create = async (data: CreateContactoInput): Promise<ContactoRow> => {
  const { rows } = await query<ContactoRow>(
    `INSERT INTO contactos_soporte (tipo, valor, descripcion, activo)
     VALUES ($1,$2,$3,TRUE) RETURNING *`,
    [data.tipo, data.valor, data.descripcion ?? null]
  );
  return rows[0];
};

/* ─────────── Actualizar ─────────── */

export const update = async (
  id: number,
  data: UpdateContactoInput
): Promise<ContactoRow | null> => {
  const campos: string[] = [];
  const vals: any[] = [];
  let i = 1;

  const asignables: (keyof UpdateContactoInput)[] = [
    'tipo', 'valor', 'descripcion', 'activo',
  ];
  for (const campo of asignables) {
    if (data[campo] !== undefined) {
      campos.push(`${String(campo)} = $${i++}`);
      vals.push(data[campo]);
    }
  }
  if (campos.length === 0) return findById(id);

  const { rows } = await query<ContactoRow>(
    `UPDATE contactos_soporte SET ${campos.join(', ')}
     WHERE id_contacto = $${i} RETURNING *`,
    [...vals, id]
  );
  return rows[0] || null;
};

/* ─────────── Soft delete ─────────── */

export const desactivar = async (id: number): Promise<ContactoRow | null> => {
  const { rows } = await query<ContactoRow>(
    `UPDATE contactos_soporte SET activo = FALSE
     WHERE id_contacto = $1 RETURNING *`,
    [id]
  );
  return rows[0] || null;
};