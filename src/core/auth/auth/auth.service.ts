import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import BaseService from '../../../base/service.base.js';
import { settings } from '../../../config/settings.js';
import { prisma, PrismaClient } from '../../../lib/prisma/db-auth/prisma.js';
import {
  keyEmailVerif,
  keyRefresh,
  keySession,
  keySessions,
} from '../../../lib/redis/keys.js';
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
  RefreshPayload,
  SendEmailVerification,
  SessionCache,
  SignUp,
  VerifyEmail,
} from './auth.schema.js';
import { env } from '../../../config/env.js';
import { mail } from '../../../lib/mail/mail.js';
import { now } from '../../../utils/date.js';
import { logger } from '../../../lib/logger/logger.js';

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
      ...payload,
      roleName: 'User',
    });

    try {
      this.sendEmailVerification({ email: user.email });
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

    const rtKey = keyRefresh(rtHash);
    const ref: RefreshPayload = {
      sub: acc.sub,
      sid: acc.sid,
    };

    const sesKey = keySession(sid);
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
    multi.sadd(keySessions(acc.sub), sid);
    await multi.exec();

    return { user: userData, at, rt };
  };

  refreshToken = async (oldRt: string) => {
    if (!oldRt) throw new Unauthenticated();

    const rtHash = sha256(oldRt),
      rtKey = keyRefresh(rtHash);

    const refc = await redis.get(rtKey);
    if (!refc) throw new Unauthenticated();

    const ref = JSON.parse(refc) as RefreshPayload;

    const sesc = await redis.get(keySession(ref.sid));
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
    const rtKey = keyRefresh(rtHash);

    const refresh = await redis.get(rtKey);
    if (!refresh) throw new Unauthenticated();

    const ref = JSON.parse(refresh) as RefreshPayload;

    const multi = redis.multi();
    multi.del(rtKey);
    multi.del(keySession(ref.sid));
    multi.srem(keySessions(ref.sub), ref.sid);
    await multi.exec();
  };

  signOutAll = async (sub: string) => {
    const sids = await redis.smembers(keySessions(sub));
    if (!sids.length) return;

    const multi = redis.multi();

    for (const sid of sids) {
      const sesc = await redis.get(keySession(sid));
      if (!sesc) {
        multi.del(keySession(sid));
        continue;
      }
      const ses = JSON.parse(sesc) as SessionCache;
      if (ses.rth) multi.del(keyRefresh(ses.rth));

      multi.del(keySession(sid));
    }

    multi.del(keySessions(sub));
    await multi.exec();
  };

  sendEmailVerification = async (payload: SendEmailVerification) => {
    const user = await this.prisma.user.findUnique({
      where: { email: payload.email },
    });
    if (!user) throw new NotFound('Account not found');
    if (user.isVerified) throw new BadRequest('Email already verified');

    const token = crypto.randomBytes(32).toString('hex');
    const ttlSeconds = settings.TOKEN_EMAILVERIFICATION_EXP;
    await redis.set(
      keyEmailVerif(token),
      JSON.stringify({ userId: user.id }),
      'EX',
      ttlSeconds
    );

    const verifyLink = `/auth/verify-email?token=${token}`;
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
  };

  verifyEmail = async (payload: VerifyEmail) => {
    const cached = await redis.get(keyEmailVerif(payload.token));
    if (!cached) throw new BadRequest('Token invalid');

    const { userId } = JSON.parse(cached) as { userId?: string };

    await this.prisma.user.update({
      where: { id: userId },
      data: { isVerified: true, isActive: true, verifiedAt: now() },
    });
  };

  revokeSession = async (sub: string, sid: string) => {
    const sesc = await redis.get(keySession(sid));
    if (sesc) {
      const ses = JSON.parse(sesc) as SessionCache;
      if (ses.rth) await redis.del(keyRefresh(ses.rth));
    }

    const multi = redis.multi();
    multi.del(keySession(sid));
    multi.srem(keySessions(sub), sid);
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
    const ses = await redis.get(keySession(payload.sid));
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
