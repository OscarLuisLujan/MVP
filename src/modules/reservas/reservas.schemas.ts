import { z } from 'zod';

/* ─────────── Participante anidado en la creación ─────────── */

export const participanteInputSchema = z.object({
  nombres: z.string().trim().min(1).max(100),
  apellidos: z.string().trim().min(1).max(100),
  documento_identidad: z.string().trim().max(30).optional(),
  telefono: z.string().trim().max(30).optional(),
  correo: z.string().trim().toLowerCase().email().optional(),
});

/* ─────────── Crear reserva ─────────── */

export const createReservaSchema = z
  .object({
    id_salida: z.number().int().positive(),
    cantidad_personas: z.number().int().positive().max(50),
    nombre_contacto: z.string().trim().min(2).max(150),
    telefono_contacto: z.string().trim().max(30).optional(),
    observaciones: z.string().trim().max(1000).optional(),
    participantes: z.array(participanteInputSchema).min(1).max(50),
  })
  .refine((d) => d.participantes.length === d.cantidad_personas, {
    message: 'La cantidad de participantes debe coincidir con cantidad_personas',
    path: ['participantes'],
  });

/* ─────────── Actualizar datos de contacto (dueño) ─────────── */

export const updateReservaContactoSchema = z.object({
  nombre_contacto: z.string().trim().min(2).max(150).optional(),
  telefono_contacto: z.string().trim().max(30).optional(),
  observaciones: z.string().trim().max(1000).optional(),
});

/* ─────────── Cambiar estado (superadmin) ─────────── */

export const cambiarEstadoReservaSchema = z.object({
  estado: z.enum([
    'pendiente_pago',
    'pendiente_revision',
    'confirmada',
    'rechazada',
    'cancelada',
    'anulada',
  ]),
  motivo: z.string().trim().max(500).optional(),
});

/* ─────────── Filtros ─────────── */

export const listReservasQuerySchema = z.object({
  estado: z
    .enum([
      'pendiente_pago',
      'pendiente_revision',
      'confirmada',
      'rechazada',
      'cancelada',
      'anulada',
    ])
    .optional(),
  id_salida: z.coerce.number().int().positive().optional(),
  id_empresa: z.coerce.number().int().positive().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

/* ─────────── Tipos inferidos ─────────── */

export type ParticipanteInput            = z.infer<typeof participanteInputSchema>;
export type CreateReservaInput           = z.infer<typeof createReservaSchema>;
export type UpdateReservaContactoInput   = z.infer<typeof updateReservaContactoSchema>;
export type CambiarEstadoReservaInput    = z.infer<typeof cambiarEstadoReservaSchema>;
export type ListReservasQuery            = z.infer<typeof listReservasQuerySchema>;