import { Router } from 'express';
import { accessController } from './access.controller.js';
import { validate } from '../../../middlewares/validator.middleware.js';
import { browseQuerySchema } from '../../../lib/browse-query/schema.js';
import { createAccessSchema, updateAccessSchema } from './access.schema.js';
import { requireAuth } from '../../../middlewares/auth.middleware.js';
import { requirePermissions } from '../../../middlewares/permission.middleware.js';

const r = Router(),
  controller = accessController;

r.get(
  '/browse',
  requireAuth(),
  requirePermissions('access.browse'),
  validate({ query: browseQuerySchema }),
  controller.browse
);

r.post(
  '/create',
  requireAuth(),
  requirePermissions('access.create'),
  validate({ body: createAccessSchema }),
  controller.create
);

r.patch(
  '/update/:id',
  requireAuth(),
  requirePermissions('access.update'),
  validate({ body: updateAccessSchema }),
  controller.update
);

r.delete(
  '/delete/:id',
  requireAuth(),
  requirePermissions('access.delete'),
  controller.delete
);

const accessRouter = r;
export default accessRouter;
