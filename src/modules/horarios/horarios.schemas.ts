import { z } from 'zod';

const horaHHMM = z
  .string()
  .regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Formato esperado: HH:MM o HH:MM:SS');

/* ─────────── Crear ─────────── */

export const createHorarioSchema = z
  .object({
    id_salida: z.number().int().positive(),
    id_paquete_actividad: z.number().int().positive(),
    hora_inicio: horaHHMM,
    hora_fin: horaHHMM.optional(),
    observaciones: z.string().trim().max(500).optional(),
  })
  .refine(
    (d) => !d.hora_fin || d.hora_fin > d.hora_inicio,
    { message: 'hora_fin debe ser posterior a hora_inicio', path: ['hora_fin'] }
  );

/* ─────────── Actualizar ─────────── */

export const updateHorarioSchema = z
  .object({
    hora_inicio: horaHHMM.optional(),
    hora_fin: horaHHMM.optional(),
    observaciones: z.string().trim().max(500).optional(),
  })
  .refine(
    (d) => !d.hora_inicio || !d.hora_fin || d.hora_fin > d.hora_inicio,
    { message: 'hora_fin debe ser posterior a hora_inicio', path: ['hora_fin'] }
  );

export type CreateHorarioInput = z.infer<typeof createHorarioSchema>;
export type UpdateHorarioInput = z.infer<typeof updateHorarioSchema>;