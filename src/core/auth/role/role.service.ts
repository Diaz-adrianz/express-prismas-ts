import BaseService from '../../../base/service.base.js';
import { browseQueryParser } from '../../../lib/browse-query/parser.js';
import type { BrowseQuery } from '../../../lib/browse-query/schema.js';
import { prisma, PrismaClient } from '../../../lib/prisma/db-auth/prisma.js';
import { Keys } from '../../../lib/redis/keys.js';
import { redis } from '../../../lib/redis/redis.js';
import type { CreateRole, UpdateRole } from './role.schema.js';

class RoleService extends BaseService<PrismaClient> {
  constructor() {
    super(prisma);
  }

  invalidate = async (...ids: string[]) => {
    const roleIds = [...new Set(ids.filter(Boolean))];
    if (!roleIds.length) return;

    const roles = await this.prisma.role.findMany({
      where: { id: { in: roleIds } },
      select: { name: true },
    });
    if (!roles.length) return;

    const multi = redis.multi();
    for (const name of new Set(roles.map((role) => role.name)))
      multi.del(Keys.PERMISSION(name));

    await multi.exec();
  };

  browse = async (query?: BrowseQuery) => {
    const q = browseQueryParser(query);
    const data = await this.prisma.role.findMany({ ...q });
    const count = query?.paginate
      ? await this.prisma.role.count({ where: q.where })
      : undefined;

    return this.paginate(data, { count, take: q.take, skip: q.skip });
  };

  create = async (payload: CreateRole) => {
    const data = await this.prisma.role.create({ data: payload });
    return data;
  };

  read = async (id: string) => {
    const data = await this.prisma.role.findUniqueOrThrow({ where: { id } });
    return data;
  };

  update = async (id: string, payload: UpdateRole) => {
    const data = await this.prisma.role.update({
      where: { id },
      data: payload,
    });
    if (payload.isActive !== undefined) await this.invalidate(data.id);
    return data;
  };

  delete = async (id: string) => {
    const data = await this.prisma.role.delete({ where: { id } });
    await this.invalidate(data.id);
    return data;
  };
}

const roleService = new RoleService();
export { roleService, RoleService };
