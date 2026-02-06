import { Router } from 'express';
import activityRouter from './activity/activity.router.js';

const r = Router();

r.use('/activities', activityRouter);

const logRouter = r;
export default logRouter;
