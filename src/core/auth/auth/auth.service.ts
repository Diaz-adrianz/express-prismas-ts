import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import BaseService from '../../../base/service.base.js';
import { settings } from '../../../config/settings.js';
import { prisma, PrismaClient } from '../../../lib/prisma/db-auth/prisma.js';
import { redis } from '../../../lib/redis/redis.js';
import {
  BadRequest,
  NotFound,
  Unauthenticated,
} from '../../../middlewares/error.middleware.js';
import { generateId, sha256 } from '../../../utils/string.js';
import { userService } from '../user/user.service.js';
import {
  AccessPayload,
  ForgotPassword,
  RefreshPayload,
  ResetPassword,
  SendEmailVerification,
  SessionCache,
  SignUp,
  VerifyEmail,
} from './auth.schema.js';
import { env } from '../../../config/env.js';
import { mail } from '../../../lib/mail/mail.js';
import { now } from '../../../utils/date.js';
import { logger } from '../../../lib/logger/logger.js';
import { Keys } from '../../../lib/redis/keys.js';
import { AccountProvider } from '../account/account.schema.js';

class AuthService extends BaseService<PrismaClient> {
  #userService;

  constructor() {
    super(prisma);
    this.#userService = userService;
  }

  signUp = async (payload: SignUp) => {
    const sameEmail = await this.prisma.user.count({
      where: { email: payload.email },
    });
    if (sameEmail) throw new BadRequest('Email already used');

    const user = await this.#userService.create({
      email: payload.email,
      name: payload.name,
      password: payload.password,
      roleName: 'User',
    });

    try {
      this.sendEmailVerification({ email: user.email, origin: payload.origin });
    } catch (error) {
      logger.error(error);
    }

    return user;
  };

  signIn = async (user: Express.User) => {
    const userData = await this.prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: {
        id: true,
        name: true,
        email: true,
        roles: { where: { isActive: true }, select: { id: true, name: true } },
      },
    });

    const sid = generateId();
    const acc: AccessPayload = {
      sub: userData.id,
      sid,
    };

    const { token: at } = this.signAccessToken(acc);
    const { raw: rt, hash: rtHash } = this.signRefreshToken();

    const rtKey = Keys.REFRESH(rtHash);
    const ref: RefreshPayload = {
      sub: acc.sub,
      sid: acc.sid,
    };

    const sesKey = Keys.SESSION(sid);
    const ses: SessionCache = {
      sub: acc.sub,
      sid: acc.sid,
      nm: userData.name,
      rls: userData.roles.map((r) => r.name),
      rth: rtHash,
      cat: Date.now(),
    };

    const multi = redis.multi();
    multi.set(rtKey, JSON.stringify(ref), 'EX', settings.TOKEN_REFRESH_EXP);
    multi.set(sesKey, JSON.stringify(ses), 'EX', settings.TOKEN_REFRESH_EXP);
    multi.sadd(Keys.SESSIONS(acc.sub), sid);
    await multi.exec();

    return { user: userData, at, rt };
  };

  refreshToken = async (oldRt: string) => {
    if (!oldRt) throw new Unauthenticated();

    const rtHash = sha256(oldRt),
      rtKey = Keys.REFRESH(rtHash);

    const refc = await redis.get(rtKey);
    if (!refc) throw new Unauthenticated();

    const ref = JSON.parse(refc) as RefreshPayload;

    const sesc = await redis.get(Keys.SESSION(ref.sid));
    if (!sesc) throw new Unauthenticated();

    const ses = JSON.parse(sesc) as SessionCache;

    if (ses.rth !== rtHash) throw new Unauthenticated();

    const acc: AccessPayload = {
      sub: ref.sub,
      sid: ref.sid,
    };
    const { token: at } = this.signAccessToken(acc);

    return { at };
  };

  signOut = async (rt: string) => {
    if (!rt) throw new Unauthenticated();

    const rtHash = sha256(rt);
    const rtKey = Keys.REFRESH(rtHash);

    const refresh = await redis.get(rtKey);
    if (!refresh) throw new Unauthenticated();

    const ref = JSON.parse(refresh) as RefreshPayload;

    const multi = redis.multi();
    multi.del(rtKey);
    multi.del(Keys.SESSION(ref.sid));
    multi.srem(Keys.SESSIONS(ref.sub), ref.sid);
    await multi.exec();
  };

  signOutAll = async (sub: string) => {
    const sids = await redis.smembers(Keys.SESSIONS(sub));
    if (!sids.length) return;

    const multi = redis.multi();

    for (const sid of sids) {
      const sesc = await redis.get(Keys.SESSION(sid));
      if (!sesc) {
        multi.del(Keys.SESSION(sid));
        continue;
      }
      const ses = JSON.parse(sesc) as SessionCache;
      if (ses.rth) multi.del(Keys.REFRESH(ses.rth));

      multi.del(Keys.SESSION(sid));
    }

    multi.del(Keys.SESSIONS(sub));
    await multi.exec();
  };

  sendEmailVerification = async (payload: SendEmailVerification) => {
    if (!payload.origin || !env.TRUSTED_ORIGINS.includes(payload.origin))
      throw new BadRequest('Origin not trusted');

    const user = await this.prisma.user.findUnique({
      where: { email: payload.email },
    });
    if (!user) throw new NotFound('Account not found');
    if (user.isVerified) throw new BadRequest('Email already verified');

    const token = crypto.randomBytes(32).toString('hex');
    const ttlSeconds = settings.TOKEN_EMAILVERIFICATION_EXP;
    await redis.set(
      Keys.EMAIL_VERIF(token),
      JSON.stringify({ userId: user.id }),
      'EX',
      ttlSeconds
    );

    const verifyLink = `${payload.origin}/auth/verify-email?token=${token}`;
    const expiresInMinutes = Math.ceil(ttlSeconds / 60);

    const content = await mail.render('email-verification.html', {
      verifyLink,
      expiresIn:
        expiresInMinutes <= 1 ? '1 minute' : `${expiresInMinutes} minutes`,
    });
    if (content)
      mail.send({
        to: payload.email,
        subject: 'Email Verification',
        content,
      });

    return user;
  };

  verifyEmail = async (payload: VerifyEmail) => {
    const cached = await redis.get(Keys.EMAIL_VERIF(payload.token));
    if (!cached) throw new BadRequest('Token invalid');

    const { userId } = JSON.parse(cached) as { userId?: string };

    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { isVerified: true, isActive: true, verifiedAt: now() },
    });

    await redis.del(Keys.EMAIL_VERIF(payload.token));
    return user;
  };

  forgotPassword = async (payload: ForgotPassword) => {
    if (!payload.origin || !env.TRUSTED_ORIGINS.includes(payload.origin))
      throw new BadRequest('Origin not trusted');

    const user = await this.prisma.user.findUnique({
      where: { email: payload.email },
      include: {
        accounts: {
          where: {
            provider: AccountProvider.LOCAL,
            providerAccountId: `local-${payload.email}`,
          },
        },
      },
    });
    if (!user) throw new NotFound('Account not found');
    if (!user.isActive) throw new BadRequest('Account suspended');

    const { accounts, ...userData } = user;
    if (accounts.length <= 0)
      throw new BadRequest('Your account uses a different sign-in method');

    const token = crypto.randomBytes(32).toString('hex');
    const ttlSeconds = settings.TOKEN_RESETPASS_EXP;
    await redis.set(
      Keys.RESET_PASS(token),
      JSON.stringify({ userId: user.id, email: payload.email }),
      'EX',
      ttlSeconds
    );

    const link = `${payload.origin}/auth/reset-password?token=${token}`;
    const expiresInMinutes = Math.ceil(ttlSeconds / 60);

    const content = await mail.render('forgot-password.html', {
      link,
      expiresIn:
        expiresInMinutes <= 1 ? '1 minute' : `${expiresInMinutes} minutes`,
    });
    if (content)
      mail.send({
        to: payload.email,
        subject: 'Reset Password Request',
        content,
      });

    return userData;
  };

  resetPassword = async (payload: ResetPassword) => {
    const cached = await redis.get(Keys.RESET_PASS(payload.token));
    if (!cached) throw new BadRequest('Access expired');

    const { userId, email } = JSON.parse(cached) as {
      userId?: string;
      email?: string;
    };

    if (!userId || !email) throw new BadRequest('Access expired');

    const password = await this.#userService.hashPassword(payload.password);
    const data = await this.prisma.account.update({
      where: {
        userId,
        provider_providerAccountId: {
          provider: AccountProvider.LOCAL,
          providerAccountId: `local-${email}`,
        },
      },
      data: { password: password },
    });
    await redis.del(Keys.RESET_PASS(payload.token));

    return data;
  };

  revokeSession = async (sub: string, sid: string) => {
    const sesc = await redis.get(Keys.SESSION(sid));
    if (sesc) {
      const ses = JSON.parse(sesc) as SessionCache;
      if (ses.rth) await redis.del(Keys.REFRESH(ses.rth));
    }

    const multi = redis.multi();
    multi.del(Keys.SESSION(sid));
    multi.srem(Keys.SESSIONS(sub), sid);
    await multi.exec();
  };

  verifyAccess = async (token: string) => {
    let payload;
    try {
      payload = jwt.verify(token, env.JWT_ACCESS_SECRET, {
        issuer: env.JWT_ISSUER,
      }) as AccessPayload;
    } catch {
      throw new Unauthenticated();
    }
    const ses = await redis.get(Keys.SESSION(payload.sid));
    if (!ses) throw new Unauthenticated();

    return JSON.parse(ses) as SessionCache;
  };

  private signRefreshToken = () => {
    const raw = crypto.randomBytes(48).toString('base64url');
    const hash = sha256(raw);
    return { raw, hash };
  };

  private signAccessToken = (payload: AccessPayload) => {
    const jti = generateId();
    const token = jwt.sign(payload, env.JWT_ACCESS_SECRET, {
      expiresIn: settings.TOKEN_ACCESS_EXP,
      issuer: env.JWT_ISSUER,
      jwtid: jti,
    });
    return { token };
  };
}

const authService = new AuthService();
export { authService, AuthService };
