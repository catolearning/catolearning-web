#!/usr/bin/env node
// Security test for staff roles: `npm run test:security`.
//
// Runs entirely on a throwaway copy of the local database, with its own Next dev server (separate
// port and build folder) and every outside service switched off, so it can't change real data or
// send anything. It finds every API route by itself, so new routes are covered without editing it.
//
//   1. Every admin-only call (one a student is refused) is refused to staff whose role has no pages.
//   2. For each admin page, a view-only role can't change anything: every admin write answers 403.
//   3. Staff & roles is closed to every staff role, even one with every page in full, and nobody
//      can change their own access.
//   4. Admin powers on student pages follow the role: staff without test pages see no answers or
//      drafts, staff without course pages can't play paid lessons, and staff with them can.
//
// Exit code 0 when everything holds, 1 with a list of failures otherwise.

import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const PORT = 3199;
const BASE = `http://127.0.0.1:${PORT}`;
const SOURCE_DB = path.join(ROOT, 'prisma', 'dev.db');
const COOKIE = 'authjs.session-token';

// ---- Setup: a copy of the database, with test users, roles and sessions ----------------------

if (!existsSync(SOURCE_DB)) {
  console.error('No local database at prisma/dev.db. Run the app once (or `npm run db:migrate`) first.');
  process.exit(1);
}
const workDir = mkdtempSync(path.join(tmpdir(), 'catolearning-security-'));
const dbFile = path.join(workDir, 'security.db');
copyFileSync(SOURCE_DB, dbFile);
for (const ext of ['-wal', '-shm']) if (existsSync(SOURCE_DB + ext)) copyFileSync(SOURCE_DB + ext, dbFile + ext);
const db = new Database(dbFile);

const PAGES = [...readFileSync(path.join(ROOT, 'src/shared/permissions.ts'), 'utf8').matchAll(/\{ key: '([a-z-]+)', label: '([^']+)'/g)].map((m) => ({ key: m[1], label: m[2] }));
if (PAGES.length < 10) throw new Error('Could not read ADMIN_PAGES from src/shared/permissions.ts');

const now = new Date().toISOString();
const expires = new Date(Date.now() + 86_400_000).toISOString();
const ids = [];
function person(id, role, staffRoleId = null) {
  db.prepare('INSERT INTO User (id, email, name, role, staffRoleId, createdAt) VALUES (?, ?, ?, ?, ?, ?)').run(id, `${id}@security-test.invalid`, id, role, staffRoleId, now);
  db.prepare('INSERT INTO Session (sessionToken, userId, expires) VALUES (?, ?, ?)').run(`${id}-token`, id, expires);
  ids.push(id);
  return `${COOKIE}=${id}-token`;
}
function role(id, permissions) {
  db.prepare('INSERT INTO StaffRole (id, name, permissions, createdAt) VALUES (?, ?, ?, ?)').run(id, id, JSON.stringify(permissions), now);
  return id;
}

const who = {
  student: person('sec_student', 'student'),
  admin: person('sec_admin', 'admin'),
  none: person('sec_none', 'admin', role('sec_role_none', {})),
  allFull: person('sec_all_full', 'admin', role('sec_role_all_full', Object.fromEntries(PAGES.map((p) => [p.key, 'manage'])))),
  finance: person('sec_finance', 'admin', role('sec_role_finance', { expenses: 'view' })),
  tests: person('sec_tests', 'admin', role('sec_role_tests', { 'mock-tests': 'view' })),
  courses: person('sec_courses', 'admin', role('sec_role_courses', { courses: 'view' })),
};
const viewOnly = Object.fromEntries(PAGES.map((p) => [p.key, person(`sec_view_${p.key}`, 'admin', role(`sec_role_view_${p.key}`, { [p.key]: 'view' }))]));

// Real content for the checks in part 4 (left null when the local database has none).
const testWithQuestions = db.prepare('SELECT t.id FROM MockTest t WHERE t.isPublished = 1 AND EXISTS (SELECT 1 FROM MockQuestion q WHERE q.testId = t.id) LIMIT 1').get()?.id ?? null;
const draftTest = db.prepare('SELECT id FROM MockTest WHERE isPublished = 0 LIMIT 1').get()?.id ?? null;
const paidCourse = db.prepare("SELECT id FROM Course WHERE isPublished = 1 AND courseContent LIKE '%videoId%' LIMIT 1").get()?.id ?? null;
db.close();

// ---- Every API route and method -----------------------------------------------------------------

const API_DIR = path.join(ROOT, 'src', 'app', 'api');
const SKIP = [/^\/api\/auth\//, /^\/api\/webhooks\//];
function routes(dir = API_DIR) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) out.push(...routes(full));
    else if (name === 'route.ts') {
      const url = '/api' + path.relative(API_DIR, path.dirname(full)).split(path.sep).map((seg) => (seg.startsWith('[') ? 'sec-test-id' : seg)).join('/').replace(/^\/?/, '/');
      const methods = [...readFileSync(full, 'utf8').matchAll(/export (?:const|async function) (GET|POST|PUT|PATCH|DELETE)\b/g)].map((m) => m[1]);
      if (!SKIP.some((re) => re.test(url))) for (const method of new Set(methods)) out.push({ method, url: url.replace(/\/$/, '') || '/api' });
    }
  }
  return out;
}
const ALL = routes();

// ---- The test server ------------------------------------------------------------------------------

// Outside services off (empty values win over .env), so nothing is sent, charged or imported.
const OFF = [
  'RESEND_API_KEY', 'EMAIL_FROM', 'WHATSAPP_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID', 'RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET', 'RAZORPAY_WEBHOOK_SECRET',
  'DIGITALOCEAN_TOKEN', 'BUNNY_ACCOUNT_API_KEY', 'BUNNY_API_KEY', 'BUNNY_LIBRARY_ID', 'BUNNY_STORAGE_PASSWORD', 'BUNNY_TOKEN_KEY', 'NEXT_PUBLIC_GA_ID',
];
const server = spawn('npx', ['next', 'dev', '-p', String(PORT)], {
  cwd: ROOT,
  env: { ...process.env, ...Object.fromEntries(OFF.map((k) => [k, ''])), DATABASE_URL: `file:${dbFile}`, NEXT_DIST_DIR: '.next-security', ADMIN_EMAILS: '' },
  stdio: ['ignore', 'pipe', 'pipe'],
  detached: true,
});
let serverLog = '';
server.stdout.on('data', (d) => (serverLog += d));
server.stderr.on('data', (d) => (serverLog += d));

function cleanup() {
  try {
    process.kill(-server.pid, 'SIGTERM');
  } catch {
    // Already gone.
  }
  rmSync(workDir, { recursive: true, force: true });
}
process.on('SIGINT', () => (cleanup(), process.exit(130)));

async function call(cookie, method, url) {
  const res = await fetch(BASE + url, {
    method,
    headers: { ...(cookie && { Cookie: cookie }), Origin: BASE, 'Content-Type': 'application/json', 'x-lesson-document': '1' },
    ...(method !== 'GET' && { body: '{}' }),
    redirect: 'manual',
  });
  let body = null;
  try {
    body = await res.json();
  } catch {
    // Not JSON.
  }
  return { status: res.status, body };
}

const failures = [];
let passed = 0;
const expect = (ok, what) => (ok ? passed++ : failures.push(what));

async function main() {
  process.stdout.write(`Starting a private test server on port ${PORT} (first requests compile, about a minute)…`);
  for (let i = 0; i < 180; i++) {
    try {
      if ((await fetch(`${BASE}/api/health`)).ok) break;
    } catch {
      // Not up yet.
    }
    await new Promise((r) => setTimeout(r, 1000));
    if (i === 179) throw new Error(`The test server didn't start:\n${serverLog.slice(-2000)}`);
  }
  console.log(' ready.');

  // Which calls are admin-only: the ones the role check refuses a student.
  process.stdout.write(`Finding admin-only calls among ${ALL.length} routes…`);
  const adminOnly = [];
  for (const r of ALL) {
    // The role check's own refusal ("Forbidden"), not a 403 for another reason (e.g. not enrolled).
    const { status, body } = await call(who.student, r.method, r.url);
    if (status === 403 && body?.message === 'Forbidden') adminOnly.push(r);
  }
  console.log(` ${adminOnly.length} found.`);
  expect(adminOnly.length > 20, `only ${adminOnly.length} admin-only calls were found; the test can't see the admin API`);
  const writes = adminOnly.filter((r) => r.method !== 'GET');

  // 1. A role with no pages is refused every admin-only call.
  process.stdout.write('1. Role with no pages…');
  for (const r of adminOnly) {
    const { status } = await call(who.none, r.method, r.url);
    expect(status === 403, `[no pages] ${r.method} ${r.url} answered ${status}, expected 403`);
  }
  console.log(' done.');

  // 2. A view-only role, page by page, can't change anything.
  process.stdout.write(`2. View-only roles (${PAGES.length} pages × ${writes.length} admin writes)…`);
  for (const page of PAGES) {
    for (const r of writes) {
      const { status } = await call(viewOnly[page.key], r.method, r.url);
      expect(status === 403, `[${page.label}: view] ${r.method} ${r.url} answered ${status}, expected 403`);
    }
  }
  console.log(' done.');

  // 3. Staff & roles: closed to every staff role; nobody changes their own access.
  process.stdout.write('3. Staff & roles…');
  const staffApis = ALL.filter((r) => /^\/api\/(admins|staff-roles)(\/|$)/.test(r.url));
  expect(staffApis.length >= 4, 'the Staff & roles API routes were not found');
  for (const [name, cookie] of [['all pages full', who.allFull], ['no pages', who.none], ['Expenses: view', who.finance]]) {
    for (const r of staffApis) {
      const { status } = await call(cookie, r.method, r.url);
      expect(status === 403, `[${name}] ${r.method} ${r.url} answered ${status}, expected 403`);
    }
  }
  const self = await fetch(`${BASE}/api/admins/sec_all_full`, { method: 'PATCH', headers: { Cookie: who.allFull, Origin: BASE, 'Content-Type': 'application/json' }, body: JSON.stringify({ staffRoleId: null }) });
  expect(self.status === 403, `[all pages full] making themselves a full admin answered ${self.status}, expected 403`);
  const ownChange = await fetch(`${BASE}/api/admins/sec_admin`, { method: 'PATCH', headers: { Cookie: who.admin, Origin: BASE, 'Content-Type': 'application/json' }, body: JSON.stringify({ staffRoleId: 'sec_role_none' }) });
  expect(ownChange.status === 409, `[full admin] changing their own access answered ${ownChange.status}, expected 409`);
  console.log(' done.');

  // 4. Admin powers on student pages follow the role.
  process.stdout.write('4. Answers, drafts and paid lessons…');
  if (testWithQuestions) {
    const answers = async (cookie) => Boolean((await call(cookie, 'GET', `/api/mock-tests/${testWithQuestions}?full=1`)).body?.questions);
    expect(await answers(who.admin), '[full admin] could not see a test’s questions with answers (the check below proves nothing)');
    expect(await answers(who.tests), '[Mock Tests: view] could not see questions with answers');
    expect(!(await answers(who.finance)), '[Expenses: view] could see a test’s questions WITH ANSWERS');
    expect(!(await answers(who.courses)), '[Courses: view] could see a test’s questions WITH ANSWERS');
  } else console.log(' (no test with questions locally: answers not checked)');
  if (draftTest) {
    expect((await call(who.tests, 'GET', `/api/mock-tests/${draftTest}`)).status === 200, '[Mock Tests: view] could not open a draft test');
    expect((await call(who.finance, 'GET', `/api/mock-tests/${draftTest}`)).status === 404, '[Expenses: view] could open a DRAFT test');
  }
  if (paidCourse) {
    const playable = async (cookie) => {
      const { body } = await call(cookie, 'GET', `/api/courses/${paidCourse}`);
      return (body?.courseContent ?? []).flatMap((m) => m.moduleContent.flatMap((s) => s.submoduleContent)).filter((l) => !l.isPreviewFree && l.lessonUrl).length;
    };
    expect((await playable(who.courses)) > 0 || (await playable(who.admin)) === 0, '[Courses: view] could not play paid lessons');
    expect((await playable(who.finance)) === 0, '[Expenses: view] could play PAID LESSONS without buying');
    expect((await playable(who.tests)) === 0, '[Mock Tests: view] could play PAID LESSONS without buying');
  }
  console.log(' done.');

  // The roles do let staff in where they should (or every check above would pass trivially).
  expect((await call(who.finance, 'GET', '/api/expenses')).status === 200, '[Expenses: view] could not read expenses');
  expect((await call(who.allFull, 'GET', '/api/payments')).status === 200, '[all pages full] could not read payments');
}

main()
  .catch((error) => failures.push(`The test itself failed: ${error.message}`))
  .finally(() => {
    cleanup();
    console.log('');
    if (failures.length) {
      console.log(`✗ ${failures.length} problem${failures.length === 1 ? '' : 's'} (${passed} checks passed):`);
      for (const f of failures.slice(0, 60)) console.log(`  - ${f}`);
      if (failures.length > 60) console.log(`  …and ${failures.length - 60} more`);
      process.exit(1);
    }
    console.log(`✓ All ${passed} security checks passed.`);
    process.exit(0);
  });
