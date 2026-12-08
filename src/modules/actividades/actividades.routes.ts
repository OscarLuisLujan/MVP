import { Router } from 'express';
import * as ctrl from './actividades.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { requireRole } from '../../middlewares/role.middleware';

const router = Router();

router.get('/', ctrl.listar);
router.get('/:id', ctrl.obtener);

router.post('/', authenticate, requireRole('superadmin', 'empresa'), ctrl.crear);
router.patch('/:id', authenticate, requireRole('superadmin'), ctrl.actualizar);
router.delete('/:id', authenticate, requireRole('superadmin'), ctrl.eliminar);

export default router;