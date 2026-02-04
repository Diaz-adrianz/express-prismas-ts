import BaseService from '../../../base/service.base.js';
import { browseQueryParser } from '../../../lib/browse-query/parser.js';
import type { BrowseQuery } from '../../../lib/browse-query/schema.js';
import { prisma, PrismaClient } from '../../../lib/prisma/db-log/prisma.js';
import { CreateActivity } from './activity.schema.js';

class ActivityService extends BaseService<PrismaClient> {
  constructor() {
    super(prisma);
  }

  browse = async (query?: BrowseQuery) => {
    const q = browseQueryParser(query);
    const data = await this.prisma.activity.findMany({
      ...q,
      select: {
        id: true,
        ts: true,
        level: true,
        service: true,
        actorType: true,
        actorName: true,
        actorId: true,
        message: true,
      },
    });
    const count = query?.paginate
      ? await this.prisma.activity.count({ where: q.where })
      : undefined;

    return this.paginate(data, { count, take: q.take, skip: q.skip });
  };

  create = async (payload: CreateActivity) => {
    const data = await this.prisma.activity.create({ data: payload });
    return data;
  };

  read = async (id: string) => {
    const data = await this.prisma.activity.findUniqueOrThrow({
      where: { id },
    });
    return data;
  };

  delete = async (id: string) => {
    const data = await this.prisma.activity.delete({ where: { id } });
    return data;
  };
}

const activityService = new ActivityService();
export { activityService, ActivityService };
