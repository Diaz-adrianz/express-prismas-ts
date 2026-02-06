import { Router } from 'express';
import itemRouter from './item/item.router.js';
import accessRouter from './access/access.router.js';

const r = Router();

r.use('/items', itemRouter);
r.use('/accesses', accessRouter);

const driveRouter = r;
export default driveRouter;
