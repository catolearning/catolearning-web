// Copies pdf.js's worker into public/pdfjs/ under a name with its version (run before dev and build).
// The PDF viewer loads it from there rather than through the bundler: the bundler's worker file keeps
// one name across builds and is cached for a year, so a browser that saved a bad copy (as happened with
// a blocked script policy) would keep it. A versioned public file gets a new address with each pdf.js
// update and is revalidated by browsers.
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const pkgPath = require.resolve('pdfjs-dist/package.json');
const { version } = JSON.parse(readFileSync(pkgPath, 'utf8'));
const out = join(process.cwd(), 'public', 'pdfjs');
mkdirSync(out, { recursive: true });
// Old versions go, so public/ only ever holds the one in use.
for (const name of readdirSync(out)) if (name.startsWith('pdf.worker-')) rmSync(join(out, name));
copyFileSync(join(dirname(pkgPath), 'build', 'pdf.worker.min.mjs'), join(out, `pdf.worker-${version}.min.mjs`));
