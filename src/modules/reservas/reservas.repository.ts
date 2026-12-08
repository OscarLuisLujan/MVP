import { query, withTransaction } from '../../config/database';
import type {
  CreateReservaInput,
  UpdateReservaContactoInput,
} from './reservas.schemas';

/* ─────────── Interfaces ─────────── */

export interface ReservaRow {
  id_reserva: number;
  codigo_reserva: string;
  id_usuario: number;
  id_salida: number;
  cantidad_personas: number;
  nombre_contacto: string;
  telefono_contacto: string | null;
  precio_unitario: number;
  precio_total: number;
  estado: string;
  fecha_reserva: Date;
  observaciones: string | null;
}

export interface ReservaListItem extends ReservaRow {
  salida_fecha: string;
  salida_hora: string | null;
  paquete_nombre: string;
  empresa_nombre: string;
  viajero_nombre: string;
}

export interface ReservaDetalle extends ReservaRow {
  salida: {
    id_salida: number;
    fecha_salida: string;
    fecha_retorno: string | null;
    hora_salida: string | null;
    hora_retorno: string | null;
    capacidad_maxima: number;
    precio: number;
    estado: string;
  };
  paquete: {
    id_paquete: number;
    nombre: string;
    codigo_publico: string;
    id_empresa: number;
    empresa_nombre: string;
  };
  participantes: ParticipanteRow[];
}

export interface ParticipanteRow {
  id_participante: number;
  id_reserva: number;
  nombres: string;
  apellidos: string;
  documento_identidad: string | null;
  telefono: string | null;
  correo: string | null;
}

/* ─────────── Consultas ─────────── */

const BASE_SELECT = `
  SELECT r.*, st.fecha_salida::text AS salida_fecha,
         st.hora_salida::text       AS salida_hora,
         p.nombre                   AS paquete_nombre,
         e.nombre_comercial         AS empresa_nombre,
         (u.nombres || ' ' || u.apellidos) AS viajero_nombre
  FROM reservas r
  JOIN salidas_turisticas st ON st.id_salida  = r.id_salida
  JOIN paquetes_turisticos p ON p.id_paquete  = st.id_paquete
  JOIN empresas e            ON e.id_empresa  = p.id_empresa
  JOIN usuarios u            ON u.id_usuario  = r.id_usuario
`;

export const findById = async (id: number): Promise<ReservaRow | null> => {
  const { rows } = await query<ReservaRow>(
    `SELECT * FROM reservas WHERE id_reserva = $1`,
    [id]
  );
  return rows[0] || null;
};

export const findByCodigo = async (codigo: string): Promise<ReservaRow | null> => {
  const { rows } = await query<ReservaRow>(
    `SELECT * FROM reservas WHERE codigo_reserva = $1`,
    [codigo]
  );
  return rows[0] || null;
};

export const getDetalle = async (id: number): Promise<ReservaDetalle | null> => {
  const res = await query<ReservaRow>(
    `SELECT * FROM reservas WHERE id_reserva = $1`,
    [id]
  );
  if (!res.rows[0]) return null;
  const reserva = res.rows[0];

  const salidaRes = await query<{
    id_salida: number;
    fecha_salida: string;
    fecha_retorno: string | null;
    hora_salida: string | null;
    hora_retorno: string | null;
    capacidad_maxima: number;
    precio: number;
    estado: string;
    id_paquete: number;
    nombre: string;
    codigo_publico: string;
    id_empresa: number;
    empresa_nombre: string;
  }>(
    `SELECT st.id_salida, st.fecha_salida::text, st.fecha_retorno::text,
            st.hora_salida::text, st.hora_retorno::text,
            st.capacidad_maxima, st.precio, st.estado,
            p.id_paquete, p.nombre, p.codigo_publico, p.id_empresa,
            e.nombre_comercial AS empresa_nombre
     FROM salidas_turisticas st
     JOIN paquetes_turisticos p ON p.id_paquete = st.id_paquete
     JOIN empresas e            ON e.id_empresa = p.id_empresa
     WHERE st.id_salida = $1`,
    [reserva.id_salida]
  );
  const s = salidaRes.rows[0];

  const partRes = await query<ParticipanteRow>(
    `SELECT * FROM participantes_reserva
     WHERE id_reserva = $1
     ORDER BY id_participante`,
    [id]
  );

  return {
    ...reserva,
    salida: {
      id_salida: s.id_salida,
      fecha_salida: s.fecha_salida,
      fecha_retorno: s.fecha_retorno,
      hora_salida: s.hora_salida,
      hora_retorno: s.hora_retorno,
      capacidad_maxima: s.capacidad_maxima,
      precio: s.precio,
      estado: s.estado,
    },
    paquete: {
      id_paquete: s.id_paquete,
      nombre: s.nombre,
      codigo_publico: s.codigo_publico,
      id_empresa: s.id_empresa,
      empresa_nombre: s.empresa_nombre,
    },
    participantes: partRes.rows,
  };
};

export const findByUsuario = async (idUsuario: number): Promise<ReservaListItem[]> => {
  const { rows } = await query<ReservaListItem>(
    `${BASE_SELECT} WHERE r.id_usuario = $1 ORDER BY r.fecha_reserva DESC`,
    [idUsuario]
  );
  return rows;
};

export const findByEmpresa = async (
  idEmpresa: number,
  filtros: { estado?: string; id_salida?: number; page: number; limit: number }
): Promise<{ items: ReservaListItem[]; total: number }> => {
  const cond: string[] = [`p.id_empresa = $1`];
  const vals: any[] = [idEmpresa];
  let i = 2;

  if (filtros.estado) {
    cond.push(`r.estado = $${i++}`);
    vals.push(filtros.estado);
  }
  if (filtros.id_salida) {
    cond.push(`r.id_salida = $${i++}`);
    vals.push(filtros.id_salida);
  }
  const where = `WHERE ${cond.join(' AND ')}`;

  const totalRes = await query<{ total: number }>(
    `SELECT COUNT(*)::int AS total
     FROM reservas r
     JOIN salidas_turisticas st ON st.id_salida = r.id_salida
     JOIN paquetes_turisticos p ON p.id_paquete = st.id_paquete
     ${where}`,
    vals
  );

  const offset = (filtros.page - 1) * filtros.limit;
  const { rows } = await query<ReservaListItem>(
    `${BASE_SELECT} ${where} ORDER BY r.fecha_reserva DESC
     LIMIT $${i++} OFFSET $${i++}`,
    [...vals, filtros.limit, offset]
  );
  return { items: rows, total: totalRes.rows[0].total };
};

export const findAll = async (
  filtros: { estado?: string; id_salida?: number; id_empresa?: number; page: number; limit: number }
): Promise<{ items: ReservaListItem[]; total: number }> => {
  const cond: string[] = ['1=1'];
  const vals: any[] = [];
  let i = 1;

  if (filtros.estado)   { cond.push(`r.estado = $${i++}`);     vals.push(filtros.estado); }
  if (filtros.id_salida){ cond.push(`r.id_salida = $${i++}`);  vals.push(filtros.id_salida); }
  if (filtros.id_empresa) {
    cond.push(`p.id_empresa = $${i++}`);
    vals.push(filtros.id_empresa);
  }
  const where = `WHERE ${cond.join(' AND ')}`;

  const totalRes = await query<{ total: number }>(
    `SELECT COUNT(*)::int AS total
     FROM reservas r
     JOIN salidas_turisticas st ON st.id_salida = r.id_salida
     JOIN paquetes_turisticos p ON p.id_paquete = st.id_paquete
     ${where}`,
    vals
  );

  const offset = (filtros.page - 1) * filtros.limit;
  const { rows } = await query<ReservaListItem>(
    `${BASE_SELECT} ${where} ORDER BY r.fecha_reserva DESC
     LIMIT $${i++} OFFSET $${i++}`,
    [...vals, filtros.limit, offset]
  );
  return { items: rows, total: totalRes.rows[0].total };
};

/* ─────────── Conteos para reglas de negocio ─────────── */

export const countActivasPorSalida = async (idSalida: number): Promise<number> => {
  const { rows } = await query<{ total: number }>(
    `SELECT COUNT(*)::int AS total
     FROM reservas
     WHERE id_salida = $1
       AND estado NOT IN ('cancelada','anulada','rechazada')`,
    [idSalida]
  );
  return rows[0].total;
};

/* ─────────── Creación transaccional con cupos ─────────── */

/**
 * Crea la reserva y sus participantes en una sola transacción.
 * Bloquea la salida con FOR UPDATE y valida disponibilidad real.
 * El llamador debe pasar el precio de la salida (ya leído) o se lee aquí.
 */
export const crearConCupos = async (
  data: CreateReservaInput,
  idUsuario: number
): Promise<ReservaRow> => {
  return withTransaction(async (client) => {
    // 1) Bloqueo de la salida para evitar sobreventa
    const salidaRes = await client.query<{
      id_salida: number;
      id_paquete: number;
      fecha_salida: string;
      capacidad_maxima: number;
      precio: number;
      estado: string;
    }>(
      `SELECT id_salida, id_paquete, fecha_salida::text,
              capacidad_maxima, precio, estado
       FROM salidas_turisticas
       WHERE id_salida = $1
       FOR UPDATE`,
      [data.id_salida]
    );
    const salida = salidaRes.rows[0];
    if (!salida) throw new Error('Salida no encontrada');
    if (salida.estado !== 'programada') {
      throw new Error(`La salida está en estado '${salida.estado}' y no admite reservas`);
    }

    // 2) Validar fecha futura
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    if (new Date(salida.fecha_salida) < hoy) {
      throw new Error('No se puede reservar una salida en fecha pasada');
    }

    // 3) Cupos ocupados dentro de la transacción
    const ocupadosRes = await client.query<{ ocupados: number }>(
      `SELECT COALESCE(SUM(cantidad_personas), 0)::int AS ocupados
       FROM reservas
       WHERE id_salida = $1
         AND estado NOT IN ('cancelada','anulada','rechazada')`,
      [data.id_salida]
    );
    const ocupados = ocupadosRes.rows[0].ocupados;
    const disponibles = salida.capacidad_maxima - ocupados;

    if (data.cantidad_personas > disponibles) {
      throw new Error(
        `Cupos insuficientes (disponibles: ${disponibles}, solicitados: ${data.cantidad_personas})`
      );
    }

    // 4) Insertar reserva
    const precioUnitario = Number(salida.precio);
    const precioTotal = +(precioUnitario * data.cantidad_personas).toFixed(2);

    const ins = await client.query<ReservaRow>(
      `INSERT INTO reservas
        (id_usuario, id_salida, cantidad_personas, nombre_contacto, telefono_contacto,
         precio_unitario, precio_total, estado, observaciones)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'pendiente_pago',$8)
       RETURNING *`,
      [
        idUsuario,
        data.id_salida,
        data.cantidad_personas,
        data.nombre_contacto,
        data.telefono_contacto ?? null,
        precioUnitario,
        precioTotal,
        data.observaciones ?? null,
      ]
    );
    const reserva = ins.rows[0];

    // 5) Insertar participantes
    for (const p of data.participantes) {
      await client.query(
        `INSERT INTO participantes_reserva
          (id_reserva, nombres, apellidos, documento_identidad, telefono, correo)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [
          reserva.id_reserva,
          p.nombres,
          p.apellidos,
          p.documento_identidad ?? null,
          p.telefono ?? null,
          p.correo ?? null,
        ]
      );
    }

    return reserva;
  });
};

/* ─────────── Actualización de contacto (dueño) ─────────── */

export const updateContacto = async (
  id: number,
  data: UpdateReservaContactoInput
): Promise<ReservaRow | null> => {
  const campos: string[] = [];
  const vals: any[] = [];
  let i = 1;

  const asignables: (keyof UpdateReservaContactoInput)[] = [
    'nombre_contacto', 'telefono_contacto', 'observaciones',
  ];
  for (const campo of asignables) {
    if (data[campo] !== undefined) {
      campos.push(`${String(campo)} = $${i++}`);
      vals.push(data[campo]);
    }
  }
  if (campos.length === 0) return findById(id);

  const { rows } = await query<ReservaRow>(
    `UPDATE reservas SET ${campos.join(', ')} WHERE id_reserva = $${i} RETURNING *`,
    [...vals, id]
  );
  return rows[0] || null;
};

/* ─────────── Cambio de estado ─────────── */

export const setEstado = async (
  id: number,
  estado: string
): Promise<ReservaRow | null> => {
  const { rows } = await query<ReservaRow>(
    `UPDATE reservas SET estado = $1 WHERE id_reserva = $2 RETURNING *`,
    [estado, id]
  );
  return rows[0] || null;
};