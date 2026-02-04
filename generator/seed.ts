import fs from 'fs';
import path from 'path';
import { program } from 'commander';

program.option('--prisma <prisma>', 'Prisma schema folder located in prisma/');
program.option('--model <model>', 'Prisma model name (pascal case)');

program.parse(process.argv);

const options = program.opts();

if (!options.prisma) {
  console.error('--prisma is required');
  process.exit(1);
}
if (!options.model) {
  console.error('--model is required');
  process.exit(1);
}

const prisma = options.prisma;
const modelPascal = options.model;
const modelLower = modelPascal.toLowerCase();
const modelSnake = modelPascal.charAt(0).toLowerCase() + modelPascal.slice(1);

const seedPath = path.join(`./prisma/${prisma}/seeds/data`);
const seedsIndexPath = path.join(`./prisma/${prisma}/seeds/index.ts`);
const seedsIndexTemplate = `import { prisma } from '../../../src/lib/prisma/${prisma}/prisma';

async function main() {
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
`;

if (!fs.existsSync(seedPath)) {
  fs.mkdirSync(seedPath, { recursive: true });
}

const files = [
  {
    name: `${modelLower}.seed.ts`,
    content: `import { Prisma, PrismaClient } from '../../../../src/lib/prisma/${prisma}/prisma';

const ${modelLower}List: Prisma.${modelPascal}CreateManyInput[] = [
  // ...
] as const;

async function seed${modelPascal}(prisma: PrismaClient) {
  try {
    const result = await prisma.${modelLower}.createMany({
      data: ${modelLower}List,
      skipDuplicates: true,
    });

    console.log(
      \`✅ ${modelPascal} seeder \${${modelLower}List.length} data \${result.count} inserted\`
    );
  } catch (error) {
    console.error('❌', error);
  }
}

export default seed${modelPascal};
    `,
  },
];

function write() {
  console.log('=== Seed Generator ===');

  files.forEach((file) => {
    fs.writeFileSync(path.join(seedPath, file.name), file.content);
    console.log(`🚩 Created file: ${path.join(seedPath, file.name)}`);
  });

  ensureSeedsIndexFile();

  try {
    const seedsIndexContent = fs.readFileSync(seedsIndexPath, 'utf-8');
    const newSeedsIndexContent = seedsIndexContent
      .replace(
        `import { prisma } from '../../../src/lib/prisma/${prisma}/prisma';`,
        `import { prisma } from '../../../src/lib/prisma/${prisma}/prisma';\nimport seed${modelPascal} from './data/${modelLower}.seed';`
      )
      .replace(
        'async function main() {',
        `async function main() {\n  await seed${modelPascal}(prisma);`
      );

    fs.writeFileSync(seedsIndexPath, newSeedsIndexContent);

    console.log(`🚩 Updated file: ${seedsIndexPath}`);
  } catch (error) {
    console.log('❌', error);
  }

  console.log(`✅ Generator completed for ${modelSnake}`);
}

function ensureSeedsIndexFile() {
  const seedsDir = path.dirname(seedsIndexPath);

  if (!fs.existsSync(seedsDir)) {
    fs.mkdirSync(seedsDir, { recursive: true });
  }

  if (!fs.existsSync(seedsIndexPath)) {
    fs.writeFileSync(seedsIndexPath, seedsIndexTemplate);
    console.log(`🚩 Created file: ${seedsIndexPath}`);
  }
}

write();
