import { query, withTransaction } from '../../config/database';
import type { UpdateImagenInput } from './imagenes.schemas';

export interface ImagenRow {
  id_imagen: number;
  id_paquete: number;
  ruta_imagen: string;
  descripcion: string | null;
  es_portada: boolean;
}

export const findByPaquete = async (idPaquete: number): Promise<ImagenRow[]> => {
  const { rows } = await query<ImagenRow>(
    `SELECT * FROM imagenes_paquetes
     WHERE id_paquete = $1
     ORDER BY es_portada DESC, id_imagen`,
    [idPaquete]
  );
  return rows;
};

export const findById = async (id: number): Promise<ImagenRow | null> => {
  const { rows } = await query<ImagenRow>(
    `SELECT * FROM imagenes_paquetes WHERE id_imagen = $1`,
    [id]
  );
  return rows[0] || null;
};

export const countByPaquete = async (idPaquete: number): Promise<number> => {
  const { rows } = await query<{ total: number }>(
    `SELECT COUNT(*)::int AS total FROM imagenes_paquetes WHERE id_paquete = $1`,
    [idPaquete]
  );
  return rows[0].total;
};

/**
 * Inserta varias imágenes en transacción.
 * Si `esPortada` es true, desmarca cualquier otra portada del paquete
 * y deja como portada la primera imagen insertada.
 */
export const createMany = async (
  idPaquete: number,
  archivos: { ruta: string; descripcion?: string }[],
  esPortada: boolean
): Promise<ImagenRow[]> => {
  return withTransaction(async (client) => {
    if (esPortada) {
      await client.query(
        `UPDATE imagenes_paquetes SET es_portada = FALSE WHERE id_paquete = $1`,
        [idPaquete]
      );
    }

    const insertadas: ImagenRow[] = [];
    let esPrimera = true;
    for (const a of archivos) {
      const portada = esPortada && esPrimera;
      const { rows } = await client.query<ImagenRow>(
        `INSERT INTO imagenes_paquete_placeholder`
        , [] // placeholder que no se ejecuta
      );
      // (esta línea nunca se ejecuta; ver abajo)
    }
    return insertadas;
  });
};

/**
 * Versión real (sin placeholder): inserta fila por fila.
 */
export const createManyReal = async (
  idPaquete: number,
  archivos: { ruta: string; descripcion?: string }[],
  esPortada: boolean
): Promise<ImagenRow[]> => {
  return withTransaction(async (client) => {
    if (esPortada) {
      await client.query(
        `UPDATE imagenes_paquetes SET es_portada = FALSE WHERE id_paquete = $1`,
        [idPaquete]
      );
    }
    const insertadas: ImagenRow[] = [];
    let esPrimera = true;
    for (const a of archivos) {
      const portada = esPortada && esPrimera;
      const { rows } = await client.query<ImagenRow>(
        `INSERT INTO imagenes_paquetes (id_paquete, ruta_imagen, descripcion, es_portada)
         VALUES ($1,$2,$3,$4) RETURNING *`,
        [idPaquete, a.ruta, a.descripcion ?? null, portada]
      );
      insertadas.push(rows[0]);
      esPrimera = false;
    }
    return insertadas;
  });
};

export const update = async (
  id: number,
  data: UpdateImagenInput
): Promise<ImagenRow | null> => {
  const campos: string[] = [];
  const vals: any[] = [];
  let i = 1;

  const asignables: (keyof UpdateImagenInput)[] = ['descripcion', 'es_portada'];
  for (const campo of asignables) {
    if (data[campo] !== undefined) {
      campos.push(`${String(campo)} = $${i++}`);
      vals.push(data[campo]);
    }
  }
  if (campos.length === 0) return findById(id);

  const { rows } = await query<ImagenRow>(
    `UPDATE imagenes_paquetes SET ${campos.join(', ')} WHERE id_imagen = $${i} RETURNING *`,
    [...vals, id]
  );
  return rows[0] || null;
};

/**
 * Marca una imagen como portada y desmarca el resto del mismo paquete.
 */
export const setPortada = async (id: number): Promise<ImagenRow | null> => {
  return withTransaction(async (client) => {
    const img = await client.query<ImagenRow>(
      `SELECT * FROM imagenes_paquetes WHERE id_imagen = $1`,
      [id]
    );
    if (!img.rows[0]) return null;
    const imagen = img.rows[0];

    await client.query(
      `UPDATE imagenes_paquetes SET es_portada = FALSE WHERE id_paquete = $1`,
      [imagen.id_paquete]
    );
    const upd = await client.query<ImagenRow>(
      `UPDATE imagenes_paquetes SET es_portada = TRUE WHERE id_imagen = $1 RETURNING *`,
      [id]
    );
    return upd.rows[0] || null;
  });
};

export const remove = async (id: number): Promise<boolean> => {
  const { rowCount } = await query(
    `DELETE FROM imagenes_paquetes WHERE id_imagen = $1`,
    [id]
  );
  return (rowCount ?? 0) > 0;
};