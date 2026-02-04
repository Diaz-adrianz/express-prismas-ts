import BaseService from '../../../base/service.base.js';
import { browseQueryParser } from '../../../lib/browse-query/parser.js';
import type { BrowseQuery } from '../../../lib/browse-query/schema.js';
import { prisma, PrismaClient } from '../../../lib/prisma/db-auth/prisma.js';
import type { CreateRole, UpdateRole } from './role.schema.js';

class RoleService extends BaseService<PrismaClient> {
  constructor() {
    super(prisma);
  }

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
    return data;
  };

  delete = async (id: string) => {
    const data = await this.prisma.role.delete({ where: { id } });
    return data;
  };
}

const roleService = new RoleService();
export { roleService, RoleService };
