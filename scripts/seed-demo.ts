// scripts/seed-demo.ts
import bcrypt from 'bcrypt';
import { Pool } from 'pg';

/* ─────────────────────────────────────────────────────────────
 * Seed de empresa demo: "Andes Travel Bolivia"
 *  · 3 paquetes (Sorata, Coroico, Chulumani)
 *  · Actividades con horarios por salida
 *  · Servicios incluidos/no incluidos
 *  · 2 salidas futuras por paquete
 *  · 1 viajero demo con 1 reserva confirmada + 1 pendiente
 *  · Anticipo verificado en la reserva confirmada
 *
 * Idempotente: se puede ejecutar varias veces sin duplicar.
 * ───────────────────────────────────────────────────────────── */

const EMPRESA_NOMBRE = 'Andes Travel Bolivia';
const EMPRESA_NIT = '900123456-7';
const ADMIN_EMPRESA_CORREO = 'empresa@andes.bo';
const ADMIN_EMPRESA_PASS = 'Empresa123!';

const VIAJERO_CORREO = 'viajero@demo.bo';
const VIAJERO_PASS = 'Viajero123!';

/* ─────────── Helpers ─────────── */

const addDays = (d: Date, days: number): string => {
  const r = new Date(d);
  r.setDate(r.getDate() + days);
  return r.toISOString().slice(0, 10);
};

const findId = async (client: any, sql: string, params: any[]): Promise<number | null> => {
  const { rows } = await client.query(sql, params);
  return rows[0]?.id ?? null;
};

/* ─────────── Seed principal ─────────── */

export const seedEmpresaDemo = async (pool: Pool): Promise<void> => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    /* ── 1) Roles ─────────────────────────────────────── */
    const idRolEmpresa = await findId(
      client,
      `SELECT id_rol AS id FROM roles WHERE nombre = 'empresa'`,
      []
    );
    const idRolViajero = await findId(
      client,
      `SELECT id_rol AS id FROM roles WHERE nombre = 'viajero'`,
      []
    );
    if (!idRolEmpresa || !idRolViajero) {
      throw new Error("Roles 'empresa' o 'viajero' no existen. Ejecute primero el seed base.");
    }

    /* ── 2) Empresa ───────────────────────────────────── */
    let idEmpresa = await findId(
      client,
      `SELECT id_empresa AS id FROM empresas WHERE nit = $1`,
      [EMPRESA_NIT]
    );
    if (!idEmpresa) {
      const ins = await client.query(
        `INSERT INTO empresas
          (nombre_comercial, nit, descripcion, direccion, correo, telefono,
           sitio_web, redes_sociales, estado, verificada)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'activa',TRUE)
         RETURNING id_empresa AS id`,
        [
          EMPRESA_NOMBRE,
          EMPRESA_NIT,
          'Operadora turística especializada en el departamento de La Paz, con paquetes a Sorata, Coroico y Chulumani.',
          'Av. 6 de Agosto #1234, La Paz',
          'contacto@andes.bo',
          '+591 71234567',
          'https://andes.bo',
          JSON.stringify({ facebook: 'https://facebook.com/andestravel', instagram: 'https://instagram.com/andestravel' }),
        ]
      );
      idEmpresa = ins.rows[0].id;
      console.log(`   ✅ Empresa "${EMPRESA_NOMBRE}" creada (id=${idEmpresa})`);
    } else {
      console.log(`   ↪ Empresa "${EMPRESA_NOMBRE}" ya existía (id=${idEmpresa})`);
    }

    /* ── 3) Usuario administrador de la empresa ───────── */
    const hashEmpresa = await bcrypt.hash(ADMIN_EMPRESA_PASS, 10);
    const existeAdminEmp = await client.query(
      `SELECT 1 FROM usuarios WHERE correo = $1`,
      [ADMIN_EMPRESA_CORREO]
    );
    if (existeAdminEmp.rowCount === 0) {
      await client.query(
        `INSERT INTO usuarios (id_rol, id_empresa, nombres, apellidos, correo, password_hash, telefono)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [idRolEmpresa, idEmpresa, 'Andrea', 'Quispe', ADMIN_EMPRESA_CORREO, hashEmpresa, '+591 71234567']
      );
      console.log(`   ✅ Admin empresa: ${ADMIN_EMPRESA_CORREO} / ${ADMIN_EMPRESA_PASS}`);
    } else {
      await client.query(
        `UPDATE usuarios SET password_hash = $1, id_empresa = $2 WHERE correo = $3`,
        [hashEmpresa, idEmpresa, ADMIN_EMPRESA_CORREO]
      );
      console.log(`   ↪ Admin empresa ya existía; hash sincronizado`);
    }

    /* ── 4) Viajero demo ──────────────────────────────── */
    const hashViajero = await bcrypt.hash(VIAJERO_PASS, 10);
    let idViajero = await findId(
      client,
      `SELECT id_usuario AS id FROM usuarios WHERE correo = $1`,
      [VIAJERO_CORREO]
    );
    if (!idViajero) {
      const ins = await client.query(
        `INSERT INTO usuarios (id_rol, nombres, apellidos, correo, password_hash, telefono)
         VALUES ($1,$2,$3,$4,$5,$6) RETURNING id_usuario AS id`,
        [idRolViajero, 'Luis', 'Mamani', VIAJERO_CORREO, hashViajero, '+591 70000001']
      );
      idViajero = ins.rows[0].id;
      console.log(`   ✅ Viajero: ${VIAJERO_CORREO} / ${VIAJERO_PASS}`);
    } else {
      await client.query(`UPDATE usuarios SET password_hash = $1 WHERE id_usuario = $2`, [hashViajero, idViajero]);
      console.log(`   ↪ Viajero ya existía; hash sincronizado`);
    }

    /* ── 5) Ubicaciones de referencia ─────────────────── */
    const idsUbi: Record<string, { dep: number; mun: number }> = {};
    for (const nombre of ['La Paz', 'Sorata', 'Coroico', 'Chulumani']) {
      if (nombre === 'La Paz') {
        const idDep = await findId(client, `SELECT id_departamento AS id FROM departamentos WHERE nombre = $1`, [nombre]);
        if (!idDep) throw new Error('Departamento La Paz no existe');
        const idMun = await findId(
          client,
          `SELECT id_municipio AS id FROM municipios WHERE id_departamento = $1 AND nombre = $2`,
          [idDep, 'La Paz']
        );
        idsUbi[nombre] = { dep: idDep, mun: idMun! };
      } else {
        const row = await client.query(
          `SELECT m.id_municipio, m.id_departamento
           FROM municipios m WHERE m.nombre = $1 LIMIT 1`,
          [nombre]
        );
        if (row.rowCount === 0) throw new Error(`Municipio ${nombre} no existe. Ejecute seed base.`);
        idsUbi[nombre] = { dep: row.rows[0].id_departamento, mun: row.rows[0].id_municipio };
      }
    }

    /* ── 6) Catálogos auxiliares (actividades / servicios) ─ */
    const idActividad = async (nombre: string): Promise<number> => {
      const r = await client.query(
        `SELECT id_actividad AS id FROM actividades WHERE LOWER(nombre) = LOWER($1)`,
        [nombre]
      );
      if (r.rowCount === 0) {
        const ins = await client.query(
          `INSERT INTO actividades (nombre, descripcion) VALUES ($1,$2) RETURNING id_actividad AS id`,
          [nombre, null]
        );
        return ins.rows[0].id;
      }
      return r.rows[0].id;
    };
    const idServicio = async (nombre: string): Promise<number> => {
      const r = await client.query(
        `SELECT id_servicio AS id FROM servicios WHERE LOWER(nombre) = LOWER($1)`,
        [nombre]
      );
      if (r.rowCount === 0) {
        const ins = await client.query(
          `INSERT INTO servicios (nombre, descripcion) VALUES ($1,$2) RETURNING id_servicio AS id`,
          [nombre, null]
        );
        return ins.rows[0].id;
      }
      return r.rows[0].id;
    };

    /* ── 7) Definición de los 3 paquetes ──────────────── */
    type PaqueteDemo = {
      nombre: string;
      descripcion: string;
      duracion: string;
      destino: 'Sorata' | 'Coroico' | 'Chulumani';
      actividades: Array<{ nombre: string; descripcion: string; orden: number; horarios: Array<{ inicio: string; fin: string }> }>;
      servicios: Array<{ nombre: string; incluido: boolean; detalle: string }>;
      salidas: Array<{ diasDesdeHoy: number; capacidad: number; precio: number }>;
    };

    const paquetes: PaqueteDemo[] = [
      {
        nombre: 'Sorata Mágico — 2 días',
        descripcion: 'Escapada de dos días a Sorata con caminata al mirador, visita cultural y paseo por la plaza principal.',
        duracion: '2 días / 1 noche',
        destino: 'Sorata',
        actividades: [
          { nombre: 'Caminata guiada', descripcion: 'Sendero hacia el mirador natural', orden: 1, horarios: [{ inicio: '08:00', fin: '11:00' }] },
          { nombre: 'Visita a mirador', descripcion: 'Parada panorámica con guía local', orden: 2, horarios: [{ inicio: '11:30', fin: '13:00' }] },
          { nombre: 'Visita cultural', descripcion: 'Recorrido por la comunidad y su historia', orden: 3, horarios: [{ inicio: '15:00', fin: '17:00' }] },
        ],
        servicios: [
          { nombre: 'Transporte', incluido: true, detalle: 'Ida y vuelta desde La Paz' },
          { nombre: 'Guía local', incluido: true, detalle: 'Guía certificado en español' },
          { nombre: 'Almuerzo', incluido: true, detalle: 'Almuerzo típico del día 1' },
          { nombre: 'Hospedaje', incluido: true, detalle: 'Alojamiento rural 1 noche' },
          { nombre: 'Entradas', incluido: false, detalle: 'Entradas a atractivos no incluidas' },
        ],
        salidas: [
          { diasDesdeHoy: 14, capacidad: 12, precio: 380 },
          { diasDesdeHoy: 30, capacidad: 12, precio: 380 },
        ],
      },
      {
        nombre: 'Coroico Aventura — Full Day',
        descripcion: 'Día completo en Coroico con caminata por la selva, avistamiento de aves y paseo por el pueblo.',
        duracion: '1 día',
        destino: 'Coroico',
        actividades: [
          { nombre: 'Caminata guiada', descripcion: 'Sendero de selva con guía', orden: 1, horarios: [{ inicio: '07:30', fin: '10:30' }] },
          { nombre: 'Avistamiento de aves', descripcion: 'Observación de aves nativas', orden: 2, horarios: [{ inicio: '11:00', fin: '12:00' }] },
          { nombre: 'Visita cultural', descripcion: 'Recorrido por el pueblo de Coroico', orden: 3, horarios: [{ inicio: '14:00', fin: '16:00' }] },
        ],
        servicios: [
          { nombre: 'Transporte', incluido: true, detalle: 'Ida y vuelta desde La Paz' },
          { nombre: 'Guía local', incluido: true, detalle: 'Guía bilingüe' },
          { nombre: 'Almuerzo', incluido: true, detalle: 'Almuerzo típico' },
          { nombre: 'Seguro de viaje', incluido: true, detalle: 'Cobertura básica' },
          { nombre: 'Hospedaje', incluido: false, detalle: 'No aplica (full day)' },
        ],
        salidas: [
          { diasDesdeHoy: 10, capacidad: 15, precio: 250 },
          { diasDesdeHoy: 25, capacidad: 15, precio: 250 },
        ],
      },
      {
        nombre: 'Chulumani Verde — 2 días',
        descripcion: 'Fin de semana en Chulumani: caminata, paseo en bote y visita a una finca local.',
        duracion: '2 días / 1 noche',
        destino: 'Chulumani',
        actividades: [
          { nombre: 'Caminata guiada', descripcion: 'Sendero entre plantaciones', orden: 1, horarios: [{ inicio: '09:00', fin: '11:30' }] },
          { nombre: 'Paseo en bote', descripcion: 'Navegación breve por el río', orden: 2, horarios: [{ inicio: '13:00', fin: '14:30' }] },
          { nombre: 'Visita cultural', descripcion: 'Finca local y tradiciones', orden: 3, horarios: [{ inicio: '16:00', fin: '18:00' }] },
        ],
        servicios: [
          { nombre: 'Transporte', incluido: true, detalle: 'Ida y vuelta desde La Paz' },
          { nombre: 'Guía local', incluido: true, detalle: 'Guía local certificado' },
          { nombre: 'Almuerzo', incluido: true, detalle: 'Almuerzo día 1' },
          { nombre: 'Desayuno', incluido: true, detalle: 'Desayuno día 2' },
          { nombre: 'Hospedaje', incluido: true, detalle: 'Alojamiento en finca' },
        ],
        salidas: [
          { diasDesdeHoy: 18, capacidad: 10, precio: 420 },
          { diasDesdeHoy: 40, capacidad: 10, precio: 420 },
        ],
      },
    ];

    /* ── 8) Crear cada paquete con sus dependencias ───── */
    const salidasCreadas: Array<{
      id_salida: number;
      id_paquete: number;
      precio: number;
      fecha_salida: string;
      paquete_nombre: string;
    }> = [];

    for (const p of paquetes) {
      /* 8.1) ¿Ya existe el paquete? */
      let idPaquete = await findId(
        client,
        `SELECT id_paquete AS id FROM paquetes_turisticos
         WHERE id_empresa = $1 AND nombre = $2`,
        [idEmpresa, p.nombre]
      );

      if (!idPaquete) {
        const ins = await client.query(
          `INSERT INTO paquetes_turisticos (
             id_empresa, id_departamento_destino, id_municipio_destino,
             id_departamento_origen, id_municipio_origen,
             nombre, descripcion, duracion,
             estado, estado_aprobacion,
             fecha_publicacion, fecha_solicitud_aprobacion, fecha_revision
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'activo','aprobado',NOW(),NOW(),NOW())
           RETURNING id_paquete AS id`,
          [
            idEmpresa,
            idsUbi[p.destino].dep,
            idsUbi[p.destino].mun,
            idsUbi['La Paz'].dep,
            idsUbi['La Paz'].mun,
            p.nombre,
            p.descripcion,
            p.duracion,
          ]
        );
        idPaquete = ins.rows[0].id;
        console.log(`     ✅ Paquete "${p.nombre}" creado (id=${idPaquete})`);
      } else {
        console.log(`     ↪ Paquete "${p.nombre}" ya existía (id=${idPaquete})`);
      }

      /* 8.2) Imágenes placeholder */
      const imgs = await client.query(
        `SELECT COUNT(*)::int AS total FROM imagenes_paquetes WHERE id_paquete = $1`,
        [idPaquete]
      );
      if (imgs.rows[0].total === 0) {
        await client.query(
          `INSERT INTO imagenes_paquetes (id_paquete, ruta_imagen, descripcion, es_portada)
           VALUES ($1,$2,$3,TRUE), ($1,$4,$5,FALSE)`,
          [
            idPaquete,
            `uploads/paquetes/demo-${idPaquete}-portada.jpg`,
            `Portada de ${p.nombre}`,
            `uploads/paquetes/demo-${idPaquete}-2.jpg`,
            `Imagen secundaria de ${p.nombre}`,
          ]
        );
      }

      /* 8.3) Actividades del paquete (con id estable para horarios) */
      const idPaqueteActividad: Record<string, number> = {};
      for (const a of p.actividades) {
        const idAct = await idActividad(a.nombre);
        let idPa = await findId(
          client,
          `SELECT id_paquete_actividad AS id FROM paquete_actividades
           WHERE id_paquete = $1 AND id_actividad = $2`,
          [idPaquete, idAct]
        );
        if (!idPa) {
          const ins = await client.query(
            `INSERT INTO paquete_actividades (id_paquete, id_actividad, descripcion, orden)
             VALUES ($1,$2,$3,$4) RETURNING id_paquete_actividad AS id`,
            [idPaquete, idAct, a.descripcion, a.orden]
          );
          idPa = ins.rows[0].id;
        } else {
          await client.query(
            `UPDATE paquete_actividades SET descripcion = $1, orden = $2 WHERE id_paquete_actividad = $3`,
            [a.descripcion, a.orden, idPa]
          );
        }
        if (idPa === null) {
          throw new Error(`No se pudo obtener el id de la actividad "${a.nombre}" del paquete.`);
        }
        idPaqueteActividad[a.nombre] = idPa;
      }

      /* 8.4) Servicios del paquete */
      for (const s of p.servicios) {
        const idServ = await idServicio(s.nombre);
        const existe = await client.query(
          `SELECT 1 FROM paquete_servicios WHERE id_paquete = $1 AND id_servicio = $2`,
          [idPaquete, idServ]
        );
        if (existe.rowCount === 0) {
          await client.query(
            `INSERT INTO paquete_servicios (id_paquete, id_servicio, incluido, detalle)
             VALUES ($1,$2,$3,$4)`,
            [idPaquete, idServ, s.incluido, s.detalle]
          );
        } else {
          await client.query(
            `UPDATE paquete_servicios SET incluido = $1, detalle = $2
             WHERE id_paquete = $3 AND id_servicio = $4`,
            [s.incluido, s.detalle, idPaquete, idServ]
          );
        }
      }

      /* 8.5) Salidas + horarios */
      for (const s of p.salidas) {
        const fechaSalida = addDays(new Date(), s.diasDesdeHoy);
        const fechaRetorno = addDays(new Date(), s.diasDesdeHoy + (p.duracion.includes('2 días') ? 1 : 0));

        let idSalida = await findId(
          client,
          `SELECT id_salida AS id FROM salidas_turisticas
           WHERE id_paquete = $1 AND fecha_salida = $2`,
          [idPaquete, fechaSalida]
        );
        if (!idSalida) {
          const ins = await client.query(
            `INSERT INTO salidas_turisticas
              (id_paquete, fecha_salida, fecha_retorno, hora_salida, hora_retorno,
               capacidad_maxima, precio, estado)
             VALUES ($1,$2,$3,$4,$5,$6,$7,'programada')
             RETURNING id_salida AS id`,
            [idPaquete, fechaSalida, fechaRetorno, '07:00', '20:00', s.capacidad, s.precio]
          );
          idSalida = ins.rows[0].id;
          console.log(`       ✅ Salida ${fechaSalida} (id=${idSalida}, precio=${s.precio})`);
        } else {
          console.log(`       ↪ Salida ${fechaSalida} ya existía (id=${idSalida})`);
        }

        salidasCreadas.push({
          id_salida: idSalida!,
          id_paquete: idPaquete!,
          precio: s.precio,
          fecha_salida: fechaSalida,
          paquete_nombre: p.nombre,
        });

        /* Horarios de cada actividad en esta salida */
        for (const a of p.actividades) {
          const idPa = idPaqueteActividad[a.nombre];
          for (const h of a.horarios) {
            const existe = await client.query(
              `SELECT 1 FROM horarios_actividades
               WHERE id_salida = $1 AND id_paquete_actividad = $2 AND hora_inicio = $3`,
              [idSalida, idPa, h.inicio]
            );
            if (existe.rowCount === 0) {
              await client.query(
                `INSERT INTO horarios_actividades
                  (id_salida, id_paquete_actividad, hora_inicio, hora_fin, observaciones)
                 VALUES ($1,$2,$3,$4,$5)`,
                [idSalida, idPa, h.inicio, h.fin, null]
              );
            }
          }
        }
      }
    }

    /* ── 9) Reservas de demostración del viajero ──────── */
    if (salidasCreadas.length >= 2) {
      const salidaConfirmada = salidasCreadas[0];
      const salidaPendiente = salidasCreadas[2] ?? salidasCreadas[1];

      /* 9.1) Reserva CONFIRMADA con anticipo verificado */
      let idReservaConf = await findId(
        client,
        `SELECT id_reserva AS id FROM reservas
         WHERE id_usuario = $1 AND id_salida = $2`,
        [idViajero, salidaConfirmada.id_salida]
      );
      if (!idReservaConf) {
        const cantidad = 2;
        const precioUnitario = salidaConfirmada.precio;
        const precioTotal = +(precioUnitario * cantidad).toFixed(2);

        const ins = await client.query(
          `INSERT INTO reservas (
             id_usuario, id_salida, cantidad_personas, nombre_contacto, telefono_contacto,
             precio_unitario, precio_total, estado, observaciones
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,'confirmada',$8)
           RETURNING id_reserva AS id`,
          [
            idViajero,
            salidaConfirmada.id_salida,
            cantidad,
            'Luis Mamani',
            '+591 70000001',
            precioUnitario,
            precioTotal,
            'Reserva de prueba',
          ]
        );
        idReservaConf = ins.rows[0].id;

        await client.query(
          `INSERT INTO participantes_reserva (id_reserva, nombres, apellidos, documento_identidad, telefono, correo)
           VALUES ($1,$2,$3,$4,$5,$6), ($1,$7,$8,$9,$10,$11)`,
          [
            idReservaConf,
            'Luis', 'Mamani', '1234567 LP', '+591 70000001', VIAJERO_CORREO,
            'María', 'Condori', '2345678 LP', '+591 70000002', 'maria@demo.bo',
          ]
        );

        const anticipo = +(precioTotal * 0.5).toFixed(2);
        await client.query(
          `INSERT INTO pagos_reserva (id_reserva, tipo_pago, monto, comprobante, estado, fecha_revision)
           VALUES ($1,'anticipo',$2,$3,'verificado', NOW())`,
          [idReservaConf, anticipo, 'uploads/comprobantes/demo-anticipo-1.pdf']
        );
        console.log(`     ✅ Reserva CONFIRMADA: ${cantidad} pers. en "${salidaConfirmada.paquete_nombre}" (Bs ${precioTotal})`);
      } else {
        console.log(`     ↪ Reserva confirmada ya existía (id=${idReservaConf})`);
      }

      /* 9.2) Reserva PENDIENTE de pago */
      let idReservaPend = await findId(
        client,
        `SELECT id_reserva AS id FROM reservas
         WHERE id_usuario = $1 AND id_salida = $2`,
        [idViajero, salidaPendiente.id_salida]
      );
      if (!idReservaPend) {
        const cantidad = 1;
        const precioUnitario = salidaPendiente.precio;
        const precioTotal = +(precioUnitario * cantidad).toFixed(2);

        const ins = await client.query(
          `INSERT INTO reservas (
             id_usuario, id_salida, cantidad_personas, nombre_contacto, telefono_contacto,
             precio_unitario, precio_total, estado, observaciones
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,'pendiente_pago',$8)
           RETURNING id_reserva AS id`,
          [
            idViajero,
            salidaPendiente.id_salida,
            cantidad,
            'Luis Mamani',
            '+591 70000001',
            precioUnitario,
            precioTotal,
            'Reserva demo pendiente de comprobante',
          ]
        );
        idReservaPend = ins.rows[0].id;

        await client.query(
          `INSERT INTO participantes_reserva (id_reserva, nombres, apellidos, documento_identidad, telefono, correo)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [idReservaPend, 'Luis', 'Mamani', '1234567 LP', '+591 70000001', VIAJERO_CORREO]
        );
        console.log(`     ✅ Reserva PENDIENTE: ${cantidad} pers. en "${salidaPendiente.paquete_nombre}" (Bs ${precioTotal})`);
      } else {
        console.log(`     ↪ Reserva pendiente ya existía (id=${idReservaPend})`);
      }
    }

    await client.query('COMMIT');
    console.log('');
    console.log('═══════════════════════════════════════════════════════');
    console.log('✅ Empresa DEMO lista');
    console.log(`   Empresa:   ${EMPRESA_NOMBRE}`);
    console.log(`   Admin:     ${ADMIN_EMPRESA_CORREO} / ${ADMIN_EMPRESA_PASS}`);
    console.log(`   Viajero:   ${VIAJERO_CORREO} / ${VIAJERO_PASS}`);
    console.log(`   3 paquetes aprobados, 6 salidas futuras, reservas demo creadas.`);
    console.log('═══════════════════════════════════════════════════════');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};