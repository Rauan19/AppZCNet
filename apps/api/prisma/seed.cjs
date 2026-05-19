const { PrismaClient } = require('@prisma/client');
const { randomBytes, scryptSync } = require('node:crypto');

const prisma = new PrismaClient();

function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function requireEnv(name) {
  const value = process.env[name]?.trim();
  if (!value) {
    console.error(`Defina ${name} no arquivo .env antes de rodar o seed.`);
    process.exit(1);
  }
  return value;
}

async function main() {
  const email = requireEnv('ADMIN_EMAIL').toLowerCase();
  const password = requireEnv('ADMIN_PASSWORD');

  await prisma.adminUser.upsert({
    where: { email },
    create: {
      email,
      passwordHash: hashPassword(password),
      name: 'Administrador ZCnet',
    },
    update: {
      passwordHash: hashPassword(password),
      name: 'Administrador ZCnet',
    },
  });

  console.log('Admin padrão criado/atualizado com sucesso.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => void prisma.$disconnect());
