import { Router } from 'express';
import authRouter from './core/auth/router';
import logRouter from './core/log/router';
import driveRouter from './core/drive/router';

const r = Router();

r.use('/auth', authRouter);
r.use('/log', logRouter);
r.use('/drive', driveRouter);

const router = r;
export default router;
