import bcrypt from 'bcrypt';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../../config/environment';
import { AppError } from '../../utils/app-error';
import { isUniqueViolation } from '../../utils/db-errors';
import * as repo from './auth.repository';
import type { LoginInput, RegisterInput } from './auth.schemas';
import * as empresasRepo from '../empresas/empresas.repository';

const buildToken = (u: repo.UsuarioRow): string =>
  jwt.sign(
    { id_usuario: u.id_usuario, id_rol: u.id_rol, rol: u.rol, id_empresa: u.id_empresa },
    env.jwt.secret,
    { expiresIn: env.jwt.expiresIn as SignOptions['expiresIn'] }
  );

export const register = async (data: RegisterInput) => {
  // Pre-chequeo rápido (mejor UX). La integridad real la garantiza UNIQUE en DB.
  const existente = await repo.findByCorreo(data.correo);
  if (existente) throw new AppError('El correo ya está registrado', 409);

  const hash = await bcrypt.hash(data.password, 10);

  try {
    const usuario = await repo.createViajero({
      nombres: data.nombres,
      apellidos: data.apellidos,
      correo: data.correo, // ya viene normalizado por Zod
      password_hash: hash,
      telefono: data.telefono,
    });
    return { token: buildToken(usuario), usuario: repo.toPublico(usuario) };
  } catch (err) {
    // Condición de carrera: otra solicitud insertó el mismo correo.
    if (isUniqueViolation(err)) {
      throw new AppError('El correo ya está registrado', 409);
    }
    throw err;
  }
};

export const login = async (input: LoginInput) => {
  const usuario = await repo.findByCorreo(input.correo);
  if (!usuario) throw new AppError('Credenciales inválidas', 401);
  if (usuario.estado !== 'activo') throw new AppError('Cuenta bloqueada', 403);

  // Regla nueva: usuarios de empresa solo si la empresa está activa
  if (usuario.rol === 'empresa' && usuario.id_empresa !== null) {
    const empresa = await empresasRepo.findById(usuario.id_empresa);
    if (!empresa || empresa.estado !== 'activa') {
      throw new AppError('Empresa suspendida. Contacte al administrador.', 403);
    }
  }

  const ok = await bcrypt.compare(input.password, usuario.password_hash);
  if (!ok) throw new AppError('Credenciales inválidas', 401);

  return { token: buildToken(usuario), usuario: repo.toPublico(usuario) };
};

export const me = async (idUsuario: number) => {
  const usuario = await repo.findById(idUsuario);
  if (!usuario) throw new AppError('Usuario no encontrado', 404);
  if (usuario.estado !== 'activo') throw new AppError('Cuenta bloqueada', 403);
  return repo.toPublico(usuario);
};