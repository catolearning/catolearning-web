#!/usr/bin/env node
// Security test for staff roles: `npm run test:security`.
//
// Runs entirely on a throwaway copy of the local database, with its own build of the site (separate
// port and build folder) and every outside service switched off, so it can't change real data or
// send anything. It finds every API route by itself, so new routes are covered without editing it.
//
//   1. Every admin-only call (one a student is refused) is refused to staff whose role has no pages.
//   2. For each admin page, a view-only role can't change anything: every admin write answers 403.
//   3. Staff & roles is closed to every staff role, even one with every page in full, and nobody
//      can change their own access.
//   4. Admin powers on student pages follow the role: staff without test pages see no answers or
//      drafts, staff without course pages can't play paid lessons, and staff with them can.
//   5. Educators: refused every admin-only call, no answers, drafts or paid lessons by being an
//      educator, and the educator panel's API is theirs alone (students, admins and an educator
//      account with no profile are refused it).
//   6. The Claude assistant (assistant-checks.mjs): its sign-in, what it can read and propose, and who
//      can approve.
//
// `npm run test:security -- --parts=1,6` runs only those parts, while working on one of them. Run them
// all before calling a change done. `--log` prints the end of the test server's own log.
//
// Exit code 0 when everything holds, 1 with a list of failures otherwise.

import { execFileSync, spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { checkAssistant } from './assistant-checks.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const PORT = 3199;
const BASE = `http://127.0.0.1:${PORT}`;
const SOURCE_DB = path.join(ROOT, 'prisma', 'dev.db');
const COOKIE = 'authjs.session-token';
const PARTS = process.argv.find((a) => a.startsWith('--parts='))?.slice(8).split(',').map(Number);
const runs = (part) => !PARTS || PARTS.includes(part);

// ---- Setup: a copy of the database, with test users, roles and sessions ----------------------

if (!existsSync(SOURCE_DB)) {
  console.error('No local database at prisma/dev.db. Run the app once (or `npm run db:migrate`) first.');
  process.exit(1);
}
const workDir = mkdtempSync(path.join(tmpdir(), 'catolearning-security-'));
const dbFile = path.join(workDir, 'security.db');
copyFileSync(SOURCE_DB, dbFile);
for (const ext of ['-wal', '-shm']) if (existsSync(SOURCE_DB + ext)) copyFileSync(SOURCE_DB + ext, dbFile + ext);
// A local database with no courses gets the demo data (in the copy), or the course checks would check nothing.
execFileSync('npx', ['tsx', 'prisma/seed.ts'], { cwd: ROOT, env: { ...process.env, DATABASE_URL: `file:${dbFile}` }, stdio: 'pipe' });
const db = new Database(dbFile);

const PAGES = [...readFileSync(path.join(ROOT, 'src/shared/permissions.ts'), 'utf8').matchAll(/\{ key: '([a-z-]+)', label: '([^']+)'/g)].map((m) => ({ key: m[1], label: m[2] }));
if (PAGES.length < 10) throw new Error('Could not read ADMIN_PAGES from src/shared/permissions.ts');

const now = new Date().toISOString();
const expires = new Date(Date.now() + 86_400_000).toISOString();
const ids = [];
function person(id, role, staffRoleId = null, educatorId = null) {
  db.prepare('INSERT INTO User (id, email, name, role, staffRoleId, educatorId, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, `${id}@security-test.invalid`, id, role, staffRoleId, educatorId, now);
  db.prepare('INSERT INTO Session (sessionToken, userId, expires) VALUES (?, ?, ?)').run(`${id}-token`, id, expires);
  ids.push(id);
  return `${COOKIE}=${id}-token`;
}
function role(id, permissions) {
  db.prepare('INSERT INTO StaffRole (id, name, permissions, createdAt) VALUES (?, ?, ?, ?)').run(id, id, JSON.stringify(permissions), now);
  return id;
}

// The test educator signs in as a profile nobody else does (one account per profile).
const firstEducator = db.prepare('SELECT id FROM Educator WHERE id NOT IN (SELECT educatorId FROM User WHERE educatorId IS NOT NULL) LIMIT 1').get()?.id ?? null;

const who = {
  student: person('sec_student', 'student'),
  admin: person('sec_admin', 'admin'),
  none: person('sec_none', 'admin', role('sec_role_none', {})),
  allFull: person('sec_all_full', 'admin', role('sec_role_all_full', Object.fromEntries(PAGES.map((p) => [p.key, 'manage'])))),
  finance: person('sec_finance', 'admin', role('sec_role_finance', { expenses: 'view' })),
  tests: person('sec_tests', 'admin', role('sec_role_tests', { 'mock-tests': 'view' })),
  courses: person('sec_courses', 'admin', role('sec_role_courses', { courses: 'view' })),
  // An educator signed in as a real profile, and one whose profile link was removed.
  educator: person('sec_educator', 'educator', null, firstEducator),
  educatorUnlinked: person('sec_educator_unlinked', 'educator'),
};
const viewOnly = Object.fromEntries(PAGES.map((p) => [p.key, person(`sec_view_${p.key}`, 'admin', role(`sec_role_view_${p.key}`, { [p.key]: 'view' }))]));

// Real content for the checks in part 4 (left null when the local database has none).
const testWithQuestions = db.prepare('SELECT t.id FROM MockTest t WHERE t.isPublished = 1 AND EXISTS (SELECT 1 FROM MockQuestion q WHERE q.testId = t.id) LIMIT 1').get()?.id ?? null;
const draftTest = db.prepare('SELECT id FROM MockTest WHERE isPublished = 0 LIMIT 1').get()?.id ?? null;
// Another educator, and a course of theirs, test that they stay out of the test educator's reach.
const otherEducator = firstEducator ? (db.prepare('SELECT id FROM Educator WHERE id != ? LIMIT 1').get(firstEducator)?.id ?? null) : null;
// A draft test of the test educator's, with one question, to check they can't publish it themselves.
const ownDraftTest = firstEducator ? 'sec_own_draft' : null;
if (ownDraftTest) {
  db.prepare("INSERT INTO MockTest (id, title, slug, durationMinutes, sections, isPublished, educatorId, createdAt) VALUES (?, 'Security draft', 'sec-own-draft', 10, ?, 0, ?, ?)").run(
    ownDraftTest, JSON.stringify([{ id: 's1', title: 'S', marksPerQuestion: 1, negativeMarks: 0 }]), firstEducator, now);
  db.prepare("INSERT INTO MockQuestion (id, sectionId, position, text, options, correctIndex, testId) VALUES ('sec_q1', 's1', 0, 'Q', ?, 0, ?)").run(JSON.stringify(['a', 'b', 'c', 'd']), ownDraftTest);
}
const anyAdminVideo = db.prepare('SELECT id FROM Video LIMIT 1').get()?.id ?? null;
const anyAdminFile = db.prepare('SELECT id FROM LibraryFile LIMIT 1').get()?.id ?? null;
const otherPaidCourse = firstEducator
  ? (db.prepare("SELECT id FROM Course WHERE isPublished = 1 AND educatorId != ? AND courseContent LIKE '%videoId%' LIMIT 1").get(firstEducator)?.id ?? null)
  : null;
const otherEducatorCourse = firstEducator ? (db.prepare('SELECT id FROM Course WHERE educatorId != ? LIMIT 1').get(firstEducator)?.id ?? null) : null;
const anyCourse = db.prepare('SELECT id FROM Course ORDER BY isPublished DESC LIMIT 1').get()?.id ?? null;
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
const env = { ...process.env, ...Object.fromEntries(OFF.map((k) => [k, ''])), DATABASE_URL: `file:${dbFile}`, NEXT_DIST_DIR: '.next-security', ADMIN_EMAILS: '', AUTH_URL: BASE, NEXT_PUBLIC_SITE_URL: BASE };
// A production build: it answers many times faster than the dev server, and it's what ships.
process.stdout.write('Building the site for the test (about a minute)…');
// Next adds the test's build folder to tsconfig.json; it's put back as it was.
const TSCONFIG = path.join(ROOT, 'tsconfig.json');
const tsconfig = readFileSync(TSCONFIG, 'utf8');
try {
  execFileSync('npx', ['next', 'build'], { cwd: ROOT, env: { ...env, NODE_ENV: 'production' }, stdio: 'pipe' });
} catch (error) {
  console.error(`\nThe build failed:\n${String(error.stdout).slice(-3000)}${String(error.stderr).slice(-3000)}`);
  rmSync(workDir, { recursive: true, force: true });
  process.exitCode = 1;
} finally {
  writeFileSync(TSCONFIG, tsconfig);
}
if (process.exitCode) process.exit();
console.log(' done.');
const server = spawn('npx', ['next', 'start', '-p', String(PORT)], {
  cwd: ROOT,
  env: { ...env, NODE_ENV: 'production' },
  stdio: ['ignore', 'pipe', 'pipe'],
  detached: true,
});
let serverLog = '';
// AUTH_URL is this server's: an https one in .env would make Auth.js look for the secure-only cookie.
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
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => (cleanup(), process.exit(130)));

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

// Independent requests, a few at a time.
const AT_ONCE = 6;
async function each(list, check) {
  const left = [...list];
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    while (left.length) await check(left.shift());
  }));
}

const failures = [];
let passed = 0;
const expect = (ok, what) => (ok ? passed++ : failures.push(what));

async function main() {
  process.stdout.write(`Starting a private test server on port ${PORT} …`);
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
  const needsList = [1, 2, 5].some(runs);
  await each(needsList ? ALL : [], async (r) => {
    // The role check's own refusal ("Forbidden"), not a 403 for another reason (e.g. not enrolled).
    const { status, body } = await call(who.student, r.method, r.url);
    if (status === 403 && body?.message === 'Forbidden') adminOnly.push(r);
  });
  console.log(` ${adminOnly.length} found.`);
  if (needsList) expect(adminOnly.length > 20, `only ${adminOnly.length} admin-only calls were found; the test can't see the admin API`);
  const writes = adminOnly.filter((r) => r.method !== 'GET');

  // 1. A role with no pages is refused every admin-only call.
  process.stdout.write('1. Role with no pages…');
  await each(runs(1) ? adminOnly : [], async (r) => {
    const { status } = await call(who.none, r.method, r.url);
    expect(status === 403, `[no pages] ${r.method} ${r.url} answered ${status}, expected 403`);
  });
  console.log(' done.');

  // 2. A view-only role, page by page, can't change anything, except what that page's viewers are
  // meant to do (VIEWER_WRITES: commenting on tickets; ANY_VIEWER: their own Claude connection and
  // proposals, whose steps are checked against the role), which only has to get past the role check.
  const VIEWER_WRITES = { tickets: [/^\/api\/tickets\/[^/]+\/comments(\/|$)/] };
  const ANY_VIEWER = /^\/api\/assistant\//;
  process.stdout.write(`2. View-only roles (${PAGES.length} pages × ${writes.length} admin writes)…`);
  for (const page of runs(2) ? PAGES : []) {
    await each(writes, async (r) => {
      if (ANY_VIEWER.test(r.url) || VIEWER_WRITES[page.key]?.some((re) => re.test(r.url))) {
        const { status, body } = await call(viewOnly[page.key], r.method, r.url);
        expect(!(status === 403 && /role/i.test(body?.message ?? '')), `[${page.label}: view] ${r.method} ${r.url} was refused by the role check, but its viewers may do it`);
        return;
      }
      const { status } = await call(viewOnly[page.key], r.method, r.url);
      expect(status === 403, `[${page.label}: view] ${r.method} ${r.url} answered ${status}, expected 403`);
    });
  }
  console.log(' done.');

  if (runs(3)) {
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

  }
  if (runs(4)) {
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

  }
  if (runs(5)) {
    // 5. Educators.
    process.stdout.write('5. Educators…');
    // The educator panel's own API is refused to students too, so it counts as "admin-only" above; leave it out here,
    // with the two admin routes educators may call for themselves: starting a mock test of their own, and image uploads.
    const educatorApis = ALL.filter((r) => /^\/api\/educator\//.test(r.url));
    const educatorMay = (r) => r.method === 'POST' && (r.url === '/api/mock-tests' || r.url === '/api/uploads');
    await each(adminOnly.filter((r) => !educatorApis.includes(r) && !educatorMay(r)), async (r) => {
      const { status } = await call(who.educator, r.method, r.url);
      expect(status === 403, `[educator] ${r.method} ${r.url} answered ${status}, expected 403`);
    });
    expect(educatorApis.length >= 1, 'the educator panel API routes were not found');
    for (const [name, cookie] of [['student', who.student], ['full admin', who.admin], ['educator without a profile', who.educatorUnlinked]]) {
      for (const r of educatorApis) {
        const { status } = await call(cookie, r.method, r.url);
        expect(status === 403, `[${name}] ${r.method} ${r.url} answered ${status}, expected 403`);
      }
    }
    expect((await call(who.educator, 'GET', '/api/educator/overview')).status === 200, '[educator] could not open their own overview');
    // Their own things only: another educator's course analytics is "not found", and ?as= (an admin's
    // read-only look) is ignored for an educator.
    if (otherEducatorCourse) {
      const { status } = await call(who.educator, 'GET', `/api/educator/courses/${otherEducatorCourse}/analytics`);
      expect(status === 404, `[educator] another educator's course analytics answered ${status}, expected 404`);
    }
    if (otherEducator) {
      const { body } = await call(who.educator, 'GET', `/api/educator/overview?as=${otherEducator}`);
      expect(body?.profile?._id === firstEducator, '[educator] ?as= showed ANOTHER educator’s panel');
      expect((await call(who.admin, 'GET', `/api/educator/overview?as=${otherEducator}`)).status === 200, '[full admin] could not look at an educator’s panel with ?as=');
    }
    expect((await call(who.admin, 'PATCH', '/api/educator/profile?as=sec-test-id')).status === 403, '[full admin] could change an educator’s own profile through the educator API');
    if (testWithQuestions) expect(!(await call(who.educator, 'GET', `/api/mock-tests/${testWithQuestions}?full=1`)).body?.questions?.[0]?.correctIndex, '[educator] could see a test’s ANSWERS');
    if (draftTest) expect((await call(who.educator, 'GET', `/api/mock-tests/${draftTest}`)).status === 404, '[educator] could open a DRAFT test');
    // They play their own course's lessons (to check them), never another educator's.
    if (otherPaidCourse) {
      const { body } = await call(who.educator, 'GET', `/api/courses/${otherPaidCourse}`);
      const paid = (body?.courseContent ?? []).flatMap((m) => m.moduleContent.flatMap((s) => s.submoduleContent)).filter((l) => !l.isPreviewFree && l.lessonUrl);
      expect(paid.length === 0, '[educator] could play ANOTHER educator’s PAID LESSONS without buying');
    }
    // Writing courses: never another educator's, never a price or a publish, and reviewing is admins'.
    if (otherEducatorCourse) {
      for (const [method, url] of [['GET', `/api/educator/courses/${otherEducatorCourse}`], ['PATCH', `/api/educator/courses/${otherEducatorCourse}`], ['POST', `/api/educator/courses/${otherEducatorCourse}/submit`], ['POST', `/api/educator/courses/${otherEducatorCourse}/withdraw`]]) {
        const { status } = await call(who.educator, method, url);
        expect(status === 404, `[educator] ${method} ${url} (another educator’s course) answered ${status}, expected 404`);
      }
      const { status } = await call(who.educator, 'POST', `/api/courses/${otherEducatorCourse}/review`);
      expect(status === 403, `[educator] reviewing a course answered ${status}, expected 403`);
    }
    // Mock tests: an educator's own draft can't be published by them, and reviewing is the admins'.
    if (ownDraftTest) {
      await call(who.educator, 'PATCH', `/api/mock-tests/${ownDraftTest}`);
      const res = await fetch(`${BASE}/api/mock-tests/${ownDraftTest}`, { method: 'PATCH', headers: { Cookie: who.educator, Origin: BASE, 'Content-Type': 'application/json' }, body: JSON.stringify({ isPublished: true }) });
      const after = new Database(dbFile, { readonly: true });
      const published = after.prepare('SELECT isPublished FROM MockTest WHERE id = ?').get(ownDraftTest)?.isPublished;
      after.close();
      expect(!published, `[educator] published their own test (PATCH answered ${res.status})`);
      const review = await call(who.educator, 'POST', `/api/mock-tests/${ownDraftTest}/review`);
      expect(review.status === 403, `[educator] reviewing their own test answered ${review.status}, expected 403`);
    }
    if (testWithQuestions) {
      const { status } = await call(who.educator, 'GET', `/api/educator/mock-tests/${testWithQuestions}/stats`);
      expect(status === 404, `[educator] an admin test's results answered ${status}, expected 404`);
    }

    // Media: only their own videos and PDFs (the admin library's answer "not found").
    if (anyAdminVideo) {
      for (const method of ['PATCH', 'DELETE']) {
        const { status } = await call(who.educator, method, `/api/educator/videos/${anyAdminVideo}`);
        expect(status === 404 || status === 400, `[educator] ${method} an admin library video answered ${status}, expected 404`);
      }
    }
    if (anyAdminFile) {
      for (const method of ['PATCH', 'DELETE']) {
        const { status } = await call(who.educator, method, `/api/educator/files/${anyAdminFile}`);
        expect(status === 404 || status === 400, `[educator] ${method} an admin library PDF answered ${status}, expected 404`);
      }
    }
    console.log(' done.');

  }

  // 6. The Claude assistant.
  if (runs(6)) {
    process.stdout.write('6. Claude assistant…');
    await checkAssistant({ BASE, call, expect, who, dbFile, anyCourse });
    console.log(' done.');
  }

  // The roles do let staff in where they should (or every check above would pass trivially).
  expect((await call(who.finance, 'GET', '/api/expenses')).status === 200, '[Expenses: view] could not read expenses');
  expect((await call(who.allFull, 'GET', '/api/payments')).status === 200, '[all pages full] could not read payments');
}

main()
  .catch((error) => failures.push(`The test itself failed: ${error.message}`))
  .finally(() => {
    cleanup();
    console.log('');
    if (process.argv.includes('--log')) console.log(serverLog.slice(-6000));
    if (failures.length) {
      console.log(`✗ ${failures.length} problem${failures.length === 1 ? '' : 's'} (${passed} checks passed):`);
      for (const f of failures.slice(0, 60)) console.log(`  - ${f}`);
      if (failures.length > 60) console.log(`  …and ${failures.length - 60} more`);
      process.exit(1);
    }
    console.log(`✓ All ${passed} security checks passed.`);
    process.exit(0);
  });
