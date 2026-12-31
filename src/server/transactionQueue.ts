import 'server-only';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';

// The whole app shares one SQLite connection, and Prisma's adapter only makes transactions wait for
// each other: any other query runs straight away, inside whatever transaction is open. If that one is
// then undone, the other request's save is undone with it, though it was told it worked. Here every
// query waits its turn while a transaction is open (a few milliseconds), and runs at once otherwise.
//
// So code inside a transaction must use its `tx`, never `prisma`, which would wait for the transaction
// that is waiting for it, until Prisma's 5-second limit ends it. `npm run test:saves` checks both.

type Adapter = Awaited<ReturnType<PrismaBetterSqlite3['connect']>>;
type Transaction = Awaited<ReturnType<Adapter['startTransaction']>>;

export class QueuedSqlite extends PrismaBetterSqlite3 {
  async connect() {
    return takeTurns(await super.connect());
  }
}

function takeTurns(adapter: Adapter): Adapter {
  const waiting: (() => void)[] = [];
  let isOpen = false;
  const next = () => {
    while (!isOpen && waiting.length) waiting.shift()!();
  };
  // Runs in the order asked. better-sqlite3 is synchronous, so a query is over before the next one starts.
  const inTurn = <T>(work: () => Promise<T>) =>
    new Promise<T>((resolve, reject) => {
      waiting.push(() => void work().then(resolve, reject));
      next();
    });
  const close = () => {
    isOpen = false;
    next();
  };

  const queryRaw = adapter.queryRaw.bind(adapter);
  const executeRaw = adapter.executeRaw.bind(adapter);
  const executeScript = adapter.executeScript.bind(adapter);
  const startTransaction = adapter.startTransaction.bind(adapter);
  // The async wrappers turn an error thrown on the spot into a rejection.
  adapter.queryRaw = (query) => inTurn(async () => queryRaw(query));
  adapter.executeRaw = (query) => inTurn(async () => executeRaw(query));
  adapter.executeScript = (script) => inTurn(async () => executeScript(script));
  adapter.startTransaction = (isolationLevel) =>
    inTurn(async () => {
      isOpen = true;
      try {
        return closing(await startTransaction(isolationLevel), close);
      } catch (error) {
        close();
        throw error;
      }
    });
  return adapter;
}

/** Prisma ends every transaction, timed-out ones too, with commit() or rollback(), after sending the SQL itself. */
function closing(tx: Transaction, close: () => void): Transaction {
  const executeRaw = tx.executeRaw.bind(tx);
  const commit = tx.commit.bind(tx);
  const rollback = tx.rollback.bind(tx);
  tx.executeRaw = async (query) => {
    try {
      return await executeRaw(query);
    } catch (error) {
      // Prisma doesn't undo a failed COMMIT, which would leave the transaction open for everyone after it.
      if (query.sql === 'COMMIT') await executeRaw({ ...query, sql: 'ROLLBACK' }).catch(() => {});
      throw error;
    }
  };
  tx.commit = () => commit().finally(close);
  tx.rollback = () => rollback().finally(close);
  return tx;
}
