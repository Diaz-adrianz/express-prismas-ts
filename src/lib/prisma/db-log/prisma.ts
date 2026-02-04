import { env } from '../../../config/env.js';
import { BasePrisma } from '../prisma.js';
import { PrismaClient, Prisma } from './output/client.js';

const prismaBase = new BasePrisma(
  { name: 'log', connectionString: env.LOG_DATABASE_URL },
  PrismaClient
);

const prisma = prismaBase.prisma;
export { prisma, PrismaClient, Prisma };
