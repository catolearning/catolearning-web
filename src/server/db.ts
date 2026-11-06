import 'server-only';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { PrismaClient, type Prisma } from '@/generated/prisma/client';

// One client per server process. Dev hot-reloads re-run this module, so the
// client is parked on globalThis instead of opening the file again each time.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  // Wait up to 10s for a lock held by another process (migrate deploy, a backup, prisma studio) instead of failing with SQLITE_BUSY.
  const client = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: process.env.DATABASE_URL!, timeout: 10_000 }) });
  // WAL lets backups and readers run alongside writes; it's stored in the file, so this is a no-op after the first start.
  // synchronous=NORMAL is the recommended (still crash-safe) setting for WAL.
  client.$queryRawUnsafe('PRAGMA journal_mode = WAL').then(() => client.$queryRawUnsafe('PRAGMA synchronous = NORMAL')).catch((error) => console.error('SQLite pragmas failed', error));
  return client;
}

export const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;

/** Id lists (Library.videoIds, Progress.lessonCompleted) are JSON columns, since SQLite has no arrays. */
export const idList = (value: Prisma.JsonValue): string[] => (Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []);
