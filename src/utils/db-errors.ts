/**
 * Detecta violación de unicidad de PostgreSQL (código 23505).
 * Se usa para convertir duplicados en respuestas HTTP 409.
 */
export const isUniqueViolation = (err: any): boolean => {
  return !!err && (err.code === '23505' || err?.code === '23505');
};

/**
 * Detecta violación de clave foránea (23503).
 */
export const isForeignKeyViolation = (err: any): boolean => {
  return !!err && err.code === '23503';
};

/**
 * Detecta violación de CHECK constraint (23514).
 */
export const isCheckViolation = (err: any): boolean => {
  return !!err && err.code === '23514';
};