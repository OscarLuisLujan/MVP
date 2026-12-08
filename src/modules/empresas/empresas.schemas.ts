import { z } from 'zod';

/** Normalización de correos reutilizable (ya usada en auth). */
const correoField = z.string().trim().toLowerCase().email();

/* ─────────── Admin principal de la empresa ─────────── */

export const adminEmpresaSchema = z.object({
  nombres: z.string().trim().min(2).max(100),
  apellidos: z.string().trim().min(2).max(100),
  correo: correoField,
  password: z.string().min(8).max(100),
  telefono: z.string().trim().max(30).optional(),
});

/* ─────────── Datos de la empresa ─────────── */

const redesSocialesSchema = z
  .record(z.string().trim().url())
  .optional();

export const createEmpresaSchema = z.object({
  nombre_comercial: z.string().trim().min(2).max(200),
  nit: z.string().trim().max(30).optional(),
  descripcion: z.string().trim().max(2000).optional(),
  direccion: z.string().trim().max(255).optional(),
  correo: correoField.optional(),
  telefono: z.string().trim().max(30).optional(),
  sitio_web: z.string().trim().url().max(150).optional(),
  redes_sociales: redesSocialesSchema,
  logotipo: z.string().trim().max(255).optional(),
  verificada: z.boolean().optional(), // solo superadmin puede forzar
  admin: adminEmpresaSchema,          // obligatorio al crear
});

export const updateEmpresaSchema = createEmpresaSchema
  .omit({ admin: true, verificada: true })
  .partial();

export const cambiarEstadoEmpresaSchema = z.object({
  estado: z.enum(['activa', 'suspendida', 'inactiva']),
});

export const verificarEmpresaSchema = z.object({
  verificada: z.boolean(),
});

/* ─────────── Filtros de consulta ─────────── */

export const listEmpresasQuerySchema = z.object({
  verificadas: z.enum(['true', 'false']).optional(),
  estado: z.enum(['activa', 'suspendida', 'inactiva']).optional(),
  q: z.string().trim().max(100).optional(),
});

/* ─────────── Tipos inferidos ─────────── */

export type AdminEmpresaInput      = z.infer<typeof adminEmpresaSchema>;
export type CreateEmpresaInput     = z.infer<typeof createEmpresaSchema>;
export type UpdateEmpresaInput     = z.infer<typeof updateEmpresaSchema>;
export type CambiarEstadoEmpresaInput = z.infer<typeof cambiarEstadoEmpresaSchema>;
export type VerificarEmpresaInput  = z.infer<typeof verificarEmpresaSchema>;
export type ListEmpresasQuery      = z.infer<typeof listEmpresasQuerySchema>;