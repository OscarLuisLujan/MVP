-- Agrega la columna 'estado' a paquetes_turisticos si no existe.
-- Necesario porque la tabla se creó antes de que el schema la definiera,
-- y CREATE TABLE IF NOT EXISTS no la modifica cuando ya existe.

ALTER TABLE paquetes_turisticos
  ADD COLUMN IF NOT EXISTS estado VARCHAR(20) NOT NULL DEFAULT 'activo';

CREATE INDEX IF NOT EXISTS idx_paquetes_estado
  ON paquetes_turisticos(estado);

UPDATE paquetes_turisticos
SET estado = 'activo'
WHERE estado IS NULL;