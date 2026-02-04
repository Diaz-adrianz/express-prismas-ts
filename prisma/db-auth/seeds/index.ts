import { prisma } from '../../../src/lib/prisma/db-auth/prisma';
import seedPermission from './data/permission.seed';
import seedUser from './data/user.seed';
import seedRole from './data/role.seed';

async function main() {
  await seedRole(prisma);
  await seedPermission(prisma);
  await seedUser(prisma);
  // Register each seeder here
}

main()
  .catch((error) => {
    console.error('❌', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
