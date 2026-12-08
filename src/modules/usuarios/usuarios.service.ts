import bcrypt from 'bcrypt';
import { AppError } from '../../utils/app-error';
import { isUniqueViolation } from '../../utils/db-errors';
import * as empresasRepo from '../empresas/empresas.repository';
import * as repo from './usuarios.repository';
import type {
  CreateUsuarioEmpresaInput,
  UpdateUsuarioSelfInput,
  UpdateUsuarioAdminInput,
  CambiarEstadoUsuarioInput,
  ResetPasswordInput,
  ListUsuariosQuery,
} from './usuarios.schemas';

/* ─────────── Consultas ─────────── */

export const listar = async (filtros: ListUsuariosQuery) => {
  return repo.findAll({
    rol: filtros.rol,
    id_empresa: filtros.id_empresa,
    estado: filtros.estado,
    q: filtros.q,
  });
};

export const obtener = async (id: number) => {
  const u = await repo.findById(id);
  if (!u) throw new AppError('Usuario no encontrado', 404);
  return repo.toPublico(u);
};

/* ─────────── Creación de usuario de empresa ─────────── */

export const crearUsuarioEmpresa = async (data: CreateUsuarioEmpresaInput) => {
  const empresa = await empresasRepo.findById(data.id_empresa);
  if (!empresa) throw new AppError('Empresa no encontrada', 404);
  if (empresa.estado !== 'activa') {
    throw new AppError('No se puede asociar usuarios a una empresa inactiva o suspendida', 409);
  }

  if (await repo.findByCorreo(data.correo)) {
    throw new AppError('El correo ya está registrado', 409);
  }

  const password_hash = await bcrypt.hash(data.password, 10);

  try {
    const u = await repo.createUsuarioEmpresa({
      id_empresa: data.id_empresa,
      nombres: data.nombres,
      apellidos: data.apellidos,
      correo: data.correo,
      password_hash,
      telefono: data.telefono,
    });
    return repo.toPublico(u);
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw new AppError('El correo ya está registrado', 409);
    }
    throw err;
  }
};

/* ─────────── Edición (autoedición) ─────────── */

export const actualizarSelf = async (id: number, data: UpdateUsuarioSelfInput) => {
  const u = await repo.findById(id);
  if (!u) throw new AppError('Usuario no encontrado', 404);

  const patch: Parameters<typeof repo.update>[1] = {};
  if (data.nombres !== undefined) patch.nombres = data.nombres;
  if (data.apellidos !== undefined) patch.apellidos = data.apellidos;
  if (data.telefono !== undefined) patch.telefono = data.telefono;
  if (data.password !== undefined) {
    patch.password_hash = await bcrypt.hash(data.password, 10);
  }

  const actualizado = await repo.update(id, patch);
  return repo.toPublico(actualizado!);
};

/* ─────────── Edición (superadmin) ─────────── */

export const actualizarAdmin = async (id: number, data: UpdateUsuarioAdminInput) => {
  const u = await repo.findById(id);
  if (!u) throw new AppError('Usuario no encontrado', 404);

  // Si se asigna a una empresa, validar que exista y esté activa
  if (data.id_empresa !== undefined && data.id_empresa !== null) {
    const empresa = await empresasRepo.findById(data.id_empresa);
    if (!empresa) throw new AppError('Empresa no encontrada', 404);
    if (empresa.estado !== 'activa') {
      throw new AppError('La empresa destino no está activa', 409);
    }
  }

  // Si se está bloqueando a un usuario de empresa, evitar dejar la empresa sin admins activos
  if (
    data.estado === 'bloqueado' &&
    u.id_empresa !== null &&
    u.rol === 'empresa' &&
    u.estado === 'activo'
  ) {
    const activos = await repo.countUsuariosActivosPorEmpresa(u.id_empresa);
    if (activos <= 1) {
      throw new AppError(
        'No se puede bloquear al último usuario activo de la empresa',
        409
      );
    }
  }

  const patch: Parameters<typeof repo.update>[1] = {};
  if (data.nombres !== undefined) patch.nombres = data.nombres;
  if (data.apellidos !== undefined) patch.apellidos = data.apellidos;
  if (data.telefono !== undefined) patch.telefono = data.telefono;
  if (data.estado !== undefined) patch.estado = data.estado;
  if (data.id_empresa !== undefined) patch.id_empresa = data.id_empresa;
  if (data.password !== undefined) {
    patch.password_hash = await bcrypt.hash(data.password, 10);
  }

  const actualizado = await repo.update(id, patch);
  return repo.toPublico(actualizado!);
};

/* ─────────── Cambio de estado (bloquear / activar) ─────────── */

export const cambiarEstado = async (
  id: number,
  data: CambiarEstadoUsuarioInput,
  actor: { id_usuario: number; rol: string }
) => {
  const u = await repo.findById(id);
  if (!u) throw new AppError('Usuario no encontrado', 404);

  if (u.id_usuario === actor.id_usuario) {
    throw new AppError('No puedes cambiar tu propio estado', 400);
  }
  if (u.rol === 'superadmin' && actor.rol !== 'superadmin') {
    throw new AppError('No autorizado sobre un superadministrador', 403);
  }
  if (u.estado === data.estado) {
    throw new AppError(`El usuario ya está en estado '${data.estado}'`, 409);
  }

  // Bloqueo del último admin activo de una empresa
  if (
    data.estado === 'bloqueado' &&
    u.rol === 'empresa' &&
    u.id_empresa !== null &&
    u.estado === 'activo'
  ) {
    const activos = await repo.countUsuariosActivosPorEmpresa(u.id_empresa);
    if (activos <= 1) {
      throw new AppError(
        'No se puede bloquear al último usuario activo de la empresa',
        409
      );
    }
  }

  const actualizado = await repo.setEstado(id, data.estado);
  return repo.toPublico(actualizado!);
};

/* ─────────── Reset de contraseña (superadmin) ─────────── */

export const resetPassword = async (id: number, data: ResetPasswordInput) => {
  const u = await repo.findById(id);
  if (!u) throw new AppError('Usuario no encontrado', 404);

  const password_hash = await bcrypt.hash(data.password, 10);
  const actualizado = await repo.setPasswordHash(id, password_hash);
  return repo.toPublico(actualizado!);
};