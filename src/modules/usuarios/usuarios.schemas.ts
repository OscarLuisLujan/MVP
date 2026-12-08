import { z } from 'zod';

/** Correo normalizado reutilizable. */
const correoField = z.string().trim().toLowerCase().email();

/* ─────────── Crear usuario de empresa (solo superadmin) ─────────── */

export const createUsuarioEmpresaSchema = z.object({
  id_empresa: z.number().int().positive(),
  nombres: z.string().trim().min(2).max(100),
  apellidos: z.string().trim().min(2).max(100),
  correo: correoField,
  password: z.string().min(8).max(100),
  telefono: z.string().trim().max(30).optional(),
});

/* ─────────── Editar usuario (autoedición o superadmin) ─────────── */

export const updateUsuarioSelfSchema = z.object({
  nombres: z.string().trim().min(2).max(100).optional(),
  apellidos: z.string().trim().min(2).max(100).optional(),
  telefono: z.string().trim().max(30).optional(),
  password: z.string().min(8).max(100).optional(),
});

export const updateUsuarioAdminSchema = updateUsuarioSelfSchema.extend({
  estado: z.enum(['activo', 'bloqueado']).optional(),
  id_empresa: z.number().int().positive().nullable().optional(),
});

/* ─────────── Cambio de estado ─────────── */

export const cambiarEstadoUsuarioSchema = z.object({
  estado: z.enum(['activo', 'bloqueado']),
});

/* ─────────── Reset de contraseña ─────────── */

export const resetPasswordSchema = z.object({
  password: z.string().min(8).max(100),
});

/* ─────────── Filtros ─────────── */

export const listUsuariosQuerySchema = z.object({
  rol: z.enum(['superadmin', 'empresa', 'viajero']).optional(),
  id_empresa: z.coerce.number().int().positive().optional(),
  estado: z.enum(['activo', 'bloqueado']).optional(),
  q: z.string().trim().max(100).optional(),
});

/* ─────────── Tipos inferidos ─────────── */

export type CreateUsuarioEmpresaInput     = z.infer<typeof createUsuarioEmpresaSchema>;
export type UpdateUsuarioSelfInput        = z.infer<typeof updateUsuarioSelfSchema>;
export type UpdateUsuarioAdminInput       = z.infer<typeof updateUsuarioAdminSchema>;
export type CambiarEstadoUsuarioInput     = z.infer<typeof cambiarEstadoUsuarioSchema>;
export type ResetPasswordInput            = z.infer<typeof resetPasswordSchema>;
export type ListUsuariosQuery             = z.infer<typeof listUsuariosQuerySchema>;