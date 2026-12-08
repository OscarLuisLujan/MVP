import { Router } from 'express';
import * as ctrl from './soporte.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { requireRole } from '../../middlewares/role.middleware';

const router = Router();

/* ─────────── Público ─────────── */
router.get('/', ctrl.activos);

/* ─────────── Superadmin ─────────── */
router.get('/admin/todos', authenticate, requireRole('superadmin'), ctrl.todos);
router.get('/admin/:id', authenticate, requireRole('superadmin'), ctrl.obtener);
router.post('/', authenticate, requireRole('superadmin'), ctrl.crear);
router.patch('/:id', authenticate, requireRole('superadmin'), ctrl.actualizar);
router.patch('/:id/desactivar', authenticate, requireRole('superadmin'), ctrl.desactivar);

export default router;