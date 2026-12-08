-- Cambiar ON DELETE CASCADE → ON DELETE RESTRICT en horarios_actividades.
-- Se recrea la restricción porque PostgreSQL no permite ALTER de la acción ON DELETE.

ALTER TABLE horarios_actividades
  DROP CONSTRAINT IF EXISTS horarios_actividades_id_paquete_actividad_fkey;

ALTER TABLE horarios_actividades
  ADD CONSTRAINT horarios_actividades_id_paquete_actividad_fkey
  FOREIGN KEY (id_paquete_actividad)
  REFERENCES paquete_actividades(id_paquete_actividad)
  ON DELETE RESTRICT;