import { Router } from 'express';
import roleRouter from './role/role.router';
import permissionRouter from './permission/permission.router';
import accountRouter from './account/account.router';
import userRouter from './user/user.router';
import rootAuthRouter from './auth/auth.router';

const r = Router();

r.use('/roles', roleRouter);
r.use('/permissions', permissionRouter);
r.use('/accounts', accountRouter);
r.use('/users', userRouter);
r.use(rootAuthRouter);

const authRouter = r;
export default authRouter;
