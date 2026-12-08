import { AppError } from '../../utils/app-error';
import { isUniqueViolation } from '../../utils/db-errors';
import * as repo from './ubicaciones.repository';
import type {
  CreateDepartamentoInput,
  UpdateDepartamentoInput,
  CreateMunicipioInput,
  UpdateMunicipioInput,
  ListMunicipiosQuery,
} from './ubicaciones.schemas';

/* ─────────── Departamentos ─────────── */

export const listarDepartamentos = () => repo.findAllDepartamentos();

export const obtenerDepartamento = async (id: number) => {
  const dep = await repo.findDepartamentoById(id);
  if (!dep) throw new AppError('Departamento no encontrado', 404);
  return dep;
};

export const crearDepartamento = async (data: CreateDepartamentoInput) => {
  const existente = await repo.findDepartamentoByNombre(data.nombre);
  if (existente) throw new AppError('Ya existe un departamento con ese nombre', 409);

  try {
    return await repo.createDepartamento(data.nombre);
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw new AppError('Ya existe un departamento con ese nombre', 409);
    }
    throw err;
  }
};

export const actualizarDepartamento = async (
  id: number,
  data: UpdateDepartamentoInput
) => {
  await obtenerDepartamento(id);

  if (data.nombre) {
    const existente = await repo.findDepartamentoByNombre(data.nombre);
    if (existente && existente.id_departamento !== id) {
      throw new AppError('Ya existe un departamento con ese nombre', 409);
    }
  }

  try {
    const actualizado = await repo.updateDepartamento(id, data.nombre!);
    if (!actualizado) throw new AppError('Departamento no encontrado', 404);
    return actualizado;
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw new AppError('Ya existe un departamento con ese nombre', 409);
    }
    throw err;
  }
};

export const eliminarDepartamento = async (id: number) => {
  await obtenerDepartamento(id);

  const municipios = await repo.countMunicipiosByDepartamento(id);
  if (municipios > 0) {
    throw new AppError(
      `No se puede eliminar: tiene ${municipios} municipio(s) asociado(s)`,
      409
    );
  }

  const paquetes = await repo.countPaquetesByDepartamento(id);
  if (paquetes > 0) {
    throw new AppError(
      `No se puede eliminar: está referenciado por ${paquetes} paquete(s)`,
      409
    );
  }

  const ok = await repo.deleteDepartamento(id);
  if (!ok) throw new AppError('Departamento no encontrado', 404);
};

/* ─────────── Municipios ─────────── */

export const listarMunicipios = (filtros: ListMunicipiosQuery) =>
  repo.findAllMunicipios(filtros.id_departamento);

export const obtenerMunicipio = async (id: number) => {
  const mun = await repo.findMunicipioById(id);
  if (!mun) throw new AppError('Municipio no encontrado', 404);
  return mun;
};

export const crearMunicipio = async (data: CreateMunicipioInput) => {
  // Validar que el departamento exista
  const dep = await repo.findDepartamentoById(data.id_departamento);
  if (!dep) throw new AppError('Departamento no encontrado', 404);

  const existente = await repo.findMunicipioByNombre(data.id_departamento, data.nombre);
  if (existente) {
    throw new AppError('Ya existe un municipio con ese nombre en el departamento', 409);
  }

  return repo.createMunicipio(data);
};

export const actualizarMunicipio = async (
  id: number,
  data: UpdateMunicipioInput
) => {
  const actual = await obtenerMunicipio(id);

  // Si cambia de departamento, validar que exista
  if (data.id_departamento !== undefined) {
    const dep = await repo.findDepartamentoById(data.id_departamento);
    if (!dep) throw new AppError('Departamento no encontrado', 404);
  }

  // Validar duplicado si cambia nombre o departamento
  const nuevoNombre = data.nombre ?? actual.nombre;
  const nuevoDep = data.id_departamento ?? actual.id_departamento;
  if (data.nombre !== undefined || data.id_departamento !== undefined) {
    const existente = await repo.findMunicipioByNombre(nuevoDep, nuevoNombre);
    if (existente && existente.id_municipio !== id) {
      throw new AppError('Ya existe un municipio con ese nombre en el departamento', 409);
    }
  }

  const actualizado = await repo.updateMunicipio(id, data);
  if (!actualizado) throw new AppError('Municipio no encontrado', 404);
  return actualizado;
};

export const eliminarMunicipio = async (id: number) => {
  await obtenerMunicipio(id);

  const paquetes = await repo.countPaquetesByMunicipio(id);
  if (paquetes > 0) {
    throw new AppError(
      `No se puede eliminar: está referenciado por ${paquetes} paquete(s)`,
      409
    );
  }

  const ok = await repo.deleteMunicipio(id);
  if (!ok) throw new AppError('Municipio no encontrado', 404);
};