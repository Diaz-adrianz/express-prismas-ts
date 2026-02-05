import type { Request, Response } from 'express';
import BaseController from '../../../base/controller.base.js';
import { accessService, AccessService } from './access.service.js';
import type { CreateAccess, UpdateAccess } from './access.schema.js';
import type { BrowseQuery } from '../../../lib/browse-query/schema.js';
import { trackActivity } from '../../../middlewares/activity.middleware.js';
import { ItemService, itemService } from '../item/item.service.js';
import { Forbidden } from '../../../middlewares/error.middleware.js';
import { browseQueryJoin } from '../../../lib/browse-query/parser.js';

class AccessController extends BaseController {
  #service: AccessService;
  #itemService: ItemService;

  constructor() {
    super();
    this.#service = accessService;
    this.#itemService = itemService;
  }

  browse = async (req: Request<{}, {}, {}, BrowseQuery>, res: Response) => {
    if (!this.roleIs(req, 'Superadmin'))
      req._query = browseQueryJoin(
        req._query,
        'where',
        `userId:${req.user?.id}`
      );

    const data = await this.#service.browse(req._query);
    return this.success(res, data, 'Access list restrieved');
  };

  create = async (req: Request<{}, {}, CreateAccess>, res: Response) => {
    const isOwner = await this.#itemService.userAccess(
      req.body.itemId,
      req.user!.id,
      ['owner']
    );
    if (!isOwner) throw new Forbidden();

    const data = await this.#service.create(req.body);
    trackActivity(req, {
      service: 'drive',
      resource: 'Access',
      action: 'create',
    });
    return this.created(res, data, 'Access created');
  };

  update = async (
    req: Request<{ id: string }, {}, UpdateAccess>,
    res: Response
  ) => {
    const oldData = await this.#service.read(req.params.id);
    const isOwner = await this.#itemService.userAccess(
      oldData.itemId,
      req.user!.id,
      ['owner']
    );
    if (!isOwner) throw new Forbidden();

    const data = await this.#service.update(req.params.id, req.body);
    trackActivity(req, {
      service: 'drive',
      action: 'update',
      resource: 'Access',
      resourceId: data.id,
    });
    return this.created(res, data, 'Access updated');
  };

  delete = async (req: Request<{ id: string }>, res: Response) => {
    const oldData = await this.#service.read(req.params.id);
    const isOwner = await this.#itemService.userAccess(
      oldData.itemId,
      req.user!.id,
      ['owner']
    );
    if (!isOwner) throw new Forbidden();

    await this.#service.delete(req.params.id);
    trackActivity(req, {
      service: 'drive',
      action: 'delete',
      resource: 'Access',
      resourceId: req.params.id,
      message: 'Access deleted',
    });
    return this.noContent(res);
  };
}

const accessController = new AccessController();
export { accessController, AccessController };
