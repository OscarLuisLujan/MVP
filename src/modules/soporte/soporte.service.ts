import { AppError } from '../../utils/app-error';
import * as repo from './soporte.repository';
import type {
  CreateContactoInput,
  UpdateContactoInput,
} from './soporte.schemas';

/* ─────────── Consultas ─────────── */

export const listarActivos = () => repo.findActivos();

export const listarTodos = () => repo.findAll();

export const obtener = async (id: number) => {
  const c = await repo.findById(id);
  if (!c) throw new AppError('Contacto de soporte no encontrado', 404);
  return c;
};

/* ─────────── Crear ─────────── */

export const crear = async (data: CreateContactoInput) => {
  const existente = await repo.findByTipoValor(data.tipo, data.valor);
  if (existente) {
    throw new AppError('Ya existe un contacto con ese tipo y valor', 409);
  }
  return repo.create(data);
};

/* ─────────── Actualizar ─────────── */

export const actualizar = async (id: number, data: UpdateContactoInput) => {
  const actual = await obtener(id);

  // Si cambia tipo o valor, validar duplicado
  const nuevoTipo = data.tipo ?? actual.tipo;
  const nuevoValor = data.valor ?? actual.valor;
  if (data.tipo !== undefined || data.valor !== undefined) {
    const existente = await repo.findByTipoValor(nuevoTipo, nuevoValor);
    if (existente && existente.id_contacto !== id) {
      throw new AppError('Ya existe un contacto con ese tipo y valor', 409);
    }
  }

  const upd = await repo.update(id, data);
  if (!upd) throw new AppError('Contacto de soporte no encontrado', 404);
  return upd;
};

/* ─────────── Desactivar (soft delete) ─────────── */

export const desactivar = async (id: number) => {
  const c = await obtener(id);
  if (!c.activo) {
    throw new AppError('El contacto ya está inactivo', 409);
  }
  const upd = await repo.desactivar(id);
  if (!upd) throw new AppError('Contacto de soporte no encontrado', 404);
  return upd;
};