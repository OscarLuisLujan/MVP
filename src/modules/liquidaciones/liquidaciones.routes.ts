import { Router } from 'express';
import * as ctrl from './liquidaciones.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { requireRole } from '../../middlewares/role.middleware';
import { uploadComprobante, runMulter } from '../../middlewares/upload.middleware';

const router = Router();
router.use(authenticate, requireRole('superadmin'));

router.post('/generar', ctrl.generar);
router.get('/', ctrl.listar);
router.get('/:id', ctrl.detalle);
router.patch(
  '/:id/transferir',
  runMulter(uploadComprobante.single('comprobante')),
  ctrl.transferir
);

export default router;