import { query, withTransaction } from '../../config/database';

/* ─────────── Interfaces ─────────── */

export interface EmpresaRow {
  id_empresa: number;
  nombre_comercial: string;
  nit: string | null;
  descripcion: string | null;
  direccion: string | null;
  correo: string | null;
  telefono: string | null;
  sitio_web: string | null;
  redes_sociales: Record<string, string> | null;
  logotipo: string | null;
  estado: string;
  verificada: boolean;
  fecha_registro: Date;
}

export interface EmpresaConAdmin extends EmpresaRow {
  admin_id_usuario: number | null;
  admin_nombres: string | null;
  admin_apellidos: string | null;
  admin_correo: string | null;
}

export type UpdateEmpresaInput = Partial<Pick<EmpresaRow,
  | 'nombre_comercial'
  | 'nit'
  | 'descripcion'
  | 'direccion'
  | 'correo'
  | 'telefono'
  | 'sitio_web'
  | 'redes_sociales'
  | 'logotipo'
>>;

export interface CreateEmpresaInput {
  nombre_comercial: string;
  nit?: string | null;
  descripcion?: string | null;
  direccion?: string | null;
  correo?: string | null;
  telefono?: string | null;
  sitio_web?: string | null;
  redes_sociales?: Record<string, string> | null;
  logotipo?: string | null;
  verificada?: boolean;
  admin: {
    nombres: string;
    apellidos: string;
    correo: string;
    password_hash: string;
    telefono?: string;
  };
}

/* ─────────── Consultas ─────────── */

export const findAll = async (filtros: {
  verificadas?: boolean;
  estado?: string;
  q?: string;
}): Promise<EmpresaRow[]> => {
  const cond: string[] = [];
  const vals: any[] = [];
  let i = 1;

  if (filtros.verificadas !== undefined) {
    cond.push(`verificada = $${i++}`);
    vals.push(filtros.verificadas);
  }
  if (filtros.estado) {
    cond.push(`estado = $${i++}`);
    vals.push(filtros.estado);
  }
  if (filtros.q) {
    cond.push(`nombre_comercial ILIKE $${i++}`);
    vals.push(`%${filtros.q}%`);
  }

  const where = cond.length ? `WHERE ${cond.join(' AND ')}` : '';
  const { rows } = await query<EmpresaRow>(
    `SELECT * FROM empresas ${where} ORDER BY nombre_comercial`,
    vals
  );
  return rows;
};

export const findById = async (id: number): Promise<EmpresaRow | null> => {
  const { rows } = await query<EmpresaRow>(
    `SELECT * FROM empresas WHERE id_empresa = $1`,
    [id]
  );
  return rows[0] || null;
};

/** Devuelve la empresa junto con su usuario administrador principal (si existe). */
export const findByIdConAdmin = async (id: number): Promise<EmpresaConAdmin | null> => {
  const { rows } = await query<EmpresaConAdmin>(
    `SELECT e.*,
            u.id_usuario  AS admin_id_usuario,
            u.nombres     AS admin_nombres,
            u.apellidos   AS admin_apellidos,
            u.correo      AS admin_correo
     FROM empresas e
     LEFT JOIN LATERAL (
       SELECT u.id_usuario, u.nombres, u.apellidos, u.correo
       FROM usuarios u
       JOIN roles r ON r.id_rol = u.id_rol
       WHERE u.id_empresa = e.id_empresa AND r.nombre = 'empresa'
       ORDER BY u.fecha_registro
       LIMIT 1
     ) u ON TRUE
     WHERE e.id_empresa = $1`,
    [id]
  );
  return rows[0] || null;
};

export const findByNit = async (nit: string): Promise<EmpresaRow | null> => {
  const { rows } = await query<EmpresaRow>(
    `SELECT * FROM empresas WHERE nit = $1`,
    [nit]
  );
  return rows[0] || null;
};

/* ─────────── Creación con admin en una transacción ─────────── */

export const createWithAdmin = async (
  data: Omit<CreateEmpresaInput, 'admin'>,
  admin: { nombres: string; apellidos: string; correo: string; password_hash: string; telefono?: string }
): Promise<EmpresaRow> => {
  return withTransaction(async (client) => {
    const emp = await client.query<EmpresaRow>(
      `INSERT INTO empresas (nombre_comercial, nit, descripcion, direccion, correo, telefono,
                             sitio_web, redes_sociales, logotipo, verificada)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING *`,
      [
        data.nombre_comercial,
        data.nit ?? null,
        data.descripcion ?? null,
        data.direccion ?? null,
        data.correo ?? null,
        data.telefono ?? null,
        data.sitio_web ?? null,
        data.redes_sociales ?? null,
        data.logotipo ?? null,
        data.verificada ?? false,
      ]
    );
    const empresa = emp.rows[0];

    // Obtener id_rol de 'empresa'
    const rol = await client.query<{ id_rol: number }>(
      `SELECT id_rol FROM roles WHERE nombre = 'empresa'`
    );
    if (!rol.rows[0]) throw new Error("Rol 'empresa' no existe en la tabla roles");
    const idRolEmpresa = rol.rows[0].id_rol;

    await client.query(
      `INSERT INTO usuarios (id_rol, id_empresa, nombres, apellidos, correo, password_hash, telefono)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [
        idRolEmpresa,
        empresa.id_empresa,
        admin.nombres,
        admin.apellidos,
        admin.correo,
        admin.password_hash,
        admin.telefono ?? null,
      ]
    );

    return empresa;
  });
};

/* ─────────── Actualización ─────────── */

export const update = async (
  id: number,
  data: UpdateEmpresaInput
): Promise<EmpresaRow | null> => {
  const campos: string[] = [];
  const vals: any[] = [];
  let i = 1;

  const asignables: (keyof UpdateEmpresaInput)[] = [
    'nombre_comercial', 'nit', 'descripcion', 'direccion', 'correo',
    'telefono', 'sitio_web', 'redes_sociales', 'logotipo',
  ];
  for (const campo of asignables) {
    if (data[campo] !== undefined) {
      campos.push(`${String(campo)} = $${i++}`);
      vals.push(data[campo]);
    }
  }
  if (campos.length === 0) return findById(id);

  const { rows } = await query<EmpresaRow>(
    `UPDATE empresas SET ${campos.join(', ')} WHERE id_empresa = $${i} RETURNING *`,
    [...vals, id]
  );
  return rows[0] || null;
};

/* ─────────── Cambios de estado ─────────── */

export const setVerificada = async (
  id: number,
  verificada: boolean
): Promise<EmpresaRow | null> => {
  const { rows } = await query<EmpresaRow>(
    `UPDATE empresas SET verificada = $1 WHERE id_empresa = $2 RETURNING *`,
    [verificada, id]
  );
  return rows[0] || null;
};

export const setEstado = async (
  id: number,
  estado: string
): Promise<EmpresaRow | null> => {
  const { rows } = await query<EmpresaRow>(
    `UPDATE empresas SET estado = $1 WHERE id_empresa = $2 RETURNING *`,
    [estado, id]
  );
  return rows[0] || null;
};