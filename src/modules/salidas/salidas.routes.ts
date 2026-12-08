import { Router } from 'express';
import * as ctrl from './salidas.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { requireRole } from '../../middlewares/role.middleware';

const router = Router();

/* ─────────── Público ─────────── */
router.get('/paquete/:idPaquete', ctrl.listarPorPaquete);
router.get('/:id', ctrl.obtener);

/* ─────────── Empresa / superadmin ─────────── */
router.post('/', authenticate, requireRole('empresa', 'superadmin'), ctrl.crear);
router.patch('/:id', authenticate, requireRole('empresa', 'superadmin'), ctrl.actualizar);
router.patch('/:id/estado', authenticate, requireRole('empresa', 'superadmin'), ctrl.cambiarEstado);
router.delete('/:id', authenticate, requireRole('empresa', 'superadmin'), ctrl.eliminar);

export default router;