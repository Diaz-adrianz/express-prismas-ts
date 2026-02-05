import { Router } from 'express';
import { itemController } from './item.controller.js';
import { validate } from '../../../middlewares/validator.middleware.js';
import { browseQuerySchema } from '../../../lib/browse-query/schema.js';
import { createItemSchema, updateItemSchema } from './item.schema.js';
import { requireAuth } from '../../../middlewares/auth.middleware.js';
import { requirePermissions } from '../../../middlewares/permission.middleware.js';
import { upload } from '../../../middlewares/upload.middleware.js';

const r = Router(),
  controller = itemController;

r.get(
  '/view/:id',
  requireAuth(),
  requirePermissions('item.read'),
  controller.view
);

r.get(
  '/download/:id',
  requireAuth(),
  requirePermissions('item.read'),
  controller.download
);

r.get(
  '/browse',
  requireAuth(),
  requirePermissions('item.browse'),
  validate({ query: browseQuerySchema }),
  controller.browse
);

r.post(
  '/create',
  requireAuth(),
  upload({ types: '*' }).single('file'),
  requirePermissions('item.create'),
  validate({ body: createItemSchema }),
  controller.create
);

r.get(
  '/read/:id',
  requireAuth(),
  requirePermissions('item.read'),
  controller.read
);

r.patch(
  '/update/:id',
  requireAuth(),
  requirePermissions('item.update'),
  validate({ body: updateItemSchema }),
  controller.update
);

r.delete(
  '/delete/:id',
  requireAuth(),
  requirePermissions('item.delete'),
  controller.delete
);

const itemRouter = r;
export default itemRouter;
