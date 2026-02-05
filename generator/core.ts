import fs from 'fs';
import path from 'path';
import { program } from 'commander';

program.option('--service <service>', 'Target service name');
program.option(
  '--prisma <prisma>',
  'Prisma client folder located in src/lib/prisma/'
);
program.option('--model <model>', 'Prisma model name (pascal case)');

program.parse(process.argv);

const options = program.opts();

if (!options.service) {
  console.error('--service is required');
  process.exit(1);
}
if (!options.prisma) {
  console.error('--prisma is required');
  process.exit(1);
}
if (!options.model) {
  console.error('--model is required');
  process.exit(1);
}

const service = options.service;
const prisma = options.prisma;
const modelPascal = options.model;
const modelLower = modelPascal.toLowerCase();
const modelSnake = modelPascal.charAt(0).toLowerCase() + modelPascal.slice(1);
const basePath = path.join(`./src/core/${service}`, modelLower);

if (!fs.existsSync(basePath)) {
  fs.mkdirSync(basePath, { recursive: true });
}

const files = [
  {
    name: modelLower + '.schema.ts',
    content: `import * as y from 'yup';

// create one
export const create${modelPascal}Schema = y.object({
  // ...
});

export type Create${modelPascal} = y.InferType<typeof create${modelPascal}Schema>;

// update one
export const update${modelPascal}Schema = y.object({
  // ...
});

export type Update${modelPascal} = y.InferType<typeof update${modelPascal}Schema>;
`,
  },
  {
    name: modelLower + '.router.ts',
    content: `import { Router } from 'express';
import { ${modelLower}Controller } from './${modelLower}.controller.js';
import { validate } from '../../../middlewares/validator.middleware.js';
import { browseQuerySchema } from '../../../lib/browse-query/schema.js';
import { create${modelPascal}Schema, update${modelPascal}Schema } from './${modelLower}.schema.js';
import { requireAuth } from '../../../middlewares/auth.middleware.js';
import { requirePermissions } from '../../../middlewares/permission.middleware.js';

const r = Router(),
  controller = ${modelLower}Controller;

r.get(
  '/browse',
  requireAuth(),
  requirePermissions('${modelLower}.browse'),
  validate({ query: browseQuerySchema }),
  controller.browse
);

r.post(
  '/create',
  requireAuth(),
  requirePermissions('${modelLower}.create'),
  validate({ body: create${modelPascal}Schema }),
  controller.create
);

r.get(
  '/read/:id', 
  requireAuth(),
  requirePermissions('${modelLower}.read'),
  controller.read
);

r.patch(
  '/update/:id',
  requireAuth(),
  requirePermissions('${modelLower}.update'),
  validate({ body: update${modelPascal}Schema }),
  controller.update
);

r.delete(
  '/delete/:id', 
  requireAuth(),
  requirePermissions('${modelLower}.delete'),
  controller.delete
);

const ${modelLower}Router = r;
export default ${modelLower}Router;
`,
  },
  {
    name: modelLower + '.controller.ts',
    content: `import type { Request, Response } from 'express';
import BaseController from '../../../base/controller.base.js';
import { ${modelLower}Service, ${modelPascal}Service } from './${modelLower}.service.js';
import type { Create${modelPascal}, Update${modelPascal} } from './${modelLower}.schema.js';
import type { BrowseQuery } from '../../../lib/browse-query/schema.js';
import { trackActivity } from '../../../middlewares/activity.middleware.js';

class ${modelPascal}Controller extends BaseController {
  #service: ${modelPascal}Service;

  constructor() {
    super();
    this.#service = ${modelLower}Service;
  }

  browse = async (req: Request<{}, {}, {}, BrowseQuery>, res: Response) => {
    const data = await this.#service.browse(req.validQuery);
    return this.success(res, data, '${modelPascal} list restrieved');
  };

  create = async (req: Request<{}, {}, Create${modelPascal}>, res: Response) => {
    const data = await this.#service.create(req.body);
    trackActivity(req, { service: '${service}', resource: '${modelPascal}', action: 'create' });
    return this.created(res, data, '${modelPascal} created');
  };

  read = async (req: Request<{ id: string }>, res: Response) => {
    const data = await this.#service.read(req.params.id);
    return this.success(res, data, '${modelPascal} retrieved');
  };

  update = async (
    req: Request<{ id: string }, {}, Update${modelPascal}>,
    res: Response
  ) => {
    const data = await this.#service.update(req.params.id, req.body);
    trackActivity(req, {
      service: '${service}',
      action: 'update',
      resource: '${modelPascal}',
      resourceId: data.id,
    });
    return this.created(res, data, '${modelPascal} updated');
  };

  delete = async (req: Request<{ id: string }>, res: Response) => {
    await this.#service.delete(req.params.id);
    trackActivity(req, {
      service: '${service}',
      action: 'delete',
      resource: '${modelPascal}',
      resourceId: req.params.id,
      message: '${modelPascal} deleted',
    });
    return this.noContent(res);
  };
}

const ${modelLower}Controller = new ${modelPascal}Controller();
export { ${modelLower}Controller, ${modelPascal}Controller };
`,
  },
  {
    name: modelLower + '.service.ts',
    content: `import BaseService from '../../../base/service.base.js';
import { browseQueryParser } from '../../../lib/browse-query/parser.js';
import type { BrowseQuery } from '../../../lib/browse-query/schema.js';
import { prisma, PrismaClient } from '../../../lib/prisma/${prisma}/prisma.js';
import type { Create${modelPascal}, Update${modelPascal} } from './${modelLower}.schema.js';

class ${modelPascal}Service extends BaseService<PrismaClient> {
  constructor() {
    super(prisma);
  }

  browse = async (query?: BrowseQuery) => {
    const q = browseQueryParser(query);
    const data = await this.prisma.${modelSnake}.findMany({ ...q });
    const count = query?.paginate
      ? await this.prisma.${modelSnake}.count({ where: q.where })
      : undefined;

    return this.paginate(data, { count, take: q.take, skip: q.skip });
  };

  create = async (payload: Create${modelPascal}) => {
    const data = await this.prisma.${modelSnake}.create({ data: payload });
    return data;
  };

  read = async (id: string) => {
    const data = await this.prisma.${modelSnake}.findUniqueOrThrow({ where: { id } });
    return data;
  };

  update = async (id: string, payload: Update${modelPascal}) => {
    const data = await this.prisma.${modelSnake}.update({ where: { id }, data: payload });
    return data;
  };

  delete = async (id: string) => {
    const data = await this.prisma.${modelSnake}.delete({ where: { id } });
    return data;
  };
}

const ${modelLower}Service = new ${modelPascal}Service();
export { ${modelLower}Service, ${modelPascal}Service };
`,
  },
];

console.log('=== Core Generator ===');

files.forEach((file) => {
  fs.writeFileSync(path.join(basePath, file.name), file.content);
  console.log(`🚩 Created file: ${path.join(basePath, file.name)}`);
});

console.log(`✅ Generator completed for ${modelPascal}`);
