import { z } from 'zod';

/* ─────────── Departamentos ─────────── */

export const createDepartamentoSchema = z.object({
  nombre: z.string().trim().min(2).max(100),
});

export const updateDepartamentoSchema = createDepartamentoSchema.partial();

/* ─────────── Municipios ─────────── */

export const createMunicipioSchema = z.object({
  id_departamento: z.number().int().positive(),
  nombre: z.string().trim().min(2).max(100),
});

export const updateMunicipioSchema = createMunicipioSchema.partial();

/* ─────────── Filtros de consulta ─────────── */

export const listMunicipiosQuerySchema = z.object({
  id_departamento: z.coerce.number().int().positive().optional(),
});

/* ─────────── Tipos inferidos ─────────── */

export type CreateDepartamentoInput = z.infer<typeof createDepartamentoSchema>;
export type UpdateDepartamentoInput = z.infer<typeof updateDepartamentoSchema>;
export type CreateMunicipioInput = z.infer<typeof createMunicipioSchema>;
export type UpdateMunicipioInput = z.infer<typeof updateMunicipioSchema>;
export type ListMunicipiosQuery = z.infer<typeof listMunicipiosQuerySchema>;