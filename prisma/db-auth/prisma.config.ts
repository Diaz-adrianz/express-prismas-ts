import 'dotenv/config';
import { defineConfig, env } from 'prisma/config';

export default defineConfig({
  schema: './schema.prisma',
  migrations: {
    path: './migrations',
    seed: 'tsx prisma/db-auth/seeds/index.ts',
  },
  datasource: {
    url: env('AUTH_DATABASE_URL'),
  },
});
