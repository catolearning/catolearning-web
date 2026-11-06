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
  // The mode is stored in the file, so each start sets it explicitly.
  const pragmas = process.env.NODE_ENV === 'production' ? ['PRAGMA journal_mode = WAL', 'PRAGMA synchronous = NORMAL'] : ['PRAGMA journal_mode = DELETE'];
  pragmas
    .reduce((done: Promise<unknown>, pragma) => done.then(() => client.$queryRawUnsafe(pragma)), Promise.resolve())
    .catch((error) => console.error('SQLite pragmas failed', error));
  return client;
}

export const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;

/** Id lists (Library.videoIds, Progress.lessonCompleted) are JSON columns, since SQLite has no arrays. */
export const idList = (value: Prisma.JsonValue): string[] => (Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []);
