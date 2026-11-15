// Markdown (GFM) tables inside question text, for the visual table editor: find them, read their
// cells, and write them back in the same `| a | b |` form the exam renders (components/RichText).

export type TableRows = string[][];

/** A table found in the text: its line range (end exclusive) and cells, header row first. */
export interface FoundTable {
  start: number;
  end: number;
  rows: TableRows;
}

const SEPARATOR = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;
const isRow = (line: string) => /^\s*\|.*\|\s*$/.test(line);

/** The cells of one `| a | b |` line; `\|` is a bar inside a cell. */
function cellsOf(line: string) {
  const inner = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return inner.split(/(?<!\\)\|/).map((cell) => cell.trim().replace(/\\\|/g, '|'));
}

/** Every table in the text, in order. */
export function findTables(text: string): FoundTable[] {
  const lines = text.split('\n');
  const tables: FoundTable[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (!isRow(lines[i]) || !SEPARATOR.test(lines[i + 1] ?? '') || !lines[i + 1].includes('-')) continue;
    let end = i + 2;
    while (end < lines.length && isRow(lines[end])) end++;
    const rows = [lines[i], ...lines.slice(i + 2, end)].map(cellsOf);
    const columns = Math.max(...rows.map((r) => r.length));
    tables.push({ start: i, end, rows: rows.map((r) => [...r, ...Array(columns - r.length).fill('')]) });
    i = end - 1;
  }
  return tables;
}

const cellText = (cell: string) => cell.replace(/\s*\n\s*/g, ' ').replace(/\|/g, '\\|').trim();

/** The table as Markdown lines: header, separator, then the rows (each padded to the header's width). */
export function tableToMarkdown(rows: TableRows) {
  const columns = Math.max(1, ...rows.map((r) => r.length));
  const line = (r: string[]) => `| ${Array.from({ length: columns }, (_, i) => cellText(r[i] ?? '') || ' ').join(' | ')} |`;
  return [line(rows[0] ?? []), `|${' --- |'.repeat(columns)}`, ...rows.slice(1).map(line)].join('\n');
}

/**
 * The text with a table put in place of `at` (or added at the end when it's null), or removed when
 * `rows` is null. A blank line is kept before and after it, since a table glued to a paragraph
 * isn't read as a table.
 */
export function replaceTable(text: string, at: Pick<FoundTable, 'start' | 'end'> | null, rows: TableRows | null) {
  const lines = text.split('\n');
  const start = at ? at.start : lines.length;
  const end = at ? at.end : lines.length;
  const before = lines.slice(0, start);
  const after = lines.slice(end);
  if (!rows) return [...before, ...after].join('\n').replace(/\n{3,}/g, '\n\n').trim();
  while (before.length && !before.at(-1)!.trim()) before.pop();
  while (after.length && !after[0].trim()) after.shift();
  return [...(before.length ? [...before, ''] : []), tableToMarkdown(rows), ...(after.length ? ['', ...after] : [])].join('\n');
}

/** A new table to start from: a header and two empty rows. */
export const blankTable = (columns = 2): TableRows => [
  Array.from({ length: columns }, (_, i) => (columns === 2 ? ['List I', 'List II'][i] : `Column ${i + 1}`)),
  Array(columns).fill(''),
  Array(columns).fill(''),
];
