import { Router } from 'express';
import * as ctrl from './horarios.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { requireRole } from '../../middlewares/role.middleware';

const router = Router();

/* ─────────── Público ─────────── */
router.get('/salida/:idSalida', ctrl.listarPorSalida);
router.get('/:id', ctrl.obtener);

/* ─────────── Empresa / superadmin ─────────── */
router.post('/', authenticate, requireRole('empresa', 'superadmin'), ctrl.crear);
router.patch('/:id', authenticate, requireRole('empresa', 'superadmin'), ctrl.actualizar);
router.delete('/:id', authenticate, requireRole('empresa', 'superadmin'), ctrl.eliminar);

export default router;