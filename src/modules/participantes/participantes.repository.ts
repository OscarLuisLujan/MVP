import { query, withTransaction } from '../../config/database';
import type {
  CreateParticipanteInput,
  UpdateParticipanteInput,
} from './participantes.schemas';

export interface ParticipanteRow {
  id_participante: number;
  id_reserva: number;
  nombres: string;
  apellidos: string;
  documento_identidad: string | null;
  telefono: string | null;
  correo: string | null;
}

export const findByReserva = async (idReserva: number): Promise<ParticipanteRow[]> => {
  const { rows } = await query<ParticipanteRow>(
    `SELECT * FROM participantes_reserva
     WHERE id_reserva = $1
     ORDER BY id_participante`,
    [idReserva]
  );
  return rows;
};

export const findById = async (id: number): Promise<ParticipanteRow | null> => {
  const { rows } = await query<ParticipanteRow>(
    `SELECT * FROM participantes_reserva WHERE id_participante = $1`,
    [id]
  );
  return rows[0] || null;
};

export const countByReserva = async (idReserva: number): Promise<number> => {
  const { rows } = await query<{ total: number }>(
    `SELECT COUNT(*)::int AS total
     FROM participantes_reserva WHERE id_reserva = $1`,
    [idReserva]
  );
  return rows[0].total;
};

/**
 * Añade un participante validando que no se exceda cantidad_personas.
 * Incrementa cantidad_personas de la reserva en 1.
 */
export const create = async (
  data: CreateParticipanteInput
): Promise<ParticipanteRow> => {
  return withTransaction(async (client) => {
    const reservaRes = await client.query<{
      id_reserva: number;
      cantidad_personas: number;
      estado: string;
      id_salida: number;
    }>(
      `SELECT id_reserva, cantidad_personas, estado, id_salida
       FROM reservas WHERE id_reserva = $1 FOR UPDATE`,
      [data.id_reserva]
    );
    const reserva = reservaRes.rows[0];
    if (!reserva) throw new Error('Reserva no encontrada');

    if (!['pendiente_pago', 'pendiente_revision'].includes(reserva.estado)) {
      throw new Error(`No se pueden añadir participantes a una reserva en estado '${reserva.estado}'`);
    }

    const actualesRes = await client.query<{ total: number }>(
      `SELECT COUNT(*)::int AS total
       FROM participantes_reserva WHERE id_reserva = $1`,
      [data.id_reserva]
    );
    const actuales = actualesRes.rows[0].total;

    if (actuales + 1 > reserva.cantidad_personas) {
      throw new Error(
        `La reserva admite ${reserva.cantidad_personas} participantes y ya tiene ${actuales}`
      );
    }

    // Validar cupo real de la salida (por si la reserva ya estaba al límite)
    const salidaRes = await client.query<{ capacidad_maxima: number; ocupados: number }>(
      `SELECT st.capacidad_maxima,
              COALESCE((SELECT SUM(r.cantidad_personas)
                        FROM reservas r
                        WHERE r.id_salida = st.id_salida
                          AND r.estado NOT IN ('cancelada','anulada','rechazada')
                          AND r.id_reserva <> $2), 0)::int AS ocupados
       FROM salidas_turisticas st
       WHERE st.id_salida = $1
       FOR UPDATE`,
      [reserva.id_salida, reserva.id_reserva]
    );
    const cap = salidaRes.rows[0].capacidad_maxima;
    const ocupadosOtros = salidaRes.rows[0].ocupados;
    if (ocupadosOtros + 1 > cap) {
      throw new Error('La salida ya no tiene cupos disponibles');
    }

    const ins = await client.query<ParticipanteRow>(
      `INSERT INTO participantes_reserva
        (id_reserva, nombres, apellidos, documento_identidad, telefono, correo)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [
        data.id_reserva,
        data.nombres,
        data.apellidos,
        data.documento_identidad ?? null,
        data.telefono ?? null,
        data.correo ?? null,
      ]
    );

    // Ajuste de cantidad_personas y precio_total para mantener coherencia
    await client.query(
      `UPDATE reservas
       SET cantidad_personas = cantidad_personas + 1,
           precio_total = precio_unitario * (cantidad_personas + 1)
       WHERE id_reserva = $1`,
      [data.id_reserva]
    );

    return ins.rows[0];
  });
};

export const update = async (
  id: number,
  data: UpdateParticipanteInput
): Promise<ParticipanteRow | null> => {
  const campos: string[] = [];
  const vals: any[] = [];
  let i = 1;

  const asignables: (keyof UpdateParticipanteInput)[] = [
    'nombres', 'apellidos', 'documento_identidad', 'telefono', 'correo',
  ];
  for (const campo of asignables) {
    if (data[campo] !== undefined) {
      campos.push(`${String(campo)} = $${i++}`);
      vals.push(data[campo]);
    }
  }
  if (campos.length === 0) return findById(id);

  const { rows } = await query<ParticipanteRow>(
    `UPDATE participantes_reserva SET ${campos.join(', ')}
     WHERE id_participante = $${i} RETURNING *`,
    [...vals, id]
  );
  return rows[0] || null;
};

/**
 * Elimina un participante y descuenta la cantidad_personas de la reserva.
 * Si es el último participante, se rechaza la operación (la reserva quedaría sin integrantes).
 */
export const remove = async (id: number): Promise<boolean> => {
  return withTransaction(async (client) => {
    const pRes = await client.query<ParticipanteRow>(
      `SELECT * FROM participantes_reserva WHERE id_participante = $1`,
      [id]
    );
    const p = pRes.rows[0];
    if (!p) return false;

    const reservaRes = await client.query<{
      id_reserva: number;
      cantidad_personas: number;
      estado: string;
      precio_unitario: number;
    }>(
      `SELECT id_reserva, cantidad_personas, estado, precio_unitario
       FROM reservas WHERE id_reserva = $1 FOR UPDATE`,
      [p.id_reserva]
    );
    const reserva = reservaRes.rows[0];
    if (!['pendiente_pago', 'pendiente_revision'].includes(reserva.estado)) {
      throw new Error(`No se pueden eliminar participantes de una reserva en estado '${reserva.estado}'`);
    }

    const totalRes = await client.query<{ total: number }>(
      `SELECT COUNT(*)::int AS total FROM participantes_reserva WHERE id_reserva = $1`,
      [p.id_reserva]
    );
    if (totalRes.rows[0].total <= 1) {
      throw new Error('No se puede eliminar al último participante de la reserva');
    }

    await client.query(
      `DELETE FROM participantes_reserva WHERE id_participante = $1`,
      [id]
    );

    await client.query(
      `UPDATE reservas
       SET cantidad_personas = cantidad_personas - 1,
           precio_total = precio_unitario * (cantidad_personas - 1)
       WHERE id_reserva = $1`,
      [p.id_reserva]
    );

    return true;
  });
};