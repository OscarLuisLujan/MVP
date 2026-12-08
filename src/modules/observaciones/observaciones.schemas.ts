import { z } from 'zod';

/* ─────────── Crear observación ─────────── */

export const createObservacionSchema = z.object({
  id_reserva: z.number().int().positive(),
  calificacion: z.number().int().min(1).max(5),
  comentario: z.string().trim().max(2000).optional(),
});

/* ─────────── Editar observación ─────────── */

export const updateObservacionSchema = z.object({
  calificacion: z.number().int().min(1).max(5).optional(),
  comentario: z.string().trim().max(2000).optional(),
});

/* ─────────── Filtros ─────────── */

export const listObservacionesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type CreateObservacionInput  = z.infer<typeof createObservacionSchema>;
export type UpdateObservacionInput  = z.infer<typeof updateObservacionSchema>;
export type ListObservacionesQuery  = z.infer<typeof listObservacionesQuerySchema>;