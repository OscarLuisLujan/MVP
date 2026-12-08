import { query } from '../../config/database';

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
}

/** Vista pública (sin password_hash) que devuelve /auth/me y login/register. */
export interface UsuarioPublico {
  id_usuario: number;
  nombres: string;
  apellidos: string;
  correo: string;
  telefono: string | null;
  rol: string;
  id_empresa: number | null;
}

export const toPublico = (u: UsuarioRow): UsuarioPublico => ({
  id_usuario: u.id_usuario,
  nombres: u.nombres,
  apellidos: u.apellidos,
  correo: u.correo,
  telefono: u.telefono,
  rol: u.rol,
  id_empresa: u.id_empresa,
});

export const findByCorreo = async (correo: string): Promise<UsuarioRow | null> => {
  const { rows } = await query<UsuarioRow>(
    `SELECT u.*, r.nombre AS rol
     FROM usuarios u JOIN roles r ON r.id_rol = u.id_rol
     WHERE u.correo = $1`,
    [correo]
  );
  return rows[0] || null;
};

export const findById = async (id: number): Promise<UsuarioRow | null> => {
  const { rows } = await query<UsuarioRow>(
    `SELECT u.*, r.nombre AS rol
     FROM usuarios u JOIN roles r ON r.id_rol = u.id_rol
     WHERE u.id_usuario = $1`,
    [id]
  );
  return rows[0] || null;
};

export const getRoleIdByName = async (nombre: string): Promise<number | null> => {
  const { rows } = await query(`SELECT id_rol FROM roles WHERE nombre = $1`, [nombre]);
  return rows[0]?.id_rol ?? null;
};

export const createViajero = async (data: {
  nombres: string;
  apellidos: string;
  correo: string;
  password_hash: string;
  telefono?: string;
}): Promise<UsuarioRow> => {
  const idRol = await getRoleIdByName('viajero');
  if (!idRol) throw new Error('Rol viajero no existe en la tabla roles');
  const { rows } = await query<UsuarioRow>(
    `INSERT INTO usuarios (id_rol, nombres, apellidos, correo, password_hash, telefono)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [idRol, data.nombres, data.apellidos, data.correo, data.password_hash, data.telefono || null]
  );
  return { ...rows[0], rol: 'viajero' };
};