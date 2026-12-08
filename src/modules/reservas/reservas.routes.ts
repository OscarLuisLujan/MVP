import { Router } from 'express';
import * as ctrl from './reservas.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { requireRole } from '../../middlewares/role.middleware';

const router = Router();
router.use(authenticate);

/* ─────────── Viajero ─────────── */
router.post('/', requireRole('viajero'), ctrl.crear);
router.get('/mis-reservas', ctrl.misReservas);
router.patch('/:id/contacto', ctrl.actualizarContacto);
router.patch('/:id/cancelar', ctrl.cancelar);

/* ─────────── Empresa ─────────── */
router.get(
  '/empresa',
  requireRole('empresa', 'superadmin'),
  ctrl.porEmpresa
);

/* ─────────── Superadmin ─────────── */
router.get(
  '/admin/todas',
  requireRole('superadmin'),
  ctrl.todas
);
router.patch(
  '/:id/estado',
  requireRole('superadmin'),
  ctrl.cambiarEstado
);

/* ─────────── Común (dueño, empresa dueña o superadmin) ─────────── */
router.get('/:id', ctrl.detalle);

export default router;