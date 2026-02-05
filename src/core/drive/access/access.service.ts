import BaseService from '../../../base/service.base.js';
import { browseQueryParser } from '../../../lib/browse-query/parser.js';
import type { BrowseQuery } from '../../../lib/browse-query/schema.js';
import { prisma, PrismaClient } from '../../../lib/prisma/db-drive/prisma.js';
import type { CreateAccess, UpdateAccess } from './access.schema.js';

class AccessService extends BaseService<PrismaClient> {
  constructor() {
    super(prisma);
  }

  browse = async (query?: BrowseQuery) => {
    const q = browseQueryParser(query);
    const data = await this.prisma.access.findMany({
      ...q,
      select: {
        id: true,
        role: true,
        userId: true,
        item: { select: { id: true, name: true, type: true } },
      },
    });
    const count = query?.paginate
      ? await this.prisma.access.count({ where: q.where })
      : undefined;

    return this.paginate(data, { count, take: q.take, skip: q.skip });
  };

  create = async (payload: CreateAccess) => {
    const data = await this.prisma.access.create({ data: payload });
    return data;
  };

  read = async (id: string) => {
    const data = await this.prisma.access.findUniqueOrThrow({ where: { id } });
    return data;
  };

  update = async (id: string, payload: UpdateAccess) => {
    const data = await this.prisma.access.update({
      where: { id },
      data: payload,
    });
    return data;
  };

  delete = async (id: string) => {
    const data = await this.prisma.access.delete({ where: { id } });
    return data;
  };
}

const accessService = new AccessService();
export { accessService, AccessService };
