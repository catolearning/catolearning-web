import { ApiError } from '../errors';
import { createSeed } from './seed';
import type { Row, TableName, Tables } from './types';

// In-memory stand-in for the backend database. Seeded once per browser tab
// and mutated for its lifetime — a full page reload resets everything back
// to the seed data. Only src/services should import this.

const tables: Tables = createSeed();

const LATENCY_MS = Number(process.env.NEXT_PUBLIC_MOCK_LATENCY_MS ?? 200);

// Drops the trailing 's' to singularize the id prefix ('courses' ->
// 'course'), except irregular plurals ('libraries' -> 'library').
const singularize = (table: string) => (table.endsWith('ies') ? `${table.slice(0, -3)}y` : table.slice(0, -1));
let idCounter = 0;
const genId = (table: TableName) => `${singularize(table)}_${Date.now().toString(36)}${(idCounter++).toString(36)}`;

type WithId = { _id: string };
type IdTable = { [K in TableName]: Row<K> extends WithId ? K : never }[TableName];

export const db = {
  all<T extends TableName>(table: T): Tables[T] {
    return tables[table];
  },

  find<T extends IdTable>(table: T, id: string): Row<T> | undefined {
    return (tables[table] as WithId[]).find((row) => row._id === id) as Row<T> | undefined;
  },

  get<T extends IdTable>(table: T, id: string): Row<T> {
    const row = db.find(table, id);
    if (!row) throw new ApiError(404, `${singularize(table)} not found`);
    return row;
  },

  insert<T extends IdTable>(table: T, data: Omit<Row<T>, '_id'>): Row<T> {
    const row = { _id: genId(table), ...data } as Row<T>;
    (tables[table] as Row<T>[]).push(row);
    return row;
  },

  update<T extends IdTable>(table: T, id: string, patch: Partial<Row<T>>): Row<T> {
    const row = db.get(table, id);
    Object.assign(row, patch);
    return row;
  },

  remove<T extends IdTable>(table: T, id: string): void {
    db.removeWhere(table, (row) => (row as WithId)._id === id);
  },

  removeWhere<T extends TableName>(table: T, predicate: (row: Row<T>) => boolean): void {
    const rows = tables[table] as Row<T>[];
    for (let i = rows.length - 1; i >= 0; i--) {
      if (predicate(rows[i])) rows.splice(i, 1);
    }
  },
};

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Wraps every mock "request": simulated network latency, then a deep copy of
// the result so callers can never mutate the database by accident — the
// same isolation a real JSON response gives.
export async function mockRequest<T>(handler: () => T): Promise<T> {
  await delay(LATENCY_MS);
  return structuredClone(handler());
}
