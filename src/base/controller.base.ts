import type { Request, Response } from 'express';
import httpStatus from 'http-status';

class BaseController {
  constructor() {}

  protected success = <T>(
    res: Response,
    data: T,
    message: string = 'Success'
  ) => {
    return res.status(httpStatus.OK).json({
      status: true,
      message,
      data,
    });
  };

  protected created = <T>(
    res: Response,
    data: T,
    message: string = 'Created'
  ) => {
    return res.status(httpStatus.CREATED).json({
      status: true,
      message,
      data,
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
