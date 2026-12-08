import { z } from 'zod';

/** Actualización de metadatos de una imagen (no del archivo). */
export const updateImagenSchema = z.object({
  descripcion: z.string().trim().max(255).optional(),
  es_portada: z.boolean().optional(),
});

/** Subida múltiple (los archivos van en multipart/form-data). */
export const uploadImagenesSchema = z.object({
  descripcion: z.string().trim().max(255).optional(),
  es_portada: z
    .union([z.literal('true'), z.literal('false'), z.boolean()])
    .optional()
    .transform((v) => v === true || v === 'true'),
});

export type UpdateImagenInput = z.infer<typeof updateImagenSchema>;
export type UploadImagenesInput = z.infer<typeof uploadImagenesSchema>;