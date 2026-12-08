import { query, withTransaction } from '../../config/database';
import type {
  GenerarLiquidacionInput,
  ListLiquidacionesQuery,
} from './liquidaciones.schemas';

/* ─────────── Interfaces ─────────── */

export interface LiquidacionRow {
  id_liquidacion: number;
  id_salida: number;
  monto_recaudado: number;
  porcentaje_comision: number;
  monto_comision: number;
  monto_empresa: number;
  fecha_programada: string;
  fecha_transferencia: Date | null;
  comprobante_transferencia: string | null;
  estado: string;
}

export interface LiquidacionDetalle extends LiquidacionRow {
  salida_fecha: string;
  paquete_nombre: string;
  empresa_id: number;
  empresa_nombre: string;
}

/* ─────────── Consultas ─────────── */

export const findById = async (id: number): Promise<LiquidacionRow | null> => {
  const { rows } = await query<LiquidacionRow>(
    `SELECT * FROM liquidaciones_empresas WHERE id_liquidacion = $1`,
    [id]
  );
  return rows[0] || null;
};

export const findBySalida = async (idSalida: number): Promise<LiquidacionRow | null> => {
  const { rows } = await query<LiquidacionRow>(
    `SELECT * FROM liquidaciones_empresas WHERE id_salida = $1`,
    [idSalida]
  );
  return rows[0] || null;
};

export const findDetalle = async (id: number): Promise<LiquidacionDetalle | null> => {
  const { rows } = await query<LiquidacionDetalle>(
    `SELECT l.*,
            st.fecha_salida::text AS salida_fecha,
            p.nombre             AS paquete_nombre,
            e.id_empresa         AS empresa_id,
            e.nombre_comercial   AS empresa_nombre
     FROM liquidaciones_empresas l
     JOIN salidas_turisticas st  ON st.id_salida  = l.id_salida
     JOIN paquetes_turisticos p  ON p.id_paquete  = st.id_paquete
     JOIN empresas e             ON e.id_empresa  = p.id_empresa
     WHERE l.id_liquidacion = $1`,
    [id]
  );
  return rows[0] || null;
};

export const findAll = async (
  filtros: ListLiquidacionesQuery
): Promise<{ items: LiquidacionDetalle[]; total: number }> => {
  const cond: string[] = ['1=1'];
  const vals: any[] = [];
  let i = 1;

  if (filtros.estado) {
    cond.push(`l.estado = $${i++}`);
    vals.push(filtros.estado);
  }
  if (filtros.id_empresa) {
    cond.push(`e.id_empresa = $${i++}`);
    vals.push(filtros.id_empresa);
  }
  const where = `WHERE ${cond.join(' AND ')}`;

  const totalRes = await query<{ total: number }>(
    `SELECT COUNT(*)::int AS total
     FROM liquidaciones_empresas l
     JOIN salidas_turisticas st  ON st.id_salida  = l.id_salida
     JOIN paquetes_turisticos p  ON p.id_paquete  = st.id_paquete
     JOIN empresas e             ON e.id_empresa  = p.id_empresa
     ${where}`,
    vals
  );

  const offset = (filtros.page - 1) * filtros.limit;
  const { rows } = await query<LiquidacionDetalle>(
    `SELECT l.*,
            st.fecha_salida::text AS salida_fecha,
            p.nombre             AS paquete_nombre,
            e.id_empresa         AS empresa_id,
            e.nombre_comercial   AS empresa_nombre
     FROM liquidaciones_empresas l
     JOIN salidas_turisticas st  ON st.id_salida  = l.id_salida
     JOIN paquetes_turisticos p  ON p.id_paquete  = st.id_paquete
     JOIN empresas e             ON e.id_empresa  = p.id_empresa
     ${where}
     ORDER BY l.fecha_programada DESC, l.id_liquidacion DESC
     LIMIT $${i++} OFFSET $${i++}`,
    [...vals, filtros.limit, offset]
  );

  return { items: rows, total: totalRes.rows[0].total };
};

/* ─────────── Base del cálculo ─────────── */

/**
 * Suma de anticipos verificados de una salida (lo recaudado por la plataforma).
 * Se calcula siempre al momento de generar la liquidación (nunca desde caché).
 */
export const sumAnticiposVerificadosSalida = async (idSalida: number): Promise<number> => {
  const { rows } = await query<{ total: string | null }>(
    `SELECT COALESCE(SUM(p.monto), 0)::text AS total
     FROM pagos_reserva p
     JOIN reservas r ON r.id_reserva = p.id_reserva
     WHERE r.id_salida = $1
       AND r.estado = 'confirmada'
       AND p.tipo_pago = 'anticipo'
       AND p.estado = 'verificado'`,
    [idSalida]
  );
  return Number(rows[0].total ?? 0);
};

/* ─────────── Generar liquidación (transaccional) ─────────── */

export const generar = async (
  data: GenerarLiquidacionInput,
  porcentajeComision: number,
  fechaProgramada: string
): Promise<LiquidacionRow> => {
  return withTransaction(async (client) => {
    // Evitar duplicado (id_salida no es UNIQUE en la tabla, se controla aquí)
    const existe = await client.query<{ id_liquidacion: number }>(
      `SELECT id_liquidacion FROM liquidaciones_empresas WHERE id_salida = $1`,
      [data.id_salida]
    );
    if (existe.rows[0]) {
      throw new Error('Ya existe una liquidación para esta salida');
    }

    // Recalcular monto recaudado dentro de la transacción
    const totalRes = await client.query<{ total: string }>(
      `SELECT COALESCE(SUM(p.monto), 0)::text AS total
       FROM pagos_reserva p
       JOIN reservas r ON r.id_reserva = p.id_reserva
       WHERE r.id_salida = $1
         AND r.estado = 'confirmada'
         AND p.tipo_pago = 'anticipo'
         AND p.estado = 'verificado'`,
      [data.id_salida]
    );
    const montoRecaudado = Number(totalRes.rows[0].total);
    if (montoRecaudado <= 0) {
      throw new Error('No hay anticipos verificados para liquidar en esta salida');
    }

    const montoComision = +(montoRecaudado * porcentajeComision).toFixed(2);
    const montoEmpresa = +(montoRecaudado - montoComision).toFixed(2);

    const ins = await client.query<LiquidacionRow>(
      `INSERT INTO liquidaciones_empresas
        (id_salida, monto_recaudado, porcentaje_comision, monto_comision,
         monto_empresa, fecha_programada, estado)
       VALUES ($1,$2,$3,$4,$5,$6,'programada')
       RETURNING *`,
      [
        data.id_salida,
        montoRecaudado,
        porcentajeComision,
        montoComision,
        montoEmpresa,
        fechaProgramada,
      ]
    );
    return ins.rows[0];
  });
};

/* ─────────── Registrar transferencia ─────────── */

export const registrarTransferencia = async (
  id: number,
  comprobante: string | null
): Promise<LiquidacionRow | null> => {
  return withTransaction(async (client) => {
    const liqRes = await client.query<LiquidacionRow>(
      `SELECT * FROM liquidaciones_empresas WHERE id_liquidacion = $1 FOR UPDATE`,
      [id]
    );
    const liq = liqRes.rows[0];
    if (!liq) return null;

    if (liq.estado !== 'programada') {
      throw new Error(`La liquidación está en estado '${liq.estado}'`);
    }

    const upd = await client.query<LiquidacionRow>(
      `UPDATE liquidaciones_empresas
       SET estado = 'transferida',
           fecha_transferencia = NOW(),
           comprobante_transferencia = $1
       WHERE id_liquidacion = $2
       RETURNING *`,
      [comprobante, id]
    );
    return upd.rows[0] || null;
  });
};