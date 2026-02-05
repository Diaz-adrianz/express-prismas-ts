import { Router } from 'express';
import itemRouter from './item/item.router';
import accessRouter from './access/access.router';

const r = Router();

r.use('/items', itemRouter);
r.use('/accesses', accessRouter);

const driveRouter = r;
export default driveRouter;
