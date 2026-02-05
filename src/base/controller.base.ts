import type { Request, Response } from 'express';
import httpStatus from 'http-status';

class BaseController {
  constructor() {}

  private sanitize = <T>(value: T) => {
    if (value === undefined) return value;
    return JSON.parse(
      JSON.stringify(value, (_key, val) =>
        typeof val === 'bigint' ? val.toString() : val
      )
    );
  };

  protected success = <T>(
    res: Response,
    data: T,
    message: string = 'Success'
  ) => {
    const payload = this.sanitize(data);
    return res.status(httpStatus.OK).json({
      status: true,
      message,
      data: payload,
    });
  };

  protected created = <T>(
    res: Response,
    data: T,
    message: string = 'Created'
  ) => {
    const payload = this.sanitize(data);
    return res.status(httpStatus.CREATED).json({
      status: true,
      message,
      data: payload,
    });
  };

  protected noContent = (res: Response) => {
    return res.status(httpStatus.NO_CONTENT).send();
  };

  roleIs = (req: Request<{}, {}, {}, {}>, ...roles: string[]) => {
    return roles.some((r) => req.user?.roles?.includes(r));
  };
}

export default BaseController;
