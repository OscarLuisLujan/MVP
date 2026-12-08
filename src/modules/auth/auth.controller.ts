import { Request, Response, NextFunction } from 'express';
import * as service from './auth.service';
import { loginSchema, registerSchema } from './auth.schemas';

export const register = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = registerSchema.parse(req.body);
    res.status(201).json(await service.register(data));
  } catch (e) { next(e); }
};

export const login = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = loginSchema.parse(req.body);
    res.json(await service.login(data));
  } catch (e) { next(e); }
};

export const me = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await service.me(req.user!.id_usuario));
  } catch (e) { next(e); }
};