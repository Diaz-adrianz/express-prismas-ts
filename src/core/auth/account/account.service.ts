import BaseService from '../../../base/service.base.js';
import { browseQueryParser } from '../../../lib/browse-query/parser.js';
import type { BrowseQuery } from '../../../lib/browse-query/schema.js';
import { prisma, PrismaClient } from '../../../lib/prisma/db-auth/prisma.js';

class AccountService extends BaseService<PrismaClient> {
  constructor() {
    super(prisma);
  }

  browse = async (query?: BrowseQuery) => {
    const q = browseQueryParser(query);
    const data = await this.prisma.account.findMany({ ...q });
    const count = query?.paginate
      ? await this.prisma.account.count({ where: q.where })
      : undefined;

    return this.paginate(data, { count, take: q.take, skip: q.skip });
  };

  read = async (id: string) => {
    const data = await this.prisma.account.findUniqueOrThrow({ where: { id } });
    return data;
  };

  delete = async (id: string) => {
    const data = await this.prisma.account.delete({ where: { id } });
    return data;
  };
}

const accountService = new AccountService();
export { accountService, AccountService };
