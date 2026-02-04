import { Router } from 'express';
import authRouter from './core/auth/router';
import logRouter from './core/log/router';

const r = Router();

r.use('/auth', authRouter);
r.use('/log', logRouter);

const router = r;
export default router;
