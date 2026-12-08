import express from 'express';
import cors from 'cors';
import path from 'path';
import { env } from './config/environment';
import { errorHandler, notFoundHandler } from './middlewares/error.middleware';

import authRoutes           from './modules/auth/auth.routes';
import ubicacionesRoutes    from './modules/ubicaciones/ubicaciones.routes';
import empresasRoutes       from './modules/empresas/empresas.routes';
import usuariosRoutes       from './modules/usuarios/usuarios.routes';
import paquetesRoutes       from './modules/paquetes/paquetes.routes';
import imagenesRoutes       from './modules/imagenes/imagenes.routes';
import actividadesRoutes    from './modules/actividades/actividades.routes';
import serviciosRoutes      from './modules/servicios/servicios.routes';
import salidasRoutes        from './modules/salidas/salidas.routes';
import horariosRoutes       from './modules/horarios/horarios.routes';
import reservasRoutes       from './modules/reservas/reservas.routes';
import participantesRoutes  from './modules/participantes/participantes.routes';
import pagosRoutes          from './modules/pagos/pagos.routes';
import liquidacionesRoutes  from './modules/liquidaciones/liquidaciones.routes';
import observacionesRoutes  from './modules/observaciones/observaciones.routes';
import soporteRoutes        from './modules/soporte/soporte.routes';

const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use('/uploads', express.static(path.resolve(env.upload.dir)));

const API = '/api/v1';
app.use(`${API}/auth`,           authRoutes);
app.use(`${API}/ubicaciones`,    ubicacionesRoutes);
app.use(`${API}/empresas`,       empresasRoutes);
app.use(`${API}/usuarios`,       usuariosRoutes);
app.use(`${API}/paquetes`,       paquetesRoutes);
app.use(`${API}/imagenes`,       imagenesRoutes);
app.use(`${API}/actividades`,    actividadesRoutes);
app.use(`${API}/servicios`,      serviciosRoutes);
app.use(`${API}/salidas`,        salidasRoutes);
app.use(`${API}/horarios`,       horariosRoutes);
app.use(`${API}/reservas`,       reservasRoutes);
app.use(`${API}/participantes`,  participantesRoutes);
app.use(`${API}/pagos`,          pagosRoutes);
app.use(`${API}/liquidaciones`,  liquidacionesRoutes);
app.use(`${API}/observaciones`,  observacionesRoutes);
app.use(`${API}/soporte`,        soporteRoutes);

app.get('/health', (_req, res) => res.json({ ok: true, version: '1.0.0' }));

app.use(notFoundHandler);
app.use(errorHandler);

export default app;