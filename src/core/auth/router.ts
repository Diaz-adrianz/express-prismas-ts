import { Router } from 'express';
import roleRouter from './role/role.router.js';
import permissionRouter from './permission/permission.router.js';
import accountRouter from './account/account.router.js';
import userRouter from './user/user.router.js';
import rootAuthRouter from './auth/auth.router.js';

const r = Router();

r.use('/roles', roleRouter);
r.use('/permissions', permissionRouter);
r.use('/accounts', accountRouter);
r.use('/users', userRouter);
r.use(rootAuthRouter);

const authRouter = r;
export default authRouter;
