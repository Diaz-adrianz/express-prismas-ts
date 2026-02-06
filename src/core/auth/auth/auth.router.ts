import { Router } from 'express';
import { authController } from './auth.controller.js';
import { validate } from '../../../middlewares/validator.middleware.js';
import { requireAuth } from '../../../middlewares/auth.middleware.js';
import {
  forgotPasswordSchema,
  resetPasswordSchema,
  SendEmailVerificationSchema,
  SignInSchema,
  SignUpSchema,
  VerifyEmailSchema,
} from './auth.schema.js';
import strategies from './strategies/index.js';

const r = Router(),
  controller = authController;

r.post('/signup', validate({ body: SignUpSchema }), controller.signUp);

r.post(
  '/signin',
  validate({ body: SignInSchema }),
  strategies.authenticate('local', { session: false }),
  controller.signIn
);

r.post('/refresh', controller.refreshToken);

r.delete('/signout', controller.signOut);

r.delete('/signout-all', requireAuth(), controller.signOutAll);

r.post(
  '/send-email-verification',
  validate({ body: SendEmailVerificationSchema }),
  controller.sendEmailVerification
);

r.post(
  '/verify-email',
  validate({ body: VerifyEmailSchema }),
  controller.verifyEmail
);

r.post(
  '/forgot-password',
  validate({ body: forgotPasswordSchema }),
  controller.forgotPassword
);

r.post(
  '/reset-password',
  validate({ body: resetPasswordSchema }),
  controller.resetPassword
);

const authRouter = r;
export default authRouter;
