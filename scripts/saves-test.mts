// Checks that one request's saves never depend on another's transaction (src/server/transactionQueue.ts):
//
//   npm run test:saves
//
// Works on a throwaway copy of prisma/dev.db, in a few seconds. It first shows that Prisma's own adapter
// loses a save, so a pass proves something, then that ours doesn't, whether the other transaction fails,
// commits or times out. Last, it looks for code that uses `prisma` inside a transaction, which would hang.

import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import Database from 'better-sqlite3';
import { PrismaClient } from '../src/generated/prisma/client';
import { QueuedSqlite } from '../src/server/transactionQueue';
import { sharedClientInTransactions } from './transaction-check.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = mkdtempSync(path.join(tmpdir(), 'catolearning-saves-'));
const file = path.join(dir, 'saves.db');
const failures: string[] = [];
const expect = (ok: boolean, what: string) => void (ok || failures.push(what));
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

try {
  const source = new Database(path.join(ROOT, 'prisma', 'dev.db'), { readonly: true });
  await source.backup(file);
  source.close();

  const open = (Adapter: typeof PrismaBetterSqlite3) => new PrismaClient({ adapter: new Adapter({ url: `file:${file}`, timeout: 10_000 }) });
  const theirs = open(PrismaBetterSqlite3);
  const prisma = open(QueuedSqlite);
  const add = (id: string) => ({ data: { id, name: 'start', email: `${id}@saves-test.invalid` } });
  for (const id of ['a', 'b', 'c']) await prisma.user.create(add(`save_${id}`));
  const name = async (id: string) => (await prisma.user.findUnique({ where: { id } }))?.name;

  /** Another request saves "b" while a transaction that has changed "a" is open and about to fail. */
  const during = async (client: PrismaClient) => {
    const failing = client
      .$transaction(async (tx) => {
        await tx.user.update({ where: { id: 'save_a' }, data: { name: 'undone' } });
        await wait(100);
        throw new Error('fails on purpose');
      })
      .catch(() => 'failed');
    await wait(30);
    const read = client.user.findUnique({ where: { id: 'save_a' } });
    await client.user.update({ where: { id: 'save_b' }, data: { name: 'saved' } });
    expect((await failing) === 'failed', 'the failing transaction didn’t fail');
    return { saved: await name('save_b'), undone: await name('save_a'), seen: (await read)?.name };
  };
  expect((await during(theirs)).saved === 'start', 'Prisma’s own adapter no longer loses a save: transactionQueue.ts may not be needed any more');
  await theirs.$disconnect();
  await prisma.user.update({ where: { id: 'save_b' }, data: { name: 'start' } });
  const ours = await during(prisma);
  expect(ours.saved === 'saved', 'a save was LOST when another request’s transaction failed');
  expect(ours.undone === 'start', 'a failed transaction wasn’t undone');
  expect(ours.seen === 'start', 'a request read another’s unfinished transaction');

  // A transaction given as a list, failing on its second write (a taken id).
  const [, other] = await Promise.all([
    prisma.$transaction([prisma.user.update({ where: { id: 'save_a' }, data: { name: 'undone' } }), prisma.user.create(add('save_a'))]).catch(() => null),
    prisma.user.update({ where: { id: 'save_c' }, data: { name: 'saved' } }),
  ]);
  expect(other.name === 'saved' && (await name('save_c')) === 'saved' && (await name('save_a')) === 'start', 'a failed list of writes undid another save, or wasn’t undone');

  // One that never finishes is ended by its time limit, and everyone waiting goes on.
  const stuck = prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: 'save_a' }, data: { name: 'undone' } });
    await wait(600);
    await tx.user.count();
  }, { timeout: 200 }).catch(() => 'timed out');
  await wait(20);
  const startedAt = performance.now();
  await prisma.user.update({ where: { id: 'save_c' }, data: { name: 'after' } });
  expect(performance.now() - startedAt < 1000, 'a stuck transaction held everyone up past its time limit');
  expect((await stuck) === 'timed out' && (await name('save_a')) === 'start' && (await name('save_c')) === 'after', 'a timed-out transaction wasn’t undone on its own');

  // A crowd: transactions, half of them failing, among plain saves.
  await Promise.all(
    Array.from({ length: 400 }, (_, i) =>
      i % 4 === 0
        ? prisma
            .$transaction(async (tx) => {
              await tx.user.create(add(`crowd_tx_${i}`));
              await tx.user.count();
              if (i % 8 === 0) throw new Error('fails on purpose');
            }, { maxWait: 20_000 })
            .catch((error) => expect(i % 8 === 0, `a transaction in the crowd failed: ${error.message}`))
        : prisma.user.create(add(`crowd_${i}`))
    )
  );
  const [plain, inTransactions] = await Promise.all(['crowd_', 'crowd_tx_'].map((start) => prisma.user.count({ where: { id: { startsWith: start } } })));
  expect(plain - inTransactions === 300, `${300 - (plain - inTransactions)} of 300 saves were LOST among failing transactions`);
  expect(inTransactions === 50, `${inTransactions} transactions were kept, expected the 50 that didn’t fail`);
  await prisma.$disconnect();

  const { transactions, problems } = sharedClientInTransactions(ROOT);
  expect(transactions > 20, `only ${transactions} transactions found in the code: the check is broken`);
  for (const { transaction, place } of problems) expect(false, `${place} uses \`prisma\` inside the transaction at ${transaction}: pass it the \`tx\``);
} catch (error) {
  failures.push(`The test itself failed: ${error instanceof Error ? error.stack : error}`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}

if (failures.length) {
  console.log(`✗ ${failures.length} problems:\n${failures.map((f) => `  - ${f}`).join('\n')}`);
  process.exit(1);
}
console.log('✓ Saves are kept whatever other transactions do, and every transaction uses its own client.');
