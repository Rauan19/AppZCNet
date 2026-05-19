import { existsSync } from 'node:fs';
import { join } from 'node:path';

/** Raiz da pasta `apps/api` (funciona com `npm run api` na raiz do monorepo ou em apps/api). */
export function resolveApiRoot(): string {
  const candidates = [
    join(__dirname, '..', '..', '..'),
    join(__dirname, '..', '..'),
    join(process.cwd(), 'apps', 'api'),
    process.cwd(),
  ];
  for (const dir of candidates) {
    if (existsSync(join(dir, 'prisma', 'schema.prisma'))) {
      return dir;
    }
  }
  return join(process.cwd(), 'apps', 'api');
}
