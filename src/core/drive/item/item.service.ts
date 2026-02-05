import BaseService from '../../../base/service.base.js';
import { browseQueryParser } from '../../../lib/browse-query/parser.js';
import type { BrowseQuery } from '../../../lib/browse-query/schema.js';
import { minio } from '../../../lib/minio/minio.js';
import { prisma, PrismaClient } from '../../../lib/prisma/db-drive/prisma.js';
import { BadRequest } from '../../../middlewares/error.middleware.js';
import { generateUUID } from '../../../utils/string.js';
import { AccessRole } from '../access/access.schema.js';
import { ItemType, type CreateItem, type UpdateItem } from './item.schema.js';

class ItemService extends BaseService<PrismaClient> {
  constructor() {
    super(prisma);
  }

  userAccess = async (id: string, userId: string, roles: AccessRole[]) => {
    const data = await this.prisma.access.findFirst({
      where: { itemId: id, userId: userId },
      select: { role: true },
    });
    return roles.some((r) => r == data?.role);
  };

  browse = async (query?: BrowseQuery) => {
    const q = browseQueryParser(query);
    const data = await this.prisma.item.findMany({
      ...q,
      select: {
        id: true,
        parentId: true,
        name: true,
        type: true,
        file: {
          select: {
            thumbStorageKey: true,
            mimeType: true,
          },
        },
      },
    });
    const count = query?.paginate
      ? await this.prisma.item.count({ where: q.where })
      : undefined;

    return this.paginate(data, { count, take: q.take, skip: q.skip });
  };

  create = async ({ file, ...payload }: CreateItem) => {
    if (payload.type == 'file' && !file)
      throw new BadRequest('File not provided');

    const id = generateUUID();
    const fileKey = `items/${id}`;

    if (file)
      await minio.putObject('DRIVE', `items/${id}`, file.buffer, file.size, {
        'Content-Type': file.mimetype,
      });

    const data = await this.prisma.item.create({
      data: {
        id,
        ...payload,
        file: file
          ? {
              create: {
                storageKey: fileKey,
                mimeType: file.mimetype,
                sizeBytes: file.size,
              },
            }
          : undefined,
        accesses: {
          create: { userId: payload.ownerId, role: AccessRole.OWNER },
        },
      },
    });
    return data;
  };

  read = async (id: string) => {
    const data = await this.prisma.item.findUniqueOrThrow({
      where: { id },
      include: {
        file: true,
        accesses: true,
      },
    });
    return data;
  };

  update = async (id: string, payload: UpdateItem) => {
    if (payload.parentId) {
      const parent = await prisma.item.findUniqueOrThrow({
        where: { id: payload.parentId },
        select: { type: true },
      });
      if (parent?.type != ItemType.FOLDER)
        throw new BadRequest('Location must be a folder');
    }

    const data = await this.prisma.item.update({
      where: { id },
      data: payload,
    });
    return data;
  };

  delete = async (id: string) => {
    const data = await this.prisma.item.delete({
      where: { id },
      include: { file: true },
    });
    if (data.file) await minio.removeObject('DRIVE', data.file.storageKey);

    return data;
  };
}

const itemService = new ItemService();
export { itemService, ItemService };
