import { z } from 'zod';

/* ─────────── Registrar anticipo (multipart) ─────────── */

export const registrarAnticipoSchema = z.object({
  id_reserva: z.coerce.number().int().positive(),
  monto: z.coerce.number().positive(),
  tipo_pago: z.enum(['anticipo', 'saldo']).default('anticipo').optional(),
});

/* ─────────── Registrar reembolso (multipart) ─────────── */

export const registrarReembolsoSchema = z.object({
  id_reserva: z.coerce.number().int().positive(),
  monto: z.coerce.number().positive(),
  comprobante: z.string().trim().max(255).optional(),
  observaciones: z.string().trim().max(500).optional(),
});

/* ─────────── Verificar (JSON) ─────────── */

export const verificarPagoSchema = z
  .object({
    aprobado: z.boolean(),
    motivo: z.string().trim().max(500).optional(),
  })
  .refine((d) => d.aprobado || !!d.motivo, {
    message: 'Se requiere motivo cuando se rechaza un pago',
    path: ['motivo'],
  });

/* ─────────── Filtros ─────────── */

export const listPagosQuerySchema = z.object({
  estado: z.enum(['pendiente', 'verificado', 'rechazado', 'reembolsado']).optional(),
  id_reserva: z.coerce.number().int().positive().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type RegistrarAnticipoInput  = z.infer<typeof registrarAnticipoSchema>;
export type RegistrarReembolsoInput = z.infer<typeof registrarReembolsoSchema>;
export type VerificarPagoInput      = z.infer<typeof verificarPagoSchema>;
export type ListPagosQuery          = z.infer<typeof listPagosQuerySchema>;