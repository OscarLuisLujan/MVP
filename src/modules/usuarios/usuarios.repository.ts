import { query } from '../../config/database';

/* ─────────── Interfaces ─────────── */

export interface UsuarioRow {
  id_usuario: number;
  id_rol: number;
  id_empresa: number | null;
  nombres: string;
  apellidos: string;
  correo: string;
  password_hash: string;
  telefono: string | null;
  estado: string;
  fecha_registro: Date;
  rol: string;
  empresa_nombre?: string | null;
}

export interface UsuarioPublico {
  id_usuario: number;
  nombres: string;
  apellidos: string;
  correo: string;
  telefono: string | null;
  estado: string;
  rol: string;
  id_empresa: number | null;
  empresa_nombre?: string | null;
  fecha_registro: Date;
}

/** Elimina password_hash y datos internos antes de exponer. */
export const toPublico = (u: UsuarioRow): UsuarioPublico => ({
  id_usuario: u.id_usuario,
  nombres: u.nombres,
  apellidos: u.apellidos,
  correo: u.correo,
  telefono: u.telefono,
  estado: u.estado,
  rol: u.rol,
  id_empresa: u.id_empresa,
  empresa_nombre: u.empresa_nombre ?? null,
  fecha_registro: u.fecha_registro,
});

/* ─────────── Consultas ─────────── */

const BASE_SELECT = `
  SELECT u.*, r.nombre AS rol, e.nombre_comercial AS empresa_nombre
  FROM usuarios u
  JOIN roles r ON r.id_rol = u.id_rol
  LEFT JOIN empresas e ON e.id_empresa = u.id_empresa
`;

export const findAll = async (filtros: {
  rol?: string;
  id_empresa?: number;
  estado?: string;
  q?: string;
}): Promise<UsuarioPublico[]> => {
  const cond: string[] = [];
  const vals: any[] = [];
  let i = 1;

  if (filtros.rol) {
    cond.push(`r.nombre = $${i++}`);
    vals.push(filtros.rol);
  }
  if (filtros.id_empresa) {
    cond.push(`u.id_empresa = $${i++}`);
    vals.push(filtros.id_empresa);
  }
  if (filtros.estado) {
    cond.push(`u.estado = $${i++}`);
    vals.push(filtros.estado);
  }
  if (filtros.q) {
    cond.push(`(u.nombres ILIKE $${i} OR u.apellidos ILIKE $${i} OR u.correo ILIKE $${i})`);
    vals.push(`%${filtros.q}%`);
    i++;
  }

  const where = cond.length ? `WHERE ${cond.join(' AND ')}` : '';
  const { rows } = await query<UsuarioRow>(
    `${BASE_SELECT} ${where} ORDER BY u.fecha_registro DESC`,
    vals
  );
  return rows.map(toPublico);
};

export const findById = async (id: number): Promise<UsuarioRow | null> => {
  const { rows } = await query<UsuarioRow>(
    `${BASE_SELECT} WHERE u.id_usuario = $1`,
    [id]
  );
  return rows[0] || null;
};

export const findByCorreo = async (correo: string): Promise<UsuarioRow | null> => {
  const { rows } = await query<UsuarioRow>(
    `${BASE_SELECT} WHERE u.correo = $1`,
    [correo]
  );
  return rows[0] || null;
};

export const getRoleIdByName = async (nombre: string): Promise<number | null> => {
  const { rows } = await query<{ id_rol: number }>(
    `SELECT id_rol FROM roles WHERE nombre = $1`,
    [nombre]
  );
  return rows[0]?.id_rol ?? null;
};

/* ─────────── Creación ─────────── */

export const createUsuarioEmpresa = async (data: {
  id_empresa: number;
  nombres: string;
  apellidos: string;
  correo: string;
  password_hash: string;
  telefono?: string;
}): Promise<UsuarioRow> => {
  const idRol = await getRoleIdByName('empresa');
  if (!idRol) throw new Error("Rol 'empresa' no existe");

  const { rows } = await query<UsuarioRow>(
    `INSERT INTO usuarios (id_rol, id_empresa, nombres, apellidos, correo, password_hash, telefono)
     VALUES ($1,$2,$3,$4,$5,$6,$7)
     RETURNING *`,
    [
      idRol,
      data.id_empresa,
      data.nombres,
      data.apellidos,
      data.correo,
      data.password_hash,
      data.telefono ?? null,
    ]
  );
  // Re-consultamos para incluir el nombre de la empresa y el rol
  return (await findById(rows[0].id_usuario))!;
};

/* ─────────── Edición ─────────── */

/**
 * Actualización dinámica. Acepta solo los campos permitidos.
 * El llamador (servicio) decide qué subset pasar según el rol.
 */
export const update = async (
  id: number,
  data: {
    nombres?: string;
    apellidos?: string;
    telefono?: string;
    password_hash?: string;
    estado?: string;
    id_empresa?: number | null;
  }
): Promise<UsuarioRow | null> => {
  const campos: string[] = [];
  const vals: any[] = [];
  let i = 1;

  const asignables: (keyof typeof data)[] = [
    'nombres', 'apellidos', 'telefono', 'password_hash', 'estado', 'id_empresa',
  ];
  for (const campo of asignables) {
    if (data[campo] !== undefined) {
      campos.push(`${campo} = $${i++}`);
      vals.push(data[campo]);
    }
  }
  if (campos.length === 0) return findById(id);

  await query(
    `UPDATE usuarios SET ${campos.join(', ')} WHERE id_usuario = $${i}`,
    [...vals, id]
  );
  return findById(id);
};

/* ─────────── Cambios de estado ─────────── */

export const setEstado = async (
  id: number,
  estado: string
): Promise<UsuarioRow | null> => {
  await query(`UPDATE usuarios SET estado = $1 WHERE id_usuario = $2`, [estado, id]);
  return findById(id);
};

export const setPasswordHash = async (
  id: number,
  password_hash: string
): Promise<UsuarioRow | null> => {
  await query(
    `UPDATE usuarios SET password_hash = $1 WHERE id_usuario = $2`,
    [password_hash, id]
  );
  return findById(id);
};

/* ─────────── Reglas de empresa ─────────── */

/** Cuenta cuántos usuarios activos tiene una empresa (para no dejar empresas huérfanas). */
export const countUsuariosActivosPorEmpresa = async (idEmpresa: number): Promise<number> => {
  const { rows } = await query<{ total: number }>(
    `SELECT COUNT(*)::int AS total
     FROM usuarios u
     JOIN roles r ON r.id_rol = u.id_rol
     WHERE u.id_empresa = $1 AND r.nombre = 'empresa' AND u.estado = 'activo'`,
    [idEmpresa]
  );
  return rows[0].total;
};