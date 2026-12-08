import { Router } from 'express';
import * as ctrl from './participantes.controller';
import { authenticate } from '../../middlewares/auth.middleware';

const router = Router();
router.use(authenticate);

router.get('/reserva/:idReserva', ctrl.listarPorReserva);
router.post('/', ctrl.crear);
router.patch('/:id', ctrl.actualizar);
router.delete('/:id', ctrl.eliminar);

export default router;