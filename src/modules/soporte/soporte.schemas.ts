import { z } from 'zod';

const tipoField = z.enum([
  'telefono',
  'correo',
  'whatsapp',
  'direccion',
  'horario',
  'redes',
]);

/* ─────────── Crear ─────────── */

export const createContactoSchema = z.object({
  tipo: tipoField,
  valor: z.string().trim().min(1).max(255),
  descripcion: z.string().trim().max(500).optional(),
});

/* ─────────── Editar ─────────── */

export const updateContactoSchema = createContactoSchema.partial().extend({
  activo: z.boolean().optional(),
});

export type CreateContactoInput = z.infer<typeof createContactoSchema>;
export type UpdateContactoInput = z.infer<typeof updateContactoSchema>;