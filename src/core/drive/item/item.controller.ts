import type { NextFunction, Request, Response } from 'express';
import BaseController from '../../../base/controller.base.js';
import { itemService, ItemService } from './item.service.js';
import type { CreateItem, UpdateItem } from './item.schema.js';
import type { BrowseQuery } from '../../../lib/browse-query/schema.js';
import { trackActivity } from '../../../middlewares/activity.middleware.js';
import { browseQueryJoin } from '../../../lib/browse-query/parser.js';
import { Forbidden, NotFound } from '../../../middlewares/error.middleware.js';

class ItemController extends BaseController {
  #service: ItemService;

  constructor() {
    super();
    this.#service = itemService;
  }

  view = async (req: Request<{ id: string }>, res: Response) => {
    const data = await this.#service.read(req.params.id);
    if (
      (!this.roleIs(req, 'Superadmin', 'Admin') &&
        !data.accesses.some((a) => a.userId == req.user?.id)) ||
      !data.file
    )
      throw new NotFound('Item not found');

    const url = await this.#service.getFileUrl(data.file.storageKey);
    return this.success(
      res,
      {
        url,
        fileName: data.name,
        mimeType: data.file.mimeType,
        sizeBytes: data.file.sizeBytes,
      },
      'File signed url retrieved'
    );
  };

  download = async (
    req: Request<{ id: string }>,
    res: Response,
    next: NextFunction
  ) => {
    const data = await this.#service.read(req.params.id);
    if (
      (!this.roleIs(req, 'Superadmin', 'Admin') &&
        !data.accesses.some((a) => a.userId == req.user?.id)) ||
      !data.file
    )
      throw new NotFound('Item not found');

    const stream = await this.#service.getFile(data.file.storageKey);
    const fileName = data.name ?? 'file';
    res.setHeader(
      'Content-Type',
      data.file.mimeType ?? 'application/octet-stream'
    );
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    if (data.file.sizeBytes !== undefined)
      res.setHeader('Content-Length', data.file.sizeBytes.toString());
    stream.on('error', next);
    stream.pipe(res);
  };

  browse = async (req: Request<{}, {}, {}, BrowseQuery>, res: Response) => {
    if (!this.roleIs(req, 'Superadmin', 'Admin'))
      req._query = browseQueryJoin(
        req._query,
        'in_',
        `accesses.some.userId:${req.user?.id}`
      );
    const data = await this.#service.browse(req._query);
    return this.success(res, data, 'Item list restrieved');
  };

  create = async (req: Request<{}, {}, CreateItem>, res: Response) => {
    req.body.ownerId = req.user!.id;
    req.body.file = req.file;
    const data = await this.#service.create(req.body);
    trackActivity(req, {
      service: 'drive',
      resource: 'Item',
      action: 'create',
    });
    return this.created(res, data, 'Item created');
  };

  read = async (req: Request<{ id: string }>, res: Response) => {
    const data = await this.#service.read(req.params.id);
    if (
      !this.roleIs(req, 'Superadmin', 'Admin') &&
      !data.accesses.some((a) => a.userId == req.user?.id)
    )
      throw new NotFound('Item not found');

    return this.success(res, data, 'Item retrieved');
  };

  update = async (
    req: Request<{ id: string }, {}, UpdateItem>,
    res: Response
  ) => {
    const isOwner = await this.#service.userAccess(
      req.params.id,
      req.user!.id,
      ['owner', 'editor']
    );
    if (!isOwner) throw new Forbidden('You are not the owner');

    if (req.body.parentId) {
      const isOwnerParent = await this.#service.userAccess(
        req.body.parentId,
        req.user!.id,
        ['owner']
      );
      if (!isOwnerParent) throw new Forbidden('You are not the owner');
    }

    const data = await this.#service.update(req.params.id, req.body);
    trackActivity(req, {
      service: 'drive',
      action: 'update',
      resource: 'Item',
      resourceId: data.id,
    });
    return this.created(res, data, 'Item updated');
  };

  delete = async (req: Request<{ id: string }>, res: Response) => {
    const isOwner = await this.#service.userAccess(
      req.params.id,
      req.user!.id,
      ['owner']
    );
    if (!isOwner) throw new Forbidden('You are not the owner');

    await this.#service.delete(req.params.id);
    trackActivity(req, {
      service: 'drive',
      action: 'delete',
      resource: 'Item',
      resourceId: req.params.id,
      message: 'Item deleted',
    });
    return this.noContent(res);
  };
}

const itemController = new ItemController();
export { itemController, ItemController };
