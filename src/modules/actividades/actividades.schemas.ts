import { z } from 'zod';

export const createActividadSchema = z.object({
  nombre: z.string().trim().min(2).max(150),
  descripcion: z.string().trim().max(1000).optional(),
});

export const updateActividadSchema = createActividadSchema.partial();

export type CreateActividadInput = z.infer<typeof createActividadSchema>;
export type UpdateActividadInput = z.infer<typeof updateActividadSchema>;