import { Router } from 'express';
import * as ctrl from './participantes.controller';
import { authenticate } from '../../middlewares/auth.middleware';

const router = Router();
router.use(authenticate);

/* Consultar participantes de una reserva (dueño o superadmin) */
router.get('/reserva/:idReserva', ctrl.listarPorReserva);

/* Editar datos de un participante existente (no cambia cantidad_personas) */
router.patch('/:id', ctrl.actualizar);

/* ⚠️ NO se exponen POST / ni DELETE /:id en el MVP.
   La cantidad se define al crear la reserva y solo cambia cancelándola
   y creando otra. Esto garantiza cantidad_personas === nº de participantes. */

export default router;