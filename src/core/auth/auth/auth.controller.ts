import type { Request, Response } from 'express';
import BaseController from '../../../base/controller.base.js';
import { authService, AuthService } from './auth.service.js';
import {
  ForgotPassword,
  ResetPassword,
  SendEmailVerification,
  SignUp,
  VerifyEmail,
} from './auth.schema.js';
import { Unauthenticated } from '../../../middlewares/error.middleware.js';
import { env } from '../../../config/env.js';
import { settings } from '../../../config/settings.js';
import { trackActivity } from '../../../middlewares/activity.middleware.js';

class AuthController extends BaseController {
  #service: AuthService;

  constructor() {
    super();
    this.#service = authService;
  }

  signUp = async (req: Request<{}, {}, SignUp>, res: Response) => {
    req.body.origin = req.headers.origin;
    const data = await this.#service.signUp(req.body);
    trackActivity(req, {
      level: 'warn',
      service: 'auth',
      actorType: 'user',
      actorId: data.id,
      data: {},
    });

    return this.success(res, data, 'User signed up using email and password');
  };

  signIn = async (req: Request, res: Response) => {
    if (!req.user) throw new Unauthenticated();
    const { at, rt, user } = await this.#service.signIn(req.user);
    res.cookie('rt', rt, {
      httpOnly: true,
      secure: !env.isDevelopment,
      sameSite: 'lax',
      maxAge: settings.TOKEN_REFRESH_EXP * 1000,
    });
    trackActivity(req, { level: 'warn', service: 'auth', data: {} });
    return this.success(
      res,
      { user, tokens: { at } },
      'User signed in using email and password'
    );
  };

  refreshToken = async (req: Request, res: Response) => {
    if (!req.cookies.rt) throw new Unauthenticated();
    const { at } = await this.#service.refreshToken(req.cookies.rt);
    return this.success(res, { tokens: { at } }, 'User session extended');
  };

  signOut = async (req: Request, res: Response) => {
    if (!req.cookies.rt) throw new Unauthenticated();
    await this.#service.signOut(req.cookies.rt);
    res.clearCookie('rt');
    return this.noContent(res);
  };

  signOutAll = async (req: Request, res: Response) => {
    if (!req.user?.id) throw new Unauthenticated();
    await this.#service.signOutAll(req.user.id);
    res.clearCookie('rt');
    return this.noContent(res);
  };

  sendEmailVerification = async (
    req: Request<{}, {}, SendEmailVerification>,
    res: Response
  ) => {
    req.body.origin = req.headers.origin;
    const data = await this.#service.sendEmailVerification(req.body);
    trackActivity(req, {
      level: 'warn',
      service: 'auth',
      actorType: 'user',
      actorId: data.id,
      data: {},
    });
    return this.success(res, null, 'Email verification sent');
  };

  verifyEmail = async (req: Request<{}, {}, VerifyEmail>, res: Response) => {
    const data = await this.#service.verifyEmail(req.body);
    trackActivity(req, {
      level: 'warn',
      service: 'auth',
      actorType: 'user',
      actorId: data.id,
      resource: 'User',
      resourceId: data.id,
      action: 'update verified',
      data: {},
    });
    return this.success(res, null, 'User email verified');
  };

  forgotPassword = async (
    req: Request<{}, {}, ForgotPassword>,
    res: Response
  ) => {
    req.body.origin = req.headers.origin;
    const data = await this.#service.forgotPassword(req.body);
    trackActivity(req, {
      level: 'warn',
      service: 'auth',
      actorType: 'user',
      actorId: data.id,
      data: {},
    });
    return this.success(res, null, 'Email reset password sent');
  };

  resetPassword = async (
    req: Request<{}, {}, ResetPassword>,
    res: Response
  ) => {
    const data = await this.#service.resetPassword(req.body);
    trackActivity(req, {
      level: 'warn',
      service: 'auth',
      actorType: 'user',
      actorId: data.userId,
      resource: 'Account',
      resourceId: data.id,
      action: 'update password',
      data: {},
    });
    return this.success(res, null, 'Account password changed');
  };
}

const authController = new AuthController();
export { authController, AuthController };
