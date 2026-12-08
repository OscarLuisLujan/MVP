import bcrypt from 'bcrypt';
import { AppError } from '../../utils/app-error';
import { isUniqueViolation } from '../../utils/db-errors';
import * as repo from './empresas.repository';
import type {
  CreateEmpresaInput,
  UpdateEmpresaInput,
  CambiarEstadoEmpresaInput,
  VerificarEmpresaInput,
  ListEmpresasQuery,
} from './empresas.schemas';

/* ─────────── Consultas ─────────── */

export const listar = async (filtros: ListEmpresasQuery) => {
  const verificadas =
    filtros.verificadas === undefined ? undefined : filtros.verificadas === 'true';
  return repo.findAll({ verificadas, estado: filtros.estado, q: filtros.q });
};

export const obtener = async (id: number) => {
  const empresa = await repo.findByIdConAdmin(id);
  if (!empresa) throw new AppError('Empresa no encontrada', 404);
  return empresa;
};

/* ─────────── Creación ─────────── */

export const crear = async (data: CreateEmpresaInput) => {
  // Unicidad de NIT si se envía
  if (data.nit) {
    const existente = await repo.findByNit(data.nit);
    if (existente) throw new AppError('Ya existe una empresa con ese NIT', 409);
  }

  // Hash del password del admin
  const password_hash = await bcrypt.hash(data.admin.password, 10);

  const { admin, ...empresaData } = data;

  try {
    return await repo.createWithAdmin(empresaData, {
      nombres: admin.nombres,
      apellidos: admin.apellidos,
      correo: admin.correo,
      password_hash,
      telefono: admin.telefono,
    });
  } catch (err) {
    // Puede chocar nit (empresas.nit UNIQUE) o correo (usuarios.correo UNIQUE)
    if (isUniqueViolation(err)) {
      throw new AppError('NIT o correo del administrador ya registrado', 409);
    }
    throw err;
  }
};

/* ─────────── Edición ─────────── */

export const actualizar = async (id: number, data: UpdateEmpresaInput) => {
  const empresa = await repo.findById(id);
  if (!empresa) throw new AppError('Empresa no encontrada', 404);

  // Unicidad de NIT si cambia
  if (data.nit && data.nit !== empresa.nit) {
    const existente = await repo.findByNit(data.nit);
    if (existente && existente.id_empresa !== id) {
      throw new AppError('Ya existe una empresa con ese NIT', 409);
    }
  }

  try {
    const actualizada = await repo.update(id, data);
    if (!actualizada) throw new AppError('Empresa no encontrada', 404);
    return actualizada;
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw new AppError('Ya existe una empresa con ese NIT', 409);
    }
    throw err;
  }
};

/* ─────────── Verificación ─────────── */

export const verificar = async (id: number, data: VerificarEmpresaInput) => {
  const empresa = await repo.findById(id);
  if (!empresa) throw new AppError('Empresa no encontrada', 404);

  if (empresa.estado === 'suspendida' && data.verificada) {
    throw new AppError('No se puede verificar una empresa suspendida', 409);
  }

  const actualizada = await repo.setVerificada(id, data.verificada);
  if (!actualizada) throw new AppError('Empresa no encontrada', 404);
  return actualizada;
};

/* ─────────── Cambio de estado ─────────── */

export const cambiarEstado = async (id: number, data: CambiarEstadoEmpresaInput) => {
  const empresa = await repo.findById(id);
  if (!empresa) throw new AppError('Empresa no encontrada', 404);

  if (empresa.estado === data.estado) {
    throw new AppError(`La empresa ya está en estado '${data.estado}'`, 409);
  }

  // Al suspender se quita la verificación para impedir nuevas publicaciones
  if (data.estado === 'suspendida' && empresa.verificada) {
    await repo.setVerificada(id, false);
  }

  const actualizada = await repo.setEstado(id, data.estado);
  if (!actualizada) throw new AppError('Empresa no encontrada', 404);
  return actualizada;
};