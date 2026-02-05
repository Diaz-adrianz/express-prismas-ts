import path from 'path';
import BaseService from '../../../base/service.base.js';
import { browseQueryParser } from '../../../lib/browse-query/parser.js';
import type { BrowseQuery } from '../../../lib/browse-query/schema.js';
import { minio } from '../../../lib/minio/minio.js';
import { prisma, PrismaClient } from '../../../lib/prisma/db-drive/prisma.js';
import { BadRequest } from '../../../middlewares/error.middleware.js';
import { generateUUID } from '../../../utils/string.js';
import { AccessRole } from '../access/access.schema.js';
import { ItemType, type CreateItem, type UpdateItem } from './item.schema.js';
import { logger } from '../../../lib/logger/logger.js';
import { generateThumbnail } from '../../../utils/file.js';

class ItemService extends BaseService<PrismaClient> {
  constructor() {
    super(prisma);
  }

  getFileUrl = (storageKey: string, expires: number = 60 * 60) => {
    return minio.presignedGetObject('DRIVE', storageKey, expires);
  };

  getFile = (storageKey: string) => {
    return minio.getObject('DRIVE', storageKey);
  };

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

    if (payload.type == 'folder' && file)
      throw new BadRequest('File not allowed to be uploaded as folder');

    const id = generateUUID();

    let fileKey: string = '';
    let thumbKey: string | undefined = undefined;
    if (file) {
      fileKey = `items/${id}${path.extname(file.originalname).toLowerCase()}`;
      await minio.putObject('DRIVE', fileKey, file.buffer, file.size, {
        'Content-Type': file.mimetype,
        'Content-Disposition': 'inline',
      });

      try {
        const thumb = await generateThumbnail(file.buffer, file.mimetype);
        if (thumb) {
          thumbKey = `thumbnails/${id}.webp`;
          await minio.putObject('PUBLIC', thumbKey, thumb, undefined, {
            'Content-Type': 'image/webp',
            'Content-Disposition': 'inline',
          });
        }
      } catch (error) {
        logger.error(error);
      }
    }

    const data = await this.prisma.item.create({
      data: {
        id,
        ...payload,
        file: file
          ? {
              create: {
                storageKey: fileKey,
                thumbStorageKey: thumbKey,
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
    if (data.file?.thumbStorageKey)
      await minio.removeObject('PUBLIC', data.file.thumbStorageKey);

    return data;
  };
}

const itemService = new ItemService();
export { itemService, ItemService };
