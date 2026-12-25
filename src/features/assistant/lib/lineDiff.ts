export interface DiffLine {
  kind: 'same' | 'added' | 'removed';
  text: string;
}

// Past this many line pairs the middle is shown as removed then added, so a huge edit can't freeze the page.
const MAX_PAIRS = 1_000_000;

/** What changed between two texts, line by line. */
export function lineDiff(from: string, to: string): DiffLine[] {
  const a = from.split('\n');
  const b = to.split('\n');
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let end = 0;
  while (end < a.length - start && end < b.length - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++;

  const same = (text: string): DiffLine => ({ kind: 'same', text });
  const removed = (text: string): DiffLine => ({ kind: 'removed', text });
  const added = (text: string): DiffLine => ({ kind: 'added', text });
  const x = a.slice(start, a.length - end);
  const y = b.slice(start, b.length - end);
  const middle: DiffLine[] = [];
  if (x.length * y.length > MAX_PAIRS) middle.push(...x.map(removed), ...y.map(added));
  else {
    // Longest common subsequence, walked forward.
    const best = Array.from({ length: x.length + 1 }, () => new Uint32Array(y.length + 1));
    for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--) best[i][j] = x[i] === y[j] ? best[i + 1][j + 1] + 1 : Math.max(best[i + 1][j], best[i][j + 1]);
    let i = 0;
    let j = 0;
    while (i < x.length || j < y.length) {
      if (i < x.length && j < y.length && x[i] === y[j]) {
        middle.push(same(x[i]));
        i++;
        j++;
      } else if (i < x.length && (j >= y.length || best[i + 1][j] >= best[i][j + 1])) middle.push(removed(x[i++]));
      else middle.push(added(y[j++]));
    }
  }
  return [...a.slice(0, start).map(same), ...middle, ...a.slice(a.length - end).map(same)];
}
