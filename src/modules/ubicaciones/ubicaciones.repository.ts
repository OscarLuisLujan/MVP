import { query } from '../../config/database';

/* ─────────── Interfaces ─────────── */

export interface DepartamentoRow {
  id_departamento: number;
  nombre: string;
}

export interface MunicipioRow {
  id_municipio: number;
  id_departamento: number;
  nombre: string;
  departamento_nombre?: string;
}

/* ─────────── Departamentos ─────────── */

export const findAllDepartamentos = async (): Promise<DepartamentoRow[]> => {
  const { rows } = await query<DepartamentoRow>(
    `SELECT id_departamento, nombre
     FROM departamentos
     ORDER BY nombre`
  );
  return rows;
};

export const findDepartamentoById = async (
  id: number
): Promise<DepartamentoRow | null> => {
  const { rows } = await query<DepartamentoRow>(
    `SELECT id_departamento, nombre FROM departamentos WHERE id_departamento = $1`,
    [id]
  );
  return rows[0] || null;
};

export const findDepartamentoByNombre = async (
  nombre: string
): Promise<DepartamentoRow | null> => {
  const { rows } = await query<DepartamentoRow>(
    `SELECT id_departamento, nombre FROM departamentos WHERE LOWER(nombre) = LOWER($1)`,
    [nombre]
  );
  return rows[0] || null;
};

export const createDepartamento = async (nombre: string): Promise<DepartamentoRow> => {
  const { rows } = await query<DepartamentoRow>(
    `INSERT INTO departamentos (nombre) VALUES ($1) RETURNING id_departamento, nombre`,
    [nombre]
  );
  return rows[0];
};

export const updateDepartamento = async (
  id: number,
  nombre: string
): Promise<DepartamentoRow | null> => {
  const { rows } = await query<DepartamentoRow>(
    `UPDATE departamentos SET nombre = $1 WHERE id_departamento = $2
     RETURNING id_departamento, nombre`,
    [nombre, id]
  );
  return rows[0] || null;
};

/**
 * Indica si un departamento tiene municipios asociados.
 * Se usa para impedir el borrado cuando hay dependencias.
 */
export const countMunicipiosByDepartamento = async (id: number): Promise<number> => {
  const { rows } = await query<{ total: number }>(
    `SELECT COUNT(*)::int AS total FROM municipios WHERE id_departamento = $1`,
    [id]
  );
  return rows[0].total;
};

/**
 * Indica si un departamento está referenciado por paquetes (origen o destino).
 * Impide el borrado cuando hay paquetes dependientes.
 */
export const countPaquetesByDepartamento = async (id: number): Promise<number> => {
  const { rows } = await query<{ total: number }>(
    `SELECT COUNT(*)::int AS total
     FROM paquetes_turisticos
     WHERE id_departamento_origen = $1 OR id_departamento_destino = $1`,
    [id]
  );
  return rows[0].total;
};

export const deleteDepartamento = async (id: number): Promise<boolean> => {
  const { rowCount } = await query(
    `DELETE FROM departamentos WHERE id_departamento = $1`,
    [id]
  );
  return (rowCount ?? 0) > 0;
};

/* ─────────── Municipios ─────────── */

export const findAllMunicipios = async (
  idDepartamento?: number
): Promise<MunicipioRow[]> => {
  if (idDepartamento) {
    const { rows } = await query<MunicipioRow>(
      `SELECT m.id_municipio, m.id_departamento, m.nombre,
              d.nombre AS departamento_nombre
       FROM municipios m
       JOIN departamentos d ON d.id_departamento = m.id_departamento
       WHERE m.id_departamento = $1
       ORDER BY m.nombre`,
      [idDepartamento]
    );
    return rows;
  }

  const { rows } = await query<MunicipioRow>(
    `SELECT m.id_municipio, m.id_departamento, m.nombre,
            d.nombre AS departamento_nombre
     FROM municipios m
     JOIN departamentos d ON d.id_departamento = m.id_departamento
     ORDER BY d.nombre, m.nombre`
  );
  return rows;
};

export const findMunicipioById = async (
  id: number
): Promise<MunicipioRow | null> => {
  const { rows } = await query<MunicipioRow>(
    `SELECT m.id_municipio, m.id_departamento, m.nombre,
            d.nombre AS departamento_nombre
     FROM municipios m
     JOIN departamentos d ON d.id_departamento = m.id_departamento
     WHERE m.id_municipio = $1`,
    [id]
  );
  return rows[0] || null;
};

export const findMunicipioByNombre = async (
  idDepartamento: number,
  nombre: string
): Promise<MunicipioRow | null> => {
  const { rows } = await query<MunicipioRow>(
    `SELECT id_municipio, id_departamento, nombre
     FROM municipios
     WHERE id_departamento = $1 AND LOWER(nombre) = LOWER($2)`,
    [idDepartamento, nombre]
  );
  return rows[0] || null;
};

export const createMunicipio = async (
  data: { id_departamento: number; nombre: string }
): Promise<MunicipioRow> => {
  const { rows } = await query<MunicipioRow>(
    `INSERT INTO municipios (id_departamento, nombre)
     VALUES ($1, $2)
     RETURNING id_municipio, id_departamento, nombre`,
    [data.id_departamento, data.nombre]
  );
  return rows[0];
};

export const updateMunicipio = async (
  id: number,
  data: { nombre?: string; id_departamento?: number }
): Promise<MunicipioRow | null> => {
  const campos: string[] = [];
  const valores: any[] = [];
  let i = 1;

  if (data.nombre !== undefined) { campos.push(`nombre = $${i++}`); valores.push(data.nombre); }
  if (data.id_departamento !== undefined) {
    campos.push(`id_departamento = $${i++}`);
    valores.push(data.id_departamento);
  }
  if (campos.length === 0) return findMunicipioById(id);

  const { rows } = await query<MunicipioRow>(
    `UPDATE municipios SET ${campos.join(', ')} WHERE id_municipio = $${i}
     RETURNING id_municipio, id_departamento, nombre`,
    [...valores, id]
  );
  return rows[0] || null;
};

/**
 * Indica si un municipio está referenciado por paquetes (origen o destino).
 */
export const countPaquetesByMunicipio = async (id: number): Promise<number> => {
  const { rows } = await query<{ total: number }>(
    `SELECT COUNT(*)::int AS total
     FROM paquetes_turisticos
     WHERE id_municipio_origen = $1 OR id_municipio_destino = $1`,
    [id]
  );
  return rows[0].total;
};

export const deleteMunicipio = async (id: number): Promise<boolean> => {
  const { rowCount } = await query(
    `DELETE FROM municipios WHERE id_municipio = $1`,
    [id]
  );
  return (rowCount ?? 0) > 0;
};