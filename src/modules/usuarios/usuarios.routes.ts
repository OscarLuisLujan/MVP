import { Router } from 'express';
import * as ctrl from './usuarios.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { requireRole } from '../../middlewares/role.middleware';

const router = Router();
router.use(authenticate);

/* ─────────── Consultas (solo superadmin) ─────────── */
router.get('/', requireRole('superadmin'), ctrl.listar);
router.get('/:id', requireRole('superadmin'), ctrl.obtener);

/* ─────────── Crear usuario de empresa (superadmin) ─────────── */
router.post(
  '/empresa',
  requireRole('superadmin'),
  ctrl.crearUsuarioEmpresa
);

/* ─────────── Editar: self o superadmin ─────────── */
router.patch(
  '/:id',
  // requireSelfOrRole ya no es necesario aquí porque el controller
  // discrimina por rol y valida `esSelf`. Pero deja pasar solo a
  // autenticados; la lógica vive en el controlador.
  ctrl.actualizar
);

/* ─────────── Cambiar estado (bloquear/activar) ─────────── */
router.patch(
  '/:id/estado',
  requireRole('superadmin'),
  ctrl.cambiarEstado
);

/* ─────────── Reset de contraseña (superadmin) ─────────── */
router.patch(
  '/:id/reset-password',
  requireRole('superadmin'),
  ctrl.resetPassword
);

export default router;