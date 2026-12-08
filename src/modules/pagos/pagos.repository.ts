import { query, withTransaction } from '../../config/database';

/* ─────────── Interfaces ─────────── */

export interface PagoRow {
  id_pago: number;
  id_reserva: number;
  tipo_pago: string;
  monto: number;
  comprobante: string | null;
  estado: string;
  fecha_pago: Date;
  fecha_revision: Date | null;
}

export interface PagoDetalle extends PagoRow {
  reserva_codigo: string;
  reserva_estado: string;
  viajero_id: number;
  viajero_nombre: string;
  viajero_correo: string;
  salida_fecha: string;
  paquete_nombre: string;
  empresa_id: number;
  empresa_nombre: string;
  precio_total: number;
}

/* ─────────── Consultas ─────────── */

const BASE_SELECT = `
  SELECT p.*,
         r.codigo_reserva::text,
         r.estado            AS reserva_estado,
         r.id_usuario        AS viajero_id,
         r.precio_total,
         (u.nombres || ' ' || u.apellidos) AS viajero_nombre,
         u.correo            AS viajero_correo,
         st.fecha_salida::text AS salida_fecha,
         pk.nombre           AS paquete_nombre,
         e.id_empresa        AS empresa_id,
         e.nombre_comercial  AS empresa_nombre
  FROM pagos_reserva p
  JOIN reservas r             ON r.id_reserva  = p.id_reserva
  JOIN usuarios u             ON u.id_usuario  = r.id_usuario
  JOIN salidas_turisticas st  ON st.id_salida  = r.id_salida
  JOIN paquetes_turisticos pk ON pk.id_paquete = st.id_paquete
  JOIN empresas e             ON e.id_empresa  = pk.id_empresa
`;

export const findById = async (id: number): Promise<PagoRow | null> => {
  const { rows } = await query<PagoRow>(
    `SELECT * FROM pagos_reserva WHERE id_pago = $1`,
    [id]
  );
  return rows[0] || null;
};

export const findByReserva = async (idReserva: number): Promise<PagoRow[]> => {
  const { rows } = await query<PagoRow>(
    `SELECT * FROM pagos_reserva WHERE id_reserva = $1 ORDER BY fecha_pago DESC`,
    [idReserva]
  );
  return rows;
};

export const findDetalle = async (id: number): Promise<PagoDetalle | null> => {
  const { rows } = await query<PagoDetalle>(
    `${BASE_SELECT} WHERE p.id_pago = $1`,
    [id]
  );
  return rows[0] || null;
};

export const findAll = async (
  filtros: { estado?: string; id_reserva?: number; page: number; limit: number }
): Promise<{ items: PagoDetalle[]; total: number }> => {
  const cond: string[] = ['1=1'];
  const vals: any[] = [];
  let i = 1;

  if (filtros.estado)     { cond.push(`p.estado = $${i++}`);     vals.push(filtros.estado); }
  if (filtros.id_reserva) { cond.push(`p.id_reserva = $${i++}`); vals.push(filtros.id_reserva); }
  const where = `WHERE ${cond.join(' AND ')}`;

  const totalRes = await query<{ total: number }>(
    `SELECT COUNT(*)::int AS total FROM pagos_reserva p ${where}`,
    vals
  );

  const offset = (filtros.page - 1) * filtros.limit;
  const { rows } = await query<PagoDetalle>(
    `${BASE_SELECT} ${where} ORDER BY p.fecha_pago DESC
     LIMIT $${i++} OFFSET $${i++}`,
    [...vals, filtros.limit, offset]
  );

  return { items: rows, total: totalRes.rows[0].total };
};

/* ─────────── Suma de anticipos verificados para una reserva ─────────── */

export const sumAnticiposVerificados = async (idReserva: number): Promise<number> => {
  const { rows } = await query<{ total: string | null }>(
    `SELECT COALESCE(SUM(monto), 0)::text AS total
     FROM pagos_reserva
     WHERE id_reserva = $1 AND tipo_pago = 'anticipo' AND estado = 'verificado'`,
    [idReserva]
  );
  return Number(rows[0].total ?? 0);
};

export const existeAnticipoPendiente = async (idReserva: number): Promise<boolean> => {
  const { rows } = await query<{ total: number }>(
    `SELECT COUNT(*)::int AS total
     FROM pagos_reserva
     WHERE id_reserva = $1 AND tipo_pago = 'anticipo' AND estado IN ('pendiente','verificado')`,
    [idReserva]
  );
  return rows[0].total > 0;
};

/* ─────────── Registrar anticipo (transaccional) ─────────── */

/**
 * Inserta el pago y pasa la reserva a `pendiente_revision`.
 * El llamador valida monto y propiedad en el servicio.
 */
export const registrarAnticipo = async (data: {
  id_reserva: number;
  monto: number;
  comprobante: string;
}): Promise<PagoRow> => {
  return withTransaction(async (client) => {
    // Bloquea la reserva para evitar dobles registros
    const res = await client.query<{ id_reserva: number; estado: string }>(
      `SELECT id_reserva, estado FROM reservas WHERE id_reserva = $1 FOR UPDATE`,
      [data.id_reserva]
    );
    const reserva = res.rows[0];
    if (!reserva) throw new Error('Reserva no encontrada');

    if (!['pendiente_pago', 'pendiente_revision'].includes(reserva.estado)) {
      throw new Error(`La reserva está en estado '${reserva.estado}' y no admite anticipos`);
    }

    const ins = await client.query<PagoRow>(
      `INSERT INTO pagos_reserva
        (id_reserva, tipo_pago, monto, comprobante, estado)
       VALUES ($1,'anticipo',$2,$3,'pendiente')
       RETURNING *`,
      [data.id_reserva, data.monto, data.comprobante]
    );

    await client.query(
      `UPDATE reservas SET estado = 'pendiente_revision' WHERE id_reserva = $1`,
      [data.id_reserva]
    );

    return ins.rows[0];
  });
};

/* ─────────── Verificar pago (transaccional) ─────────── */

/**
 * Marca el pago como verificado/rechazado y ajusta el estado de la reserva:
 * - aprobado=true  → reserva `confirmada`
 * - aprobado=false → reserva `rechazada`
 */
export const verificar = async (
  idPago: number,
  aprobado: boolean
): Promise<{ pago: PagoRow; reserva_estado: string }> => {
  return withTransaction(async (client) => {
    const pRes = await client.query<PagoRow>(
      `SELECT * FROM pagos_reserva WHERE id_pago = $1 FOR UPDATE`,
      [idPago]
    );
    const pago = pRes.rows[0];
    if (!pago) throw new Error('Pago no encontrado');
    if (pago.estado !== 'pendiente') {
      throw new Error(`El pago ya está en estado '${pago.estado}'`);
    }

    const nuevoEstadoPago = aprobado ? 'verificado' : 'rechazado';
    const upd = await client.query<PagoRow>(
      `UPDATE pagos_reserva
       SET estado = $1, fecha_revision = NOW()
       WHERE id_pago = $2
       RETURNING *`,
      [nuevoEstadoPago, idPago]
    );

    const nuevoEstadoReserva = aprobado ? 'confirmada' : 'rechazada';
    await client.query(
      `UPDATE reservas SET estado = $1 WHERE id_reserva = $2`,
      [nuevoEstadoReserva, pago.id_reserva]
    );

    return { pago: upd.rows[0], reserva_estado: nuevoEstadoReserva };
  });
};

/* ─────────── Registrar reembolso (cancelación con penalización) ─────────── */

/**
 * Inserta un pago tipo "reembolso" con monto negativo NO aplica:
 * aquí registramos el reembolso como un pago con `tipo_pago='reembolso'`
 * y monto positivo (es lo que se devuelve al viajero).
 * El estado queda 'verificado' porque lo autoriza el superadmin.
 */
export const registrarReembolso = async (data: {
  id_reserva: number;
  monto: number;
  comprobante: string | null;
}): Promise<PagoRow> => {
  return withTransaction(async (client) => {
    const res = await client.query<{ id_reserva: number; estado: string }>(
      `SELECT id_reserva, estado FROM reservas WHERE id_reserva = $1 FOR UPDATE`,
      [data.id_reserva]
    );
    const reserva = res.rows[0];
    if (!reserva) throw new Error('Reserva no encontrada');

    const ins = await client.query<PagoRow>(
      `INSERT INTO pagos_reserva
        (id_reserva, tipo_pago, monto, comprobante, estado, fecha_revision)
       VALUES ($1,'reembolso',$2,$3,'verificado', NOW())
       RETURNING *`,
      [data.id_reserva, data.monto, data.comprobante]
    );

    return ins.rows[0];
  });
};