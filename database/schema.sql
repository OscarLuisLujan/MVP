-- ============================================================
-- ConectaComunidad · Esquema relacional (19 tablas)
-- ============================================================

CREATE TABLE IF NOT EXISTS roles (
  id_rol        SERIAL PRIMARY KEY,
  nombre        VARCHAR(50) NOT NULL UNIQUE,
  descripcion   TEXT
);

CREATE TABLE IF NOT EXISTS empresas (
  id_empresa       SERIAL PRIMARY KEY,
  nombre_comercial VARCHAR(200) NOT NULL,
  nit              VARCHAR(30) UNIQUE,
  descripcion      TEXT,
  direccion        VARCHAR(255),
  correo           VARCHAR(150),
  telefono         VARCHAR(30),
  sitio_web        VARCHAR(150),
  redes_sociales   JSONB,
  logotipo         VARCHAR(255),
  estado           VARCHAR(20) NOT NULL DEFAULT 'activa',
  verificada       BOOLEAN NOT NULL DEFAULT FALSE,
  fecha_registro   TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS usuarios (
  id_usuario     SERIAL PRIMARY KEY,
  id_rol         INTEGER NOT NULL REFERENCES roles(id_rol),
  id_empresa     INTEGER REFERENCES empresas(id_empresa) ON DELETE SET NULL,
  nombres        VARCHAR(100) NOT NULL,
  apellidos      VARCHAR(100) NOT NULL,
  correo         VARCHAR(150) NOT NULL UNIQUE,
  password_hash  VARCHAR(255) NOT NULL,
  telefono       VARCHAR(30),
  estado         VARCHAR(20) NOT NULL DEFAULT 'activo',
  fecha_registro TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS departamentos (
  id_departamento SERIAL PRIMARY KEY,
  nombre          VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS municipios (
  id_municipio    SERIAL PRIMARY KEY,
  id_departamento INTEGER NOT NULL REFERENCES departamentos(id_departamento),
  nombre          VARCHAR(100) NOT NULL
);

CREATE TABLE IF NOT EXISTS paquetes_turisticos (
  id_paquete                 SERIAL PRIMARY KEY,
  id_empresa                 INTEGER NOT NULL REFERENCES empresas(id_empresa),
  id_departamento_destino    INTEGER NOT NULL REFERENCES departamentos(id_departamento),
  id_municipio_destino       INTEGER REFERENCES municipios(id_municipio),
  id_departamento_origen     INTEGER NOT NULL REFERENCES departamentos(id_departamento),
  id_municipio_origen        INTEGER REFERENCES municipios(id_municipio),
  nombre                     VARCHAR(200) NOT NULL,
  descripcion                TEXT,
  duracion                   VARCHAR(100),
  codigo_publico             UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  estado                     VARCHAR(20) NOT NULL DEFAULT 'activo',
  estado_aprobacion          VARCHAR(30) NOT NULL DEFAULT 'pendiente',
  fecha_publicacion          TIMESTAMP,
  fecha_solicitud_aprobacion TIMESTAMP,
  fecha_revision             TIMESTAMP,
  id_administrador_revisor   INTEGER REFERENCES usuarios(id_usuario)
);

CREATE TABLE IF NOT EXISTS imagenes_paquetes (
  id_imagen    SERIAL PRIMARY KEY,
  id_paquete   INTEGER NOT NULL REFERENCES paquetes_turisticos(id_paquete) ON DELETE CASCADE,
  ruta_imagen  VARCHAR(255) NOT NULL,
  descripcion  VARCHAR(255),
  es_portada   BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS actividades (
  id_actividad SERIAL PRIMARY KEY,
  nombre       VARCHAR(150) NOT NULL,
  descripcion  TEXT
);

CREATE TABLE IF NOT EXISTS paquete_actividades (
  id_paquete_actividad SERIAL PRIMARY KEY,
  id_paquete           INTEGER NOT NULL REFERENCES paquetes_turisticos(id_paquete) ON DELETE CASCADE,
  id_actividad         INTEGER NOT NULL REFERENCES actividades(id_actividad),
  descripcion          TEXT,
  orden                INTEGER DEFAULT 1
);

CREATE TABLE IF NOT EXISTS servicios (
  id_servicio SERIAL PRIMARY KEY,
  nombre      VARCHAR(150) NOT NULL,
  descripcion TEXT
);

CREATE TABLE IF NOT EXISTS paquete_servicios (
  id_paquete_servicio SERIAL PRIMARY KEY,
  id_paquete          INTEGER NOT NULL REFERENCES paquetes_turisticos(id_paquete) ON DELETE CASCADE,
  id_servicio         INTEGER NOT NULL REFERENCES servicios(id_servicio),
  incluido            BOOLEAN NOT NULL DEFAULT TRUE,
  detalle             TEXT
);

CREATE TABLE IF NOT EXISTS salidas_turisticas (
  id_salida        SERIAL PRIMARY KEY,
  id_paquete       INTEGER NOT NULL REFERENCES paquetes_turisticos(id_paquete) ON DELETE CASCADE,
  fecha_salida     DATE NOT NULL,
  fecha_retorno    DATE,
  hora_salida      TIME,
  hora_retorno     TIME,
  capacidad_maxima INTEGER NOT NULL CHECK (capacidad_maxima > 0),
  precio           NUMERIC(10,2) NOT NULL CHECK (precio >= 0),
  estado           VARCHAR(20) NOT NULL DEFAULT 'programada'
);

CREATE TABLE IF NOT EXISTS horarios_actividades (
  id_horario           SERIAL PRIMARY KEY,
  id_salida            INTEGER NOT NULL REFERENCES salidas_turisticas(id_salida) ON DELETE CASCADE,
  id_paquete_actividad INTEGER NOT NULL REFERENCES paquete_actividades(id_paquete_actividad) ON DELETE CASCADE,
  hora_inicio          TIME NOT NULL,
  hora_fin             TIME,
  observaciones        TEXT
);

CREATE TABLE IF NOT EXISTS reservas (
  id_reserva        SERIAL PRIMARY KEY,
  codigo_reserva    UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  id_usuario        INTEGER NOT NULL REFERENCES usuarios(id_usuario),
  id_salida         INTEGER NOT NULL REFERENCES salidas_turisticas(id_salida),
  cantidad_personas INTEGER NOT NULL CHECK (cantidad_personas > 0),
  nombre_contacto   VARCHAR(150) NOT NULL,
  telefono_contacto VARCHAR(30),
  precio_unitario   NUMERIC(10,2) NOT NULL,
  precio_total      NUMERIC(10,2) NOT NULL,
  estado            VARCHAR(30) NOT NULL DEFAULT 'pendiente_pago',
  fecha_reserva     TIMESTAMP NOT NULL DEFAULT NOW(),
  observaciones     TEXT
);

CREATE TABLE IF NOT EXISTS participantes_reserva (
  id_participante     SERIAL PRIMARY KEY,
  id_reserva          INTEGER NOT NULL REFERENCES reservas(id_reserva) ON DELETE CASCADE,
  nombres             VARCHAR(100) NOT NULL,
  apellidos           VARCHAR(100) NOT NULL,
  documento_identidad VARCHAR(30),
  telefono            VARCHAR(30),
  correo              VARCHAR(150)
);

CREATE TABLE IF NOT EXISTS observaciones_reserva (
  id_observacion     SERIAL PRIMARY KEY,
  id_reserva         INTEGER NOT NULL UNIQUE REFERENCES reservas(id_reserva) ON DELETE CASCADE,
  calificacion       INTEGER NOT NULL CHECK (calificacion BETWEEN 1 AND 5),
  comentario         TEXT,
  fecha_publicacion  TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pagos_reserva (
  id_pago        SERIAL PRIMARY KEY,
  id_reserva     INTEGER NOT NULL REFERENCES reservas(id_reserva) ON DELETE CASCADE,
  tipo_pago      VARCHAR(30) NOT NULL DEFAULT 'anticipo',
  monto          NUMERIC(10,2) NOT NULL CHECK (monto > 0),
  comprobante    VARCHAR(255),
  estado         VARCHAR(20) NOT NULL DEFAULT 'pendiente',
  fecha_pago     TIMESTAMP NOT NULL DEFAULT NOW(),
  fecha_revision TIMESTAMP
);

CREATE TABLE IF NOT EXISTS liquidaciones_empresas (
  id_liquidacion            SERIAL PRIMARY KEY,
  id_salida                 INTEGER NOT NULL REFERENCES salidas_turisticas(id_salida),
  monto_recaudado           NUMERIC(10,2) NOT NULL,
  porcentaje_comision       NUMERIC(5,4) NOT NULL,
  monto_comision            NUMERIC(10,2) NOT NULL,
  monto_empresa             NUMERIC(10,2) NOT NULL,
  fecha_programada          DATE NOT NULL,
  fecha_transferencia       TIMESTAMP,
  comprobante_transferencia VARCHAR(255),
  estado                    VARCHAR(30) NOT NULL DEFAULT 'programada'
);

CREATE TABLE IF NOT EXISTS contactos_soporte (
  id_contacto SERIAL PRIMARY KEY,
  tipo        VARCHAR(50) NOT NULL,
  valor       VARCHAR(255) NOT NULL,
  descripcion TEXT,
  activo      BOOLEAN NOT NULL DEFAULT TRUE
);

-- Índices
CREATE INDEX IF NOT EXISTS idx_usuarios_correo         ON usuarios(correo);
CREATE INDEX IF NOT EXISTS idx_paquetes_empresa        ON paquetes_turisticos(id_empresa);
CREATE INDEX IF NOT EXISTS idx_paquetes_estado_aprob   ON paquetes_turisticos(estado_aprobacion);
CREATE INDEX IF NOT EXISTS idx_salidas_paquete         ON salidas_turisticas(id_paquete);
CREATE INDEX IF NOT EXISTS idx_reservas_salida         ON reservas(id_salida);
CREATE INDEX IF NOT EXISTS idx_reservas_usuario        ON reservas(id_usuario);
CREATE INDEX IF NOT EXISTS idx_pagos_reserva           ON pagos_reserva(id_reserva);
CREATE INDEX IF NOT EXISTS idx_liquidaciones_salida    ON liquidaciones_empresas(id_salida);