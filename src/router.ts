import { Router } from 'express';
import authRouter from './core/auth/router.js';
import logRouter from './core/log/router.js';
import driveRouter from './core/drive/router.js';

const r = Router();

r.use('/auth', authRouter);
r.use('/log', logRouter);
r.use('/drive', driveRouter);

const router = r;
export default router;
