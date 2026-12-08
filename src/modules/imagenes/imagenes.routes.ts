import { Router } from 'express';
import * as ctrl from './imagenes.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { requireRole } from '../../middlewares/role.middleware';
import { uploadImagen, runMulter } from '../../middlewares/upload.middleware';

const router = Router();

// Público: listado de imágenes de un paquete
router.get('/paquete/:idPaquete', ctrl.listar);

// Empresa / superadmin
router.post(
  '/paquete/:idPaquete',
  authenticate,
  requireRole('empresa', 'superadmin'),
  runMulter(uploadImagen.array('imagenes', 10)),
  ctrl.subir
);
router.patch(
  '/:id',
  authenticate,
  requireRole('empresa', 'superadmin'),
  ctrl.actualizar
);
router.delete(
  '/:id',
  authenticate,
  requireRole('empresa', 'superadmin'),
  ctrl.eliminar
);

export default router;