import { Router } from 'express';
import * as ctrl from './pagos.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { requireRole } from '../../middlewares/role.middleware';
import { uploadComprobante, runMulter } from '../../middlewares/upload.middleware';

const router = Router();
router.use(authenticate);

/* ─────────── Viajero: registrar/re-enviar anticipo ─────────── */
router.post(
  '/',
  runMulter(uploadComprobante.single('comprobante')),
  ctrl.registrarAnticipo
);

/* ─────────── Consultas ─────────── */
router.get('/reserva/:idReserva', ctrl.listarPorReserva);
router.get('/reserva/:idReserva/ultimo-rechazo', ctrl.ultimoRechazo);
router.get('/admin/todos', requireRole('superadmin'), ctrl.listarTodos);
router.get('/:id', ctrl.detalle);

/* ─────────── Superadmin ─────────── */
router.patch('/:id/verificar', requireRole('superadmin'), ctrl.verificar);
router.post(
  '/reembolso',
  requireRole('superadmin'),
  runMulter(uploadComprobante.single('comprobante')),
  ctrl.registrarReembolso
);

export default router;