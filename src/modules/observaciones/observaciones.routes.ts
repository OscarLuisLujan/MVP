import { Router } from 'express';
import * as ctrl from './observaciones.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { requireRole } from '../../middlewares/role.middleware';

const router = Router();

/* ─────────── Público: listado por paquete ─────────── */
router.get('/paquete/:idPaquete', ctrl.porPaquete);

/* ─────────── Autenticado: consultas privadas ─────────── */
router.get('/reserva/:idReserva', authenticate, ctrl.porReserva);

/* ─────────── Viajero: crear / editar ─────────── */
router.post('/', authenticate, requireRole('viajero', 'superadmin'), ctrl.crear);
router.patch('/:id', authenticate, ctrl.actualizar);

/* ─────────── Superadmin: moderación ─────────── */
router.delete('/:id', authenticate, requireRole('superadmin'), ctrl.eliminar);

export default router;