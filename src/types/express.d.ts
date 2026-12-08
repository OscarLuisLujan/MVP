import 'express';

export interface AuthPayload {
  id_usuario: number;
  id_rol: number;
  rol: string;
  id_empresa: number | null;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthPayload;
    }
  }
}