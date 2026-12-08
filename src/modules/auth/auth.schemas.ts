import { z } from 'zod';

/**
 * Normaliza correos: trim + minúsculas.
 * Evita duplicados tipo Usuario@x.com vs usuario@x.com.
 */
const correoField = z.string().trim().toLowerCase().email();

export const registerSchema = z.object({
  nombres: z.string().trim().min(2).max(100),
  apellidos: z.string().trim().min(2).max(100),
  correo: correoField,
  password: z.string().min(8).max(100),
  telefono: z.string().trim().max(30).optional(),
  // NOTA: id_rol NO se acepta. El registro público solo crea viajeros.
});

export const loginSchema = z.object({
  correo: correoField,
  password: z.string().min(1),
});

// Tipos inferidos: fuente única de verdad para servicios y controladores.
export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;