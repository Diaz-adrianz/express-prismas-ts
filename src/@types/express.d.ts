declare namespace Express {
  interface User {
    id: string;
    name: string;
    roles: string[];
  }

  interface Request<_ = any, _ = any, _ = any, ReqQuery = any> {
    user?: User;
    activity?: {
      ts?: string;
      level?: string;
      service?: string;
      message?: string;
      actorType?: string;
      actorId?: string;
      actorName?: string;
      actorRoles?: string[];
      actorIp?: string;
      userAgent?: string;
      resource?: string;
      resourceId?: string;
      action?: string;
      data?: Record<string, any>;
    };
    validQuery?: ReqQuery;
  }
}
