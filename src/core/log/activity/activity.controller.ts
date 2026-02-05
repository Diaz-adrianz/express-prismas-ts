import type { Request, Response } from 'express';
import BaseController from '../../../base/controller.base.js';
import { activityService, ActivityService } from './activity.service.js';
import type { BrowseQuery } from '../../../lib/browse-query/schema.js';
import { browseQueryJoin } from '../../../lib/browse-query/parser.js';
import { NotFound } from '../../../middlewares/error.middleware.js';

class ActivityController extends BaseController {
  #service: ActivityService;

  constructor() {
    super();
    this.#service = activityService;
  }

  browse = async (req: Request<{}, {}, {}, BrowseQuery>, res: Response) => {
    if (!this.roleIs(req, 'Superadmin'))
      req.validQuery = browseQueryJoin(
        req.validQuery,
        'where',
        `actorId:${req.user?.id}`
      );

    const data = await this.#service.browse(req.validQuery);
    return this.success(res, data, 'Activity list restrieved');
  };

  read = async (req: Request<{ id: string }>, res: Response) => {
    const data = await this.#service.read(req.params.id);
    if (!this.roleIs(req, 'Superadmin') && data.actorId != req.user?.id)
      throw new NotFound('Activity not found');

    return this.success(res, data, 'Activity retrieved');
  };
}

const activityController = new ActivityController();
export { activityController, ActivityController };
