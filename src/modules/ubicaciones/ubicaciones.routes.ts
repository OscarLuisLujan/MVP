import { Router } from 'express';
import * as ctrl from './ubicaciones.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { requireRole } from '../../middlewares/role.middleware';

const router = Router();

/* ═══════════════ DEPARTAMENTOS ═══════════════ */

// Público: consulta de catálogo y formularios
router.get('/departamentos', ctrl.listarDepartamentos);
router.get('/departamentos/:id', ctrl.obtenerDepartamento);

// Superadmin: mantenimiento
router.post(
  '/departamentos',
  authenticate,
  requireRole('superadmin'),
  ctrl.crearDepartamento
);
router.patch(
  '/departamentos/:id',
  authenticate,
  requireRole('superadmin'),
  ctrl.actualizarDepartamento
);
router.delete(
  '/departamentos/:id',
  authenticate,
  requireRole('superadmin'),
  ctrl.eliminarDepartamento
);

/* ═══════════════ MUNICIPIOS ═══════════════ */

// Público: consulta con filtro opcional por departamento
router.get('/municipios', ctrl.listarMunicipios);
router.get('/municipios/:id', ctrl.obtenerMunicipio);

// Superadmin: mantenimiento
router.post(
  '/municipios',
  authenticate,
  requireRole('superadmin'),
  ctrl.crearMunicipio
);
router.patch(
  '/municipios/:id',
  authenticate,
  requireRole('superadmin'),
  ctrl.actualizarMunicipio
);
router.delete(
  '/municipios/:id',
  authenticate,
  requireRole('superadmin'),
  ctrl.eliminarMunicipio
);

export default router;