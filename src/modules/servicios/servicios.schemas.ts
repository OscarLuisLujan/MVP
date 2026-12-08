import { z } from 'zod';

export const createServicioSchema = z.object({
  nombre: z.string().trim().min(2).max(150),
  descripcion: z.string().trim().max(1000).optional(),
});

export const updateServicioSchema = createServicioSchema.partial();

export type CreateServicioInput = z.infer<typeof createServicioSchema>;
export type UpdateServicioInput = z.infer<typeof updateServicioSchema>;