import { z } from 'zod';

export const createParticipanteSchema = z.object({
  id_reserva: z.number().int().positive(),
  nombres: z.string().trim().min(1).max(100),
  apellidos: z.string().trim().min(1).max(100),
  documento_identidad: z.string().trim().max(30).optional(),
  telefono: z.string().trim().max(30).optional(),
  correo: z.string().trim().toLowerCase().email().optional(),
});

export const updateParticipanteSchema = createParticipanteSchema
  .omit({ id_reserva: true })
  .partial();

export type CreateParticipanteInput = z.infer<typeof createParticipanteSchema>;
export type UpdateParticipanteInput = z.infer<typeof updateParticipanteSchema>;