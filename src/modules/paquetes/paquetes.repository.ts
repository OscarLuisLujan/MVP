import { query, withTransaction } from '../../config/database';
import type { CreatePaqueteInput, UpdatePaqueteInput } from './paquetes.schemas';

/* ─────────── Interfaces ─────────── */

export interface PaqueteRow {
  id_paquete: number;
  id_empresa: number;
  id_departamento_destino: number;
  id_municipio_destino: number | null;
  id_departamento_origen: number;
  id_municipio_origen: number | null;
  nombre: string;
  descripcion: string | null;
  duracion: string | null;
  codigo_publico: string;
  estado: string;
  estado_aprobacion: string;
  fecha_publicacion: Date | null;
  fecha_solicitud_aprobacion: Date | null;
  fecha_revision: Date | null;
  id_administrador_revisor: number | null;
}

export interface PaqueteListItem extends PaqueteRow {
  empresa_nombre: string;
  departamento_destino_nombre: string;
  municipio_destino_nombre: string | null;
  imagen_portada: string | null;
  precio_minimo: number | null;
  proxima_salida: string | null;
}

export interface ImagenRow {
  id_imagen: number;
  id_paquete: number;
  ruta_imagen: string;
  descripcion: string | null;
  es_portada: boolean;
}

export interface ActividadPaqueteRow {
  id_paquete_actividad: number;
  id_paquete: number;
  id_actividad: number;
  descripcion: string | null;
  orden: number;
  nombre: string;
}

export interface ServicioPaqueteRow {
  id_paquete_servicio: number;
  id_paquete: number;
  id_servicio: number;
  incluido: boolean;
  detalle: string | null;
  nombre: string;
}

export interface SalidaResumenRow {
  id_salida: number;
  fecha_salida: string;
  fecha_retorno: string | null;
  hora_salida: string | null;
  hora_retorno: string | null;
  capacidad_maxima: number;
  precio: number;
  estado: string;
  cupos_disponibles: number;
}

export interface PaqueteDetalle extends PaqueteRow {
  empresa: {
    id_empresa: number;
    nombre_comercial: string;
    descripcion: string | null;
    correo: string | null;
    telefono: string | null;
    sitio_web: string | null;
    logotipo: string | null;
  };
  departamento_destino: string;
  municipio_destino: string | null;
  departamento_origen: string;
  municipio_origen: string | null;
  imagenes: ImagenRow[];
  actividades: ActividadPaqueteRow[];
  servicios: ServicioPaqueteRow[];
  salidas: SalidaResumenRow[];
}

/* ─────────── Catálogo público ─────────── */

export interface CatalogoResult {
  items: PaqueteListItem[];
  total: number;
  page: number;
  limit: number;
}

export const findCatalogo = async (filtros: {
  q?: string;
  id_departamento?: number;
  id_municipio?: number;
  id_empresa?: number;
  page: number;
  limit: number;
  orden?: 'recientes' | 'precio_asc' | 'precio_desc';
}): Promise<CatalogoResult> => {
  const cond: string[] = [
    `p.estado_aprobacion = 'aprobado'`,
    `p.estado = 'activo'`,
    `e.verificada = TRUE`,
    `e.estado = 'activa'`,
  ];
  const vals: any[] = [];
  let i = 1;

  if (filtros.q) {
    cond.push(`(p.nombre ILIKE $${i} OR p.descripcion ILIKE $${i})`);
    vals.push(`%${filtros.q}%`);
    i++;
  }
  if (filtros.id_departamento) {
    cond.push(`p.id_departamento_destino = $${i++}`);
    vals.push(filtros.id_departamento);
  }
  if (filtros.id_municipio) {
    cond.push(`p.id_municipio_destino = $${i++}`);
    vals.push(filtros.id_municipio);
  }
  if (filtros.id_empresa) {
    cond.push(`p.id_empresa = $${i++}`);
    vals.push(filtros.id_empresa);
  }

  const where = `WHERE ${cond.join(' AND ')}`;

  const totalRes = await query<{ total: number }>(
    `SELECT COUNT(*)::int AS total
     FROM paquetes_turisticos p
     JOIN empresas e ON e.id_empresa = p.id_empresa
     ${where}`,
    vals
  );
  const total = totalRes.rows[0].total;

  // Ordenamiento
  let orderBy = 'p.fecha_publicacion DESC NULLS LAST, p.id_paquete DESC';
  if (filtros.orden === 'precio_asc') {
    orderBy = 'precio_minimo ASC NULLS LAST, p.id_paquete DESC';
  } else if (filtros.orden === 'precio_desc') {
    orderBy = 'precio_minimo DESC NULLS LAST, p.id_paquete DESC';
  }

  const offset = (filtros.page - 1) * filtros.limit;

  const { rows } = await query<PaqueteListItem>(
    `SELECT p.*,
            e.nombre_comercial AS empresa_nombre,
            dd.nombre AS departamento_destino_nombre,
            md.nombre AS municipio_destino_nombre,
            (SELECT ruta_imagen FROM imagenes_paquetes ip
             WHERE ip.id_paquete = p.id_paquete AND ip.es_portada = TRUE
             LIMIT 1) AS imagen_portada,
            (SELECT MIN(st.precio) FROM salidas_turisticas st
             WHERE st.id_paquete = p.id_paquete
               AND st.estado = 'programada'
               AND st.fecha_salida >= CURRENT_DATE) AS precio_minimo,
            (SELECT MIN(st.fecha_salida)::text FROM salidas_turisticas st
             WHERE st.id_paquete = p.id_paquete
               AND st.estado = 'programada'
               AND st.fecha_salida >= CURRENT_DATE) AS proxima_salida
     FROM paquetes_turisticos p
     JOIN empresas e ON e.id_empresa = p.id_empresa
     JOIN departamentos dd ON dd.id_departamento = p.id_departamento_destino
     LEFT JOIN municipios md ON md.id_municipio = p.id_municipio_destino
     ${where}
     ORDER BY ${orderBy}
     LIMIT $${i++} OFFSET $${i++}`,
    [...vals, filtros.limit, offset]
  );

  return { items: rows, total, page: filtros.page, limit: filtros.limit };
};

/* ─────────── Consultas puntuales ─────────── */

export const findById = async (id: number): Promise<PaqueteRow | null> => {
  const { rows } = await query<PaqueteRow>(
    `SELECT * FROM paquetes_turisticos WHERE id_paquete = $1`,
    [id]
  );
  return rows[0] || null;
};

export const findByCodigoPublico = async (codigo: string): Promise<PaqueteRow | null> => {
  const { rows } = await query<PaqueteRow>(
    `SELECT * FROM paquetes_turisticos WHERE codigo_publico = $1`,
    [codigo]
  );
  return rows[0] || null;
};

export const getDetalleCompleto = async (id: number): Promise<PaqueteDetalle | null> => {
  const paq = await findById(id);
  if (!paq) return null;

  const empresaRes = await query<{
    id_empresa: number;
    nombre_comercial: string;
    descripcion: string | null;
    correo: string | null;
    telefono: string | null;
    sitio_web: string | null;
    logotipo: string | null;
  }>(
    `SELECT id_empresa, nombre_comercial, descripcion, correo, telefono, sitio_web, logotipo
     FROM empresas WHERE id_empresa = $1`,
    [paq.id_empresa]
  );

  const ubicRes = await query<{
    dep_dest: string;
    mun_dest: string | null;
    dep_orig: string;
    mun_orig: string | null;
  }>(
    `SELECT dd.nombre AS dep_dest,
            md.nombre AS mun_dest,
            do.nombre AS dep_orig,
            mo.nombre AS mun_orig
     FROM departamentos dd
     LEFT JOIN municipios md ON md.id_municipio = $1
     JOIN departamentos do ON do.id_departamento = $2
     LEFT JOIN municipios mo ON mo.id_municipio = $3
     WHERE dd.id_departamento = $4`,
    [
      paq.id_municipio_destino,
      paq.id_departamento_origen,
      paq.id_municipio_origen,
      paq.id_departamento_destino,
    ]
  );

  const imagenesRes = await query<ImagenRow>(
    `SELECT * FROM imagenes_paquetes WHERE id_paquete = $1
     ORDER BY es_portada DESC, id_imagen`,
    [id]
  );

  const actividadesRes = await query<ActividadPaqueteRow>(
    `SELECT pa.*, a.nombre
     FROM paquete_actividades pa
     JOIN actividades a ON a.id_actividad = pa.id_actividad
     WHERE pa.id_paquete = $1
     ORDER BY pa.orden, pa.id_paquete_actividad`,
    [id]
  );

  const serviciosRes = await query<ServicioPaqueteRow>(
    `SELECT ps.*, s.nombre
     FROM paquete_servicios ps
     JOIN servicios s ON s.id_servicio = ps.id_servicio
     WHERE ps.id_paquete = $1
     ORDER BY ps.incluido DESC, s.nombre`,
    [id]
  );

    const salidasRes = await query<SalidaResumenRow>(
    `SELECT st.id_salida,
            st.fecha_salida::text,
            st.fecha_retorno::text,
            st.hora_salida::text,
            st.hora_retorno::text,
            st.capacidad_maxima,
            st.precio,
            st.estado,
            (st.capacidad_maxima - COALESCE(
              (SELECT SUM(r.cantidad_personas)
              FROM reservas r
              WHERE r.id_salida = st.id_salida
                AND r.estado NOT IN ('cancelada','anulada','rechazada')), 0)
            )::int AS cupos_disponibles
    FROM salidas_turisticas st
    WHERE st.id_paquete = $1
      AND st.estado = 'programada'
      AND st.fecha_salida >= CURRENT_DATE
    ORDER BY st.fecha_salida, st.hora_salida NULLS LAST`,
    [id]
  );

  
  const ub = ubicRes.rows[0];
  return {
    ...paq,
    empresa: empresaRes.rows[0],
    departamento_destino: ub.dep_dest,
    municipio_destino: ub.mun_dest,
    departamento_origen: ub.dep_orig,
    municipio_origen: ub.mun_orig,
    imagenes: imagenesRes.rows,
    actividades: actividadesRes.rows,
    servicios: serviciosRes.rows,
    salidas: salidasRes.rows,
  };
};

export const getDetalleCompletoAdmin = async (
  id: number
): Promise<PaqueteDetalle | null> => {
  const paq = await findById(id);
  if (!paq) return null;

  // Reutilizamos getDetalleCompleto para todo excepto las salidas
  const base = await getDetalleCompleto(id);
  if (!base) return null;

  const salidasRes = await query<SalidaResumenRow>(
    `SELECT st.id_salida,
            st.fecha_salida::text,
            st.fecha_retorno::text,
            st.hora_salida::text,
            st.hora_retorno::text,
            st.capacidad_maxima,
            st.precio,
            st.estado,
            (st.capacidad_maxima - COALESCE(
              (SELECT SUM(r.cantidad_personas)
               FROM reservas r
               WHERE r.id_salida = st.id_salida
                 AND r.estado NOT IN ('cancelada','anulada','rechazada')), 0)
            )::int AS cupos_disponibles
     FROM salidas_turisticas st
     WHERE st.id_paquete = $1
     ORDER BY st.fecha_salida DESC, st.hora_salida NULLS LAST`,
    [id]
  );

  return { ...base, salidas: salidasRes.rows };
};

/* ─────────── Panel de empresa ─────────── */

export interface MisPaquetesResult {
  items: PaqueteRow[];
  total: number;
  page: number;
  limit: number;
}

export const findMisPaquetes = async (
  idEmpresa: number,
  filtros: { estado?: string; estado_aprobacion?: string; page: number; limit: number }
): Promise<MisPaquetesResult> => {
  const cond: string[] = [`id_empresa = $1`];
  const vals: any[] = [idEmpresa];
  let i = 2;

  if (filtros.estado) {
    cond.push(`estado = $${i++}`);
    vals.push(filtros.estado);
  }
  if (filtros.estado_aprobacion) {
    cond.push(`estado_aprobacion = $${i++}`);
    vals.push(filtros.estado_aprobacion);
  }

  const where = `WHERE ${cond.join(' AND ')}`;

  const totalRes = await query<{ total: number }>(
    `SELECT COUNT(*)::int AS total FROM paquetes_turisticos ${where}`,
    vals
  );
  const total = totalRes.rows[0].total;

  const offset = (filtros.page - 1) * filtros.limit;
  const { rows } = await query<PaqueteRow>(
    `SELECT * FROM paquetes_turisticos ${where}
     ORDER BY id_paquete DESC
     LIMIT $${i++} OFFSET $${i++}`,
    [...vals, filtros.limit, offset]
  );

  return { items: rows, total, page: filtros.page, limit: filtros.limit };
};

/* ─────────── Creación con actividades y servicios ─────────── */

export const create = async (
  data: CreatePaqueteInput,
  idEmpresa: number
): Promise<PaqueteRow> => {
  return withTransaction(async (client) => {
    const ins = await client.query<PaqueteRow>(
      `INSERT INTO paquetes_turisticos (
        id_empresa, id_departamento_destino, id_municipio_destino,
        id_departamento_origen, id_municipio_origen,
        nombre, descripcion, duracion,
        estado, estado_aprobacion, fecha_solicitud_aprobacion
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'activo','pendiente', NOW())
      RETURNING *`,
      [
        idEmpresa,
        data.id_departamento_destino,
        data.id_municipio_destino ?? null,
        data.id_departamento_origen,
        data.id_municipio_origen ?? null,
        data.nombre,
        data.descripcion ?? null,
        data.duracion ?? null,
      ]
    );
    const paquete = ins.rows[0];

    if (data.actividades?.length) {
      for (const a of data.actividades) {
        await client.query(
          `INSERT INTO paquete_actividades (id_paquete, id_actividad, descripcion, orden)
           VALUES ($1,$2,$3,$4)`,
          [paquete.id_paquete, a.id_actividad, a.descripcion ?? null, a.orden ?? 1]
        );
      }
    }
    if (data.servicios?.length) {
      for (const s of data.servicios) {
        await client.query(
          `INSERT INTO paquete_servicios (id_paquete, id_servicio, incluido, detalle)
           VALUES ($1,$2,$3,$4)`,
          [paquete.id_paquete, s.id_servicio, s.incluido, s.detalle ?? null]
        );
      }
    }
    return paquete;
  });
};

/* ─────────── Actualización con reemplazo de actividades y servicios ─────────── */

export const update = async (
  id: number,
  data: UpdatePaqueteInput
): Promise<PaqueteRow | null> => {
  return withTransaction(async (client) => {
    /* 1) Campos escalares */
    const campos: string[] = [];
    const vals: any[] = [];
    let i = 1;

    const asignables: (keyof UpdatePaqueteInput)[] = [
      'id_departamento_destino', 'id_municipio_destino',
      'id_departamento_origen', 'id_municipio_origen',
      'nombre', 'descripcion', 'duracion',
    ];
    for (const campo of asignables) {
      if (data[campo] !== undefined) {
        campos.push(`${String(campo)} = $${i++}`);
        vals.push(data[campo]);
      }
    }
    if (campos.length > 0) {
      await client.query(
        `UPDATE paquetes_turisticos SET ${campos.join(', ')} WHERE id_paquete = $${i}`,
        [...vals, id]
      );
    }

    /* 2) Actividades: reconciliación por id_actividad */
    if (data.actividades !== undefined) {
      // 2a) Actividades actualmente asociadas
      const actualesRes = await client.query<{
        id_paquete_actividad: number;
        id_actividad: number;
      }>(
        `SELECT id_paquete_actividad, id_actividad
         FROM paquete_actividades
         WHERE id_paquete = $1`,
        [id]
      );
      const actuales = actualesRes.rows;
      const mapActual = new Map(actuales.map((a) => [a.id_actividad, a]));

      const idsNuevos = new Set(data.actividades.map((a) => a.id_actividad));

      // 2b) Eliminar las que ya no están en el payload
      const aEliminar = actuales.filter((a) => !idsNuevos.has(a.id_actividad));
      for (const a of aEliminar) {
        await client.query(
          `DELETE FROM paquete_actividades WHERE id_paquete_actividad = $1`,
          [a.id_paquete_actividad]
        );
      }

      // 2c) Actualizar o insertar
      for (const nueva of data.actividades) {
        const existente = mapActual.get(nueva.id_actividad);
        if (existente) {
          // Conserva id_paquete_actividad → conserva horarios
          await client.query(
            `UPDATE paquete_actividades
             SET descripcion = $1, orden = $2
             WHERE id_paquete_actividad = $3`,
            [nueva.descripcion ?? null, nueva.orden ?? 1, existente.id_paquete_actividad]
          );
        } else {
          await client.query(
            `INSERT INTO paquete_actividades (id_paquete, id_actividad, descripcion, orden)
             VALUES ($1,$2,$3,$4)`,
            [id, nueva.id_actividad, nueva.descripcion ?? null, nueva.orden ?? 1]
          );
        }
      }
    }

    /* 3) Servicios: reconciliación por id_servicio */
    if (data.servicios !== undefined) {
      const actualesRes = await client.query<{
        id_paquete_servicio: number;
        id_servicio: number;
      }>(
        `SELECT id_paquete_servicio, id_servicio
         FROM paquete_servicios
         WHERE id_paquete = $1`,
        [id]
      );
      const actuales = actualesRes.rows;
      const mapActual = new Map(actuales.map((s) => [s.id_servicio, s]));

      const idsNuevos = new Set(data.servicios.map((s) => s.id_servicio));

      const aEliminar = actuales.filter((s) => !idsNuevos.has(s.id_servicio));
      for (const s of aEliminar) {
        await client.query(
          `DELETE FROM paquete_servicios WHERE id_paquete_servicio = $1`,
          [s.id_paquete_servicio]
        );
      }

      for (const nuevo of data.servicios) {
        const existente = mapActual.get(nuevo.id_servicio);
        if (existente) {
          await client.query(
            `UPDATE paquete_servicios
             SET incluido = $1, detalle = $2
             WHERE id_paquete_servicio = $3`,
            [nuevo.incluido, nuevo.detalle ?? null, existente.id_paquete_servicio]
          );
        } else {
          await client.query(
            `INSERT INTO paquete_servicios (id_paquete, id_servicio, incluido, detalle)
             VALUES ($1,$2,$3,$4)`,
            [id, nuevo.id_servicio, nuevo.incluido, nuevo.detalle ?? null]
          );
        }
      }
    }

    const final = await client.query<PaqueteRow>(
      `SELECT * FROM paquetes_turisticos WHERE id_paquete = $1`,
      [id]
    );
    return final.rows[0] || null;
  });
};
/* ─────────── Aprobación ─────────── */

export const enviarAprobacion = async (id: number): Promise<PaqueteRow | null> => {
  const { rows } = await query<PaqueteRow>(
    `UPDATE paquetes_turisticos
     SET estado_aprobacion = 'pendiente',
         fecha_solicitud_aprobacion = NOW()
     WHERE id_paquete = $1
     RETURNING *`,
    [id]
  );
  return rows[0] || null;
};

export const resolverAprobacion = async (
  id: number,
  aprobado: boolean,
  idAdmin: number
): Promise<PaqueteRow | null> => {
  const estado = aprobado ? 'aprobado' : 'rechazado';
  const { rows } = await query<PaqueteRow>(
    `UPDATE paquetes_turisticos
     SET estado_aprobacion = $1,
         fecha_revision = NOW(),
         id_administrador_revisor = $2,
         fecha_publicacion = CASE WHEN $1 = 'aprobado' THEN NOW() ELSE fecha_publicacion END
     WHERE id_paquete = $3
     RETURNING *`,
    [estado, idAdmin, id]
  );
  return rows[0] || null;
};

/* ─────────── Archivar ─────────── */

export const archivar = async (id: number): Promise<PaqueteRow | null> => {
  const { rows } = await query<PaqueteRow>(
    `UPDATE paquetes_turisticos
     SET estado = 'archivado'
     WHERE id_paquete = $1
     RETURNING *`,
    [id]
  );
  return rows[0] || null;
};

/* ─────────── Pendientes de aprobación (superadmin) ─────────── */

export const findPendientesAprobacion = async (): Promise<PaqueteRow[]> => {
  const { rows } = await query<PaqueteRow>(
    `SELECT p.*, e.nombre_comercial AS empresa_nombre
     FROM paquetes_turisticos p
     JOIN empresas e ON e.id_empresa = p.id_empresa
     WHERE p.estado_aprobacion = 'pendiente'
     ORDER BY p.fecha_solicitud_aprobacion ASC NULLS LAST, p.id_paquete`
  );
  return rows;
};