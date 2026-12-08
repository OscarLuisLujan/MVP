-- Roles base
INSERT INTO roles (nombre, descripcion) VALUES
  ('superadmin', 'Administrador de la plataforma'),
  ('empresa',    'Usuario administrador de empresa turística'),
  ('viajero',    'Usuario que realiza reservas')
ON CONFLICT (nombre) DO NOTHING;

-- Departamentos piloto
INSERT INTO departamentos (nombre) VALUES ('La Paz')
ON CONFLICT (nombre) DO NOTHING;

-- Municipios piloto (La Paz)
INSERT INTO municipios (id_departamento, nombre)
SELECT d.id_departamento, m.nombre
FROM departamentos d,
     (VALUES ('La Paz'), ('Sorata'), ('Coroico'), ('Chulumani'), ('Valle de Zongo')) AS m(nombre)
WHERE d.nombre = 'La Paz'
  AND NOT EXISTS (
    SELECT 1 FROM municipios mm
    WHERE mm.id_departamento = d.id_departamento AND mm.nombre = m.nombre
  );

-- Superadministrador inicial
-- password_hash corresponde a 'Admin123!' (bcrypt, 10 rondas) — cambiar en producción
INSERT INTO usuarios (id_rol, nombres, apellidos, correo, password_hash, estado)
SELECT r.id_rol, 'Super', 'Admin', 'admin@conectacomunidad.bo',
       '$2b$10$Q9Zk4q3b5vG1gq7c3oG3YOJm5pWx7Xx1r6m6zWt4w5n2y8fK7sFqe',
       'activo'
FROM roles r
WHERE r.nombre = 'superadmin'
  AND NOT EXISTS (
    SELECT 1 FROM usuarios WHERE correo = 'admin@conectacomunidad.bo'
  );