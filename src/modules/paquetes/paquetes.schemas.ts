import { z } from 'zod';

/* ─────────── Sub-esquemas (actividades y servicios) ─────────── */

const actividadInputSchema = z.object({
  id_actividad: z.number().int().positive(),
  descripcion: z.string().trim().max(500).optional(),
  orden: z.number().int().min(1).max(100).optional(),
});

const servicioInputSchema = z.object({
  id_servicio: z.number().int().positive(),
  incluido: z.boolean(),
  detalle: z.string().trim().max(500).optional(),
});

/* ─────────── Crear paquete ─────────── */

export const createPaqueteSchema = z.object({
  id_departamento_destino: z.number().int().positive(),
  id_municipio_destino: z.number().int().positive().nullable().optional(),
  id_departamento_origen: z.number().int().positive(),
  id_municipio_origen: z.number().int().positive().nullable().optional(),
  nombre: z.string().trim().min(3).max(200),
  descripcion: z.string().trim().max(4000).optional(),
  duracion: z.string().trim().max(100).optional(),
  actividades: z.array(actividadInputSchema).max(50).optional(),
  servicios: z.array(servicioInputSchema).max(50).optional(),
});

/* ─────────── Editar paquete ─────────── */

export const updatePaqueteSchema = createPaqueteSchema.partial();

/* ─────────── Aprobación ─────────── */

export const aprobarPaqueteSchema = z.object({
  aprobado: z.boolean(),
  motivo: z.string().trim().max(500).optional(), // solo se registra si rechazado
});

/* ─────────── Filtros del catálogo ─────────── */

export const listPaquetesQuerySchema = z.object({
  q: z.string().trim().max(150).optional(),
  id_departamento: z.coerce.number().int().positive().optional(),
  id_municipio: z.coerce.number().int().positive().optional(),
  id_empresa: z.coerce.number().int().positive().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  orden: z.enum(['recientes', 'precio_asc', 'precio_desc']).default('recientes').optional(),
});

/* ─────────── Filtros del panel de empresa ─────────── */

export const listMisPaquetesQuerySchema = z.object({
  estado: z.enum(['activo', 'archivado']).optional(),
  estado_aprobacion: z
    .enum(['pendiente', 'aprobado', 'rechazado'])
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

/* ─────────── Tipos inferidos ─────────── */

export type CreatePaqueteInput      = z.infer<typeof createPaqueteSchema>;
export type UpdatePaqueteInput      = z.infer<typeof updatePaqueteSchema>;
export type AprobarPaqueteInput     = z.infer<typeof aprobarPaqueteSchema>;
export type ListPaquetesQuery       = z.infer<typeof listPaquetesQuerySchema>;
export type ListMisPaquetesQuery    = z.infer<typeof listMisPaquetesQuerySchema>;