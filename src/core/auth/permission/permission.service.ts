import BaseService from '../../../base/service.base.js';
import { browseQueryParser } from '../../../lib/browse-query/parser.js';
import type { BrowseQuery } from '../../../lib/browse-query/schema.js';
import { prisma, PrismaClient } from '../../../lib/prisma/db-auth/prisma.js';
import { RoleService, roleService } from '../role/role.service.js';
import type {
  UpdatePermission,
  UpsertPermissions,
} from './permission.schema.js';

class PermissionService extends BaseService<PrismaClient> {
  private roleService: RoleService;

  constructor() {
    super(prisma);
    this.roleService = roleService;
  }

  upsertMany = async (payload: UpsertPermissions) => {
    const permissionIds: string[] = [];
    for (const perm of payload.permissions) {
      const permission = await this.prisma.permission.upsert({
        where: {
          service_resource_action: {
            action: perm.action,
            resource: perm.resource,
            service: perm.service,
          },
        },
        update: perm,
        create: perm,
      });
      permissionIds.push(permission.id);
    }

    const roles = await this.prisma.role.findMany({
      where: { permissions: { some: { id: { in: permissionIds } } } },
    });

    await this.roleService.invalidate(...roles.map((r) => r.id));
  };

  browse = async (query?: BrowseQuery) => {
    const q = browseQueryParser(query);
    const data = await this.prisma.permission.findMany({ ...q });
    const count = query?.paginate
      ? await this.prisma.permission.count({ where: q.where })
      : undefined;

    return this.paginate(data, { count, take: q.take, skip: q.skip });
  };

  read = async (id: string) => {
    const data = await this.prisma.permission.findUniqueOrThrow({
      where: { id },
    });
    return data;
  };

  update = async (id: string, payload: UpdatePermission) => {
    const data = await this.prisma.permission.update({
      where: { id },
      data: payload,
      include: { roles: { select: { id: true } } },
    });

    const { roles, ...restData } = data;
    if (payload.isActive !== undefined)
      await this.roleService.invalidate(...roles.map((r) => r.id));

    return restData;
  };
}

const permissionService = new PermissionService();
export { permissionService, PermissionService };
