import { z } from 'zod';

/* ─────────── Generar liquidación para una salida ─────────── */

export const generarLiquidacionSchema = z.object({
  id_salida: z.number().int().positive(),
  // porcentaje_comision opcional: si no viene, se usa el default de env
  porcentaje_comision: z.number().min(0).max(1).optional(),
});

/* ─────────── Registrar transferencia ─────────── */

export const registrarTransferenciaSchema = z.object({
  comprobante_transferencia: z.string().trim().max(255).optional(),
});

/* ─────────── Filtros ─────────── */

export const listLiquidacionesQuerySchema = z.object({
  estado: z.enum(['programada', 'transferida', 'cancelada']).optional(),
  id_empresa: z.coerce.number().int().positive().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type GenerarLiquidacionInput      = z.infer<typeof generarLiquidacionSchema>;
export type RegistrarTransferenciaInput  = z.infer<typeof registrarTransferenciaSchema>;
export type ListLiquidacionesQuery       = z.infer<typeof listLiquidacionesQuerySchema>;