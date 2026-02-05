import type { Request, Response } from 'express';
import BaseController from '../../../base/controller.base.js';
import { accountService, AccountService } from './account.service.js';
import type { BrowseQuery } from '../../../lib/browse-query/schema.js';
import { trackActivity } from '../../../middlewares/activity.middleware.js';
import { browseQueryJoin } from '../../../lib/browse-query/parser.js';
import { NotFound } from '../../../middlewares/error.middleware.js';

class AccountController extends BaseController {
  #service: AccountService;

  constructor() {
    super();
    this.#service = accountService;
  }

  browse = async (req: Request<{}, {}, {}, BrowseQuery>, res: Response) => {
    if (!this.roleIs(req, 'Superadmin', 'Admin'))
      req.validQuery = browseQueryJoin(
        req.validQuery,
        'where',
        `userId:${req.user?.id}`
      );
    const data = await this.#service.browse(req.validQuery);
    return this.success(res, data, 'Account list restrieved');
  };

  read = async (req: Request<{ id: string }>, res: Response) => {
    const data = await this.#service.read(req.params.id);
    if (!this.roleIs(req, 'Superadmin', 'Admin') && data.userId != req.user?.id)
      throw new NotFound('Account not found');
    return this.success(res, data, 'Account retrieved');
  };

  delete = async (req: Request<{ id: string }>, res: Response) => {
    const data = await this.#service.read(req.params.id);
    if (!this.roleIs(req, 'Superadmin', 'Admin') && data.userId != req.user?.id)
      throw new NotFound('Account not found');

    await this.#service.delete(req.params.id);
    trackActivity(req, {
      service: 'auth',
      action: 'delete',
      resource: 'Account',
      resourceId: req.params.id,
      message: 'Account deleted',
    });
    return this.noContent(res);
  };
}

const accountController = new AccountController();
export { accountController, AccountController };
