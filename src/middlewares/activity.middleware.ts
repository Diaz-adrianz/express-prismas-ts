import { NextFunction, Request, Response } from 'express';
import {
  ActivityLevel,
  CreateActivity,
} from '../core/log/activity/activity.schema.js';
import { now } from '../utils/date.js';
import { logger } from '../lib/logger/logger.js';
import { prisma } from '../lib/prisma/db-log/prisma.js';

const trackActivity = (req: Request, payload: Partial<CreateActivity>) => {
  req.activity = { ...(req.activity ?? {}), ...payload };
  return;
};

const saveActivity = (req: Request, res: Response, next: NextFunction) => {
  const originalJson = res.json.bind(res);
  let resBody: any;

  res.json = ((body: any) => {
    resBody = body;
    return originalJson(body);
  }) as Response['json'];

  res.on('finish', async () => {
    const reqActivity = req.activity;
    if (!reqActivity || !reqActivity.service) return;

    try {
      const activity: CreateActivity = {
        ts: reqActivity.ts ?? now().toISOString(),
        level: (reqActivity.level as ActivityLevel) ?? 'info',
        service: reqActivity.service,
        message: reqActivity.message ?? resBody?.message ?? '-',
        actorType: (reqActivity.actorType ?? req.user) ? 'user' : 'system',
        actorName: reqActivity.actorName,
        actorRoles: reqActivity.actorRoles,
        actorIp: reqActivity.actorIp ?? req.ip,
        userAgent: reqActivity.userAgent ?? req.headers['user-agent'],
        resource: reqActivity.resource,
        resourceId: reqActivity.resourceId,
        action: reqActivity.action,
        data: reqActivity.data,
      };

      const isUser = req.user && activity.actorType == 'user';
      activity.actorId =
        activity.actorId ?? (isUser ? req.user?.id : undefined);
      activity.actorName =
        activity.actorName ?? (isUser ? req.user?.name : undefined);
      activity.actorRoles =
        activity.actorRoles ?? (isUser ? req.user?.roles : undefined);

      activity.data = activity.data ?? {
        url: req.originalUrl ?? req.url,
        query: req._query ?? req.query,
        body: req.body,
      };

      await prisma.activity.create({
        data: activity,
      });
    } catch (error) {
      logger.error(error);
    }
  });

  next();
};

export { trackActivity, saveActivity };
