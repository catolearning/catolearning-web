import 'server-only';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { PrismaClient, type Prisma } from '@/generated/prisma/client';

// One client per server process. Dev hot-reloads re-run this module, so the
// client is parked on globalThis instead of opening the file again each time.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  // Wait up to 10s for a lock held by another process (migrate deploy, a backup, prisma studio) instead of failing with SQLITE_BUSY.
  const client = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: process.env.DATABASE_URL!, timeout: 10_000 }) });
  // Production: WAL lets backups and readers run alongside writes (synchronous=NORMAL is its recommended, still crash-safe pairing).
  // Locally it stays in the default rollback-journal mode, because in WAL `prisma migrate` can't lock the file while `npm run dev` has it open.
  // The mode is stored in the file, so each start sets it explicitly. The rest last only for this connection:
  // a 32 MB page cache (the default 2 MB is smaller than the database, so reads went to disk), memory-mapped
  // reads, sorts in memory, and `optimize` (keeps the query planner's statistics current; run again hourly).
  const pragmas = [
    ...(process.env.NODE_ENV === 'production' ? ['PRAGMA journal_mode = WAL', 'PRAGMA synchronous = NORMAL'] : ['PRAGMA journal_mode = DELETE']),
    'PRAGMA cache_size = -32000',
    'PRAGMA mmap_size = 134217728',
    'PRAGMA temp_store = MEMORY',
    'PRAGMA optimize = 0x10002',
  ];
  pragmas
    .reduce((done: Promise<unknown>, pragma) => done.then(() => client.$queryRawUnsafe(pragma)), Promise.resolve())
    .then(() => reportSettings(client))
    .catch((error) => console.error('SQLite pragmas failed', error));
  setInterval(() => client.$queryRawUnsafe('PRAGMA optimize').catch(() => {}), 60 * 60 * 1000).unref();
  return client;
}

// One line in the server log at startup, to confirm the settings took effect on the app's own connection.
async function reportSettings(client: PrismaClient) {
  const read = async (name: string) => Object.values(((await client.$queryRawUnsafe(`PRAGMA ${name}`)) as Record<string, unknown>[])[0] ?? {})[0];
  const names = ['journal_mode', 'synchronous', 'cache_size', 'mmap_size', 'temp_store'];
  const values = await Promise.all(names.map(read));
  console.log(`SQLite: ${names.map((n, i) => `${n}=${values[i]}`).join(' ')}`);
}

export const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;

/** Id lists (Library.videoIds, Progress.lessonCompleted) are JSON columns, since SQLite has no arrays. */
export const idList = (value: Prisma.JsonValue): string[] => (Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []);
