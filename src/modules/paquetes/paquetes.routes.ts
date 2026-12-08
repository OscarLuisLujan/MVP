import { Router } from 'express';
import * as ctrl from './paquetes.controller';
import { authenticate, optionalAuth } from '../../middlewares/auth.middleware';
import { requireRole } from '../../middlewares/role.middleware';

const router = Router();

/* ═══════════════ CATÁLOGO PÚBLICO ═══════════════ */
router.get('/', optionalAuth, ctrl.listar);
router.get('/codigo/:codigo', ctrl.porCodigo);           // para el QR
router.get('/:id', ctrl.detalle);

/* ═══════════════ PANEL DE EMPRESA / SUPERADMIN ═══════════════ */
router.get(
  '/mios/lista',
  authenticate,
  requireRole('empresa', 'superadmin'),
  ctrl.misPaquetes
);
router.get(
  '/mios/:id',
  authenticate,
  requireRole('empresa', 'superadmin'),
  ctrl.detallePrivado
);
router.post(
  '/',
  authenticate,
  requireRole('empresa', 'superadmin'),
  ctrl.crear
);
router.patch(
  '/:id',
  authenticate,
  requireRole('empresa', 'superadmin'),
  ctrl.actualizar
);
router.post(
  '/:id/enviar-aprobacion',
  authenticate,
  requireRole('empresa', 'superadmin'),
  ctrl.enviarAprobacion
);
router.patch(
  '/:id/archivar',
  authenticate,
  requireRole('empresa', 'superadmin'),
  ctrl.archivar
);
router.get(
  '/:id/actividades-con-horarios',
  authenticate,
  requireRole('empresa', 'superadmin'),
  ctrl.actividadesConHorarios
);
/* ═══════════════ SUPERADMIN ═══════════════ */
router.get(
  '/admin/pendientes',
  authenticate,
  requireRole('superadmin'),
  ctrl.pendientes
);
router.patch(
  '/:id/aprobacion',
  authenticate,
  requireRole('superadmin'),
  ctrl.resolverAprobacion
);

export default router;