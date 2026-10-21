import 'server-only';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { PrismaClient, type Prisma } from '@/generated/prisma/client';

// One client per server process. Dev hot-reloads re-run this module, so the
// client is parked on globalThis instead of opening the file again each time.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: process.env.DATABASE_URL! }) });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;

/** Id lists (Library.videoIds, Progress.lessonCompleted) are JSON columns, since SQLite has no arrays. */
export const idList = (value: Prisma.JsonValue): string[] => (Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []);
