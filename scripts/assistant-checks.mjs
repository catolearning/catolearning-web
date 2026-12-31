// Part 6 of the security test: the Claude assistant. Signs in the way Claude does, then checks that
// it can only read and propose, within the admin's role, with personal details hidden, and that only
// the admin it proposed to can approve, once, and only while nothing changed.

import { createHash, randomBytes } from 'node:crypto';
import Database from 'better-sqlite3';

const CLIENT = 'https://claude.ai/oauth/claude-code-client-metadata';
const CALLBACK = 'http://localhost:45454/callback';
const CHATGPT = { client_id: 'https://chatgpt.com/oauth/client.json', redirect_uri: 'https://chatgpt.com/connector_platform_oauth_redirect' };

export async function checkAssistant({ BASE, call, expect, who, dbFile, anyCourse }) {
  const db = new Database(dbFile);
  db.pragma('busy_timeout = 5000');
  const one = (sql, ...args) => db.prepare(sql).get(...args);

  // Personal details that must never reach Claude, in each place the site keeps them.
  const SECRET = { email: 'secret.person@security-test.invalid', phone: '+919847012345', other: '+919847054321', payer: '+919876501234', upi: 'secretperson@okaxis', ip: '203.0.113.77' };
  const now = new Date().toISOString();
  db.prepare('INSERT INTO User (id, email, name, role, phone, otherPhones, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)').run('sec_private', SECRET.email, 'Private Person', 'student', SECRET.phone, JSON.stringify([{ number: SECRET.other, label: 'Mother' }]), now);
  if (anyCourse)
    db.prepare("INSERT INTO Payment (id, studentId, courseId, amount, status, method, payerContact, payerEmail, paymentDetail, createdAt) VALUES ('sec_payment', 'sec_private', ?, 100, 'pending', 'upi', ?, ?, ?, ?)").run(anyCourse, SECRET.payer, SECRET.email, SECRET.upi, now);
  db.prepare("INSERT INTO Log (id, method, url, status, durationMs, level, ip, error, createdAt) VALUES ('sec_log', 'GET', ?, 500, 1, 'error', ?, ?, ?)").run(`/api/students?q=${encodeURIComponent(SECRET.email)}`, SECRET.ip, `Failed for ${SECRET.email} (98470 12345)`, now);
  const LEAKS = [SECRET.email, encodeURIComponent(SECRET.email), '9847012345', '98470 12345', '9847054321', '9876501234', SECRET.upi, SECRET.ip];

  // ---- Signing in as Claude does
  const send = async (cookie, method, url, body) => {
    const res = await fetch(BASE + url, { method, headers: { Cookie: cookie, Origin: BASE, 'Content-Type': 'application/json' }, ...(body && { body: JSON.stringify(body) }) });
    return { status: res.status, body: await res.json().catch(() => null) };
  };
  const newRequest = (app = {}) => {
    const verifier = randomBytes(32).toString('base64url');
    const request = { response_type: 'code', client_id: CLIENT, redirect_uri: CALLBACK, code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256', state: 'abc', resource: `${BASE}/api/mcp`, ...app };
    return { verifier, request };
  };
  const token = async (form) => {
    const res = await fetch(`${BASE}/api/oauth/token`, { method: 'POST', body: new URLSearchParams(form) });
    return { status: res.status, body: await res.json() };
  };
  const codeFor = async (cookie, app) => {
    const { verifier, request } = newRequest(app);
    const { body } = await send(cookie, 'POST', '/api/assistant/connect', { request, allowed: true });
    const url = new URL(body.url);
    return { url, form: { grant_type: 'authorization_code', code: url.searchParams.get('code'), code_verifier: verifier, client_id: request.client_id, redirect_uri: request.redirect_uri, resource: `${BASE}/api/mcp` } };
  };
  const connect = async (cookie) => (await token((await codeFor(cookie)).form)).body;

  const ask = async (access, name, args = {}) => {
    const res = await fetch(`${BASE}/api/mcp`, {
      method: 'POST',
      headers: { ...(access && { Authorization: `Bearer ${access}` }), 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }),
    });
    const raw = await res.text();
    const line = raw.split('\n').find((l) => l.startsWith('data:'));
    let reply = null;
    try {
      reply = JSON.parse(line ? line.slice(5) : raw);
    } catch {
      // Not JSON.
    }
    const text = reply?.result?.content?.[0]?.text ?? '';
    let data = text;
    try {
      data = JSON.parse(text);
    } catch {
      // An error in words.
    }
    return { status: res.status, headers: res.headers, isError: Boolean(reply?.result?.isError || reply?.error), text, data, raw };
  };

  const out = await fetch(`${BASE}/api/mcp`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  expect(out.status === 401 && /resource_metadata=/.test(out.headers.get('www-authenticate') ?? ''), `[Claude] the connector without a token answered ${out.status}, expected 401 pointing at the sign-in`);
  for (const path of ['/.well-known/oauth-protected-resource', '/.well-known/oauth-protected-resource/api/mcp', '/.well-known/oauth-authorization-server']) {
    const res = await fetch(BASE + path);
    const body = await res.json().catch(() => null);
    expect(res.status === 200 && (body?.resource === `${BASE}/api/mcp` || (body?.issuer === BASE && body.scopes_supported.includes('offline_access'))), `[Claude] ${path} answered ${res.status} without its details`);
  }
  for (const [what, change] of [['an unknown client', { client_id: 'https://evil.example/oauth/client' }], ['an unknown callback', { redirect_uri: 'https://evil.example/callback' }], ['ChatGPT returning elsewhere', { client_id: CHATGPT.client_id }], ['ChatGPT returning to Claude', { client_id: CHATGPT.client_id, redirect_uri: 'https://claude.ai/api/mcp/auth_callback' }], ['Claude returning to ChatGPT', { redirect_uri: CHATGPT.redirect_uri }], ['a lookalike of ChatGPT', { ...CHATGPT, client_id: 'https://chatgpt.com.evil.example/oauth/client.json' }], ['another site’s resource', { resource: 'https://evil.example/api/mcp' }], ['no PKCE', { code_challenge: '' }]]) {
    const { status } = await send(who.admin, 'POST', '/api/assistant/connect', { request: { ...newRequest().request, ...change }, allowed: true });
    expect(status === 400, `[Claude] signing in with ${what} answered ${status}, expected 400`);
  }
  for (const [name, cookie] of [['student', who.student], ['educator', who.educator], ['no pages', who.none]]) {
    const { status } = await send(cookie, 'POST', '/api/assistant/connect', { request: newRequest().request, allowed: true });
    expect(status === 403, `[${name}] connecting Claude answered ${status}, expected 403`);
  }
  const wrong = await codeFor(who.admin);
  expect(wrong.url.origin === 'http://localhost:45454' && wrong.url.searchParams.get('state') === 'abc', '[Claude] the sign-in didn’t return to the callback with its state');
  const badVerifier = await token({ ...wrong.form, code_verifier: 'x'.repeat(43) });
  expect(badVerifier.status === 400 && badVerifier.body.error === 'invalid_grant', '[Claude] a code was accepted with the wrong verifier');

  const reused = await codeFor(who.admin);
  const firstUse = await token(reused.form);
  expect(firstUse.status === 200 && firstUse.body.access_token, `[Claude] could not sign in: ${JSON.stringify(firstUse.body)}`);
  expect((await token(reused.form)).body.error === 'invalid_grant', '[Claude] a sign-in code worked twice');
  expect((await ask(firstUse.body.access_token, 'find_actions')).status === 401, '[Claude] the token from a code sent twice still works');

  // ChatGPT signs in the same way, and its tokens are its own.
  const gpt = await codeFor(who.admin, CHATGPT);
  expect(gpt.url.href.startsWith(`${CHATGPT.redirect_uri}?`) && gpt.url.searchParams.get('iss') === BASE, `[ChatGPT] the sign-in returned to ${gpt.url.origin} or without its issuer`);
  const gptToken = await token(gpt.form);
  expect((await ask(gptToken.body.access_token, 'find_actions')).data.read?.length > 40, `[ChatGPT] could not sign in and read: ${JSON.stringify(gptToken.body)}`);
  expect((await token({ grant_type: 'refresh_token', refresh_token: gptToken.body.refresh_token, client_id: CLIENT })).body.error === 'invalid_grant', '[ChatGPT] another app could use its refresh token');
  const listed = (await send(who.admin, 'GET', '/api/assistant')).body.connections.find((c) => c.client === 'ChatGPT');
  expect(Boolean(listed), '[ChatGPT] isn’t listed under the admin’s connections');
  if (listed) await call(who.admin, 'DELETE', `/api/assistant/connections/${listed._id}`);

  const claude = await connect(who.admin);
  const refresh = (t) => token({ grant_type: 'refresh_token', refresh_token: t, client_id: CLIENT });
  const rotated = await refresh(claude.refresh_token);
  expect(rotated.status === 200 && rotated.body.refresh_token !== claude.refresh_token, '[Claude] refreshing didn’t give new tokens');
  expect((await ask(claude.access_token, 'find_actions')).status === 401, '[Claude] an access token still works after a refresh');
  db.prepare('UPDATE AssistantConnection SET rotatedAt = ? WHERE refreshHash = ?').run(new Date(Date.now() - 3_600_000).toISOString(), createHash('sha256').update(rotated.body.refresh_token).digest('hex'));
  expect((await refresh(claude.refresh_token)).body.error === 'invalid_grant', '[Claude] an old refresh token still worked');
  expect((await ask(rotated.body.access_token, 'find_actions')).status === 401, '[Claude] reusing an old refresh token didn’t end the connection');

  const full = (await connect(who.admin)).access_token;
  const finance = (await connect(who.finance)).access_token;
  const other = (await connect(who.allFull)).access_token;

  // ---- The token opens the connector and nothing else
  for (const [method, url] of [['GET', '/api/students'], ['GET', '/api/payments'], ['POST', '/api/coupons'], ['GET', '/api/assistant'], ['GET', '/api/admins'], ['POST', '/api/assistant/changes/x/approve']]) {
    const res = await fetch(BASE + url, { method, headers: { Authorization: `Bearer ${full}`, 'Content-Type': 'application/json' }, ...(method === 'POST' && { body: '{}' }) });
    expect(res.status === 401, `[Claude] its token on ${method} ${url} answered ${res.status}, expected 401`);
  }

  // ---- Reading
  const actions = (await ask(full, 'find_actions')).data;
  expect(actions.read?.length > 40 && actions.change?.length > 60, '[Claude] find_actions didn’t list the panel’s actions');
  const names = [...(actions.read ?? []), ...(actions.change ?? [])].map((a) => a.split(':')[0]);
  expect(!names.some((n) => /admin|staff|role|alert_setting|view_as|purge|empty|upload_/.test(n)), `[Claude] has an action it must not: ${names.filter((n) => /admin|staff|role|view_as|purge|empty|upload_/.test(n))}`);
  for (const name of ['list_admins', 'delete_forever', '__proto__']) expect((await ask(full, 'read', { action: name })).isError, `[Claude] could read "${name}"`);
  const readable = [];
  for (const name of actions.read.map((a) => a.split(':')[0])) {
    const { data, text } = await ask(full, 'describe_action', { action: name });
    if (!data.params) expect(false, `[Claude] describe_action ${name}: ${text}`);
    else if (!data.params.length) readable.push(name);
  }
  for (const name of actions.change.map((a) => a.split(':')[0])) {
    const { isError, text } = await ask(full, 'describe_action', { action: name });
    expect(!isError, `[Claude] describe_action ${name}: ${text}`);
  }
  let sawPrivate = false;
  for (const action of readable) {
    const reply = await ask(full, 'read', { action, size: 100 });
    // Bunny and DigitalOcean are switched off here.
    expect(!reply.isError || /set up|configured|connected|Bunny|DigitalOcean/i.test(reply.text), `[Claude] read ${action}: ${reply.text.slice(0, 200)}`);
    if (reply.text.includes('Private Person')) sawPrivate = true;
    const leak = LEAKS.find((s) => reply.text.includes(s));
    expect(!leak, `[Claude] read ${action} gave away a hidden detail: ${leak}`);
    const emails = reply.text.match(/[\w.+-]+@security-test\.invalid/g);
    expect(!emails, `[Claude] read ${action} gave away ${emails?.length} email address(es)`);
  }
  expect(sawPrivate, '[Claude] never saw the test student, so the hidden-details checks prove nothing');
  const found = await ask(full, 'read', { action: 'list_students', query: { q: SECRET.email } });
  expect(found.data.total === 1 && found.data.rows[0].email === '[hidden email]' && found.data.rows[0].phone === '[hidden phone]', '[Claude] searching a typed email didn’t find the student with their details hidden');

  // ---- The admin's role
  const theirs = (await ask(finance, 'find_actions')).data;
  expect(theirs.read.some((a) => a.startsWith('list_expenses')) && !theirs.read.some((a) => a.startsWith('list_payments')) && !theirs.change.length, '[Expenses: view] Claude was offered actions beyond the role');
  expect((await ask(finance, 'read', { action: 'list_expenses' })).isError === false, '[Expenses: view] Claude could not read expenses');
  for (const action of ['list_payments', 'list_students', 'list_logs']) expect((await ask(finance, 'read', { action })).isError, `[Expenses: view] Claude could read ${action}`);
  if (one('SELECT 1 FROM MockQuestion')) {
    const testId = one('SELECT testId FROM MockQuestion').testId;
    const reply = await ask(finance, 'read', { action: 'get_mock_test_questions', params: { id: testId } });
    expect(!/correctIndex/.test(reply.text), '[Expenses: view] Claude could read a test’s ANSWERS');
  }
  const propose = (access, summary, steps, extra = {}) => ask(access, 'propose_change', { summary, steps, ...extra });
  const coupon = (code, extra = {}) => ({ action: 'create_coupon', body: { code, kind: 'percent', value: 20, ...extra } });
  expect((await propose(finance, 'x', [coupon('SECNOPE')])).isError, '[Expenses: view] Claude could propose a coupon');

  // ---- Proposing changes nothing; only its admin can open, approve or reject it, once
  const status = async (cookie, id) => (await send(cookie, 'GET', `/api/assistant/changes/${id}`)).body?.status;
  const approve = (cookie, id) => send(cookie, 'POST', `/api/assistant/changes/${id}/approve`);
  const hasCoupon = (code) => Boolean(one('SELECT 1 FROM Coupon WHERE code = ?', code));
  const made = await propose(full, 'A coupon', [coupon('SECCLAUDE')]);
  const id = made.data.changeId;
  expect(Boolean(id) && made.data.link?.endsWith(`/admin/assistant/changes/${id}`), `[Claude] could not propose a coupon: ${made.text}`);
  expect(!hasCoupon('SECCLAUDE'), '[Claude] a proposal CHANGED something before it was approved');
  for (const [name, cookie] of [['another admin', who.allFull], ['no pages', who.none], ['student', who.student]]) {
    for (const [method, url] of [['GET', ''], ['POST', '/approve'], ['POST', '/reject']]) {
      const answer = await send(cookie, method, `/api/assistant/changes/${id}${url}`);
      expect(answer.status === 404 || answer.status === 403, `[${name}] ${method} someone else’s proposal${url} answered ${answer.status}`);
    }
  }
  expect((await ask(other, 'check_change', { changeId: id })).isError, '[Claude] could see another admin’s proposal');
  expect(!hasCoupon('SECCLAUDE'), '[Claude] someone else could approve a proposal');
  const twice = await Promise.all([approve(who.admin, id), approve(who.admin, id)]);
  expect(twice.map((r) => r.status).sort().join() === '200,409', `[Claude] approving twice at once answered ${twice.map((r) => r.status)}, expected one 200 and one 409`);
  expect(hasCoupon('SECCLAUDE') && (await status(who.admin, id)) === 'done', `[Claude] an approved coupon wasn’t made: ${JSON.stringify(twice.map((r) => r.body?.message ?? r.body?.steps?.[0]?.result))}`);
  expect(/done/.test((await ask(full, 'check_change', { changeId: id })).data.status), '[Claude] check_change didn’t say it was done');
  for (let i = 0; i < 20 && !one('SELECT 1 FROM AdminActivity WHERE assistantChangeId = ?', id); i++) await new Promise((r) => setTimeout(r, 100));
  expect(Boolean(one("SELECT 1 FROM AdminActivity WHERE assistantChangeId = ? AND userId = 'sec_admin'", id)), '[Claude] the change isn’t on the Activity page as made via Claude');

  const no = (await propose(full, 'No', [coupon('SECREJECT')])).data.changeId;
  expect((await send(who.admin, 'POST', `/api/assistant/changes/${no}/reject`)).status < 300 && (await approve(who.admin, no)).status === 409 && !hasCoupon('SECREJECT'), '[Claude] a rejected proposal could still be approved');

  const old = (await propose(full, 'Old', [coupon('SECOLD')])).data.changeId;
  db.prepare('UPDATE AssistantChange SET expiresAt = ? WHERE id = ?').run(new Date(Date.now() - 1000).toISOString(), old);
  expect((await approve(who.admin, old)).status === 409 && !hasCoupon('SECOLD'), '[Claude] an expired proposal could be approved');

  // The role that counts is the one at the moment of approving.
  const demoted = (await propose(other, 'Demoted', [coupon('SECDEMOTED')])).data.changeId;
  db.prepare("UPDATE User SET staffRoleId = 'sec_role_finance' WHERE id = 'sec_all_full'").run();
  const late = await approve(who.allFull, demoted);
  expect(late.status === 403 && !hasCoupon('SECDEMOTED'), `[Claude] a proposal was approved with a role the admin no longer has (${late.status})`);
  db.prepare("UPDATE User SET staffRoleId = 'sec_role_all_full' WHERE id = 'sec_all_full'").run();

  // ---- Steps: in order, stopping at the first failure
  const partial = (await propose(full, 'Partly', [coupon('SECPART1'), coupon('SECCLAUDE'), coupon('SECPART3')])).data.changeId;
  const run = (await approve(who.admin, partial)).body;
  expect(run?.status === 'failed' && run.steps[0].result?.ok && run.steps[1].result?.ok === false && !run.steps[2].result, `[Claude] a failing middle step wasn’t reported right: ${JSON.stringify(run?.steps?.map((s) => s.result))}`);
  expect(hasCoupon('SECPART1') && !hasCoupon('SECPART3'), '[Claude] steps after a failed one still ran');

  // ---- Edits: hidden text is never saved back, untouched fields stay, and a change since then stops it
  const couponId = one("SELECT id FROM Coupon WHERE code = 'SECCLAUDE'")?.id;
  const edit = (body) => propose(full, 'Edit', [{ action: 'update_coupon', params: { id: couponId }, body }]);
  expect((await edit({ label: 'For [hidden email]' })).isError, '[Claude] could save a hidden-detail marker over real text');
  expect((await edit({ nope: 1 })).isError, '[Claude] an unknown field was accepted');
  expect((await edit({ value: 20 })).isError, '[Claude] a change that changes nothing was accepted');
  const stale = (await edit({ value: 30 })).data.changeId;
  const page = (await send(who.admin, 'GET', `/api/assistant/changes/${stale}`)).body;
  expect(page?.steps[0].fields[0]?.from === '20' && page.steps[0].fields[0].to === '30' && page.steps[0].warnings.length > 0, `[Claude] the approval page didn’t show 20 → 30 with a warning: ${JSON.stringify(page?.steps[0])}`);
  db.prepare('UPDATE Coupon SET value = 25 WHERE id = ?').run(couponId);
  const refused = await approve(who.admin, stale);
  expect(refused.status === 409 && one('SELECT value FROM Coupon WHERE id = ?', couponId).value === 25, `[Claude] an outdated proposal overwrote a newer change (${refused.status})`);
  if (anyCourse) {
    const forCourse = (await propose(full, 'Course coupon', [coupon('SECCOURSE', { courseIds: [anyCourse] })])).data.changeId;
    const named = (await send(who.admin, 'GET', `/api/assistant/changes/${forCourse}`)).body?.steps[0].fields.find((f) => f.label === 'Courses')?.to;
    expect(named === one('SELECT courseTitle FROM Course WHERE id = ?', anyCourse).courseTitle, `[Claude] a coupon’s course shows as "${named}", not its title`);
    const before = one('SELECT * FROM Course WHERE id = ?', anyCourse);
    const proposed = await propose(full, 'Rename a course', [{ action: 'update_course', params: { id: anyCourse }, body: { courseTitle: 'Renamed by Claude' } }]);
    const shown = (await send(who.admin, 'GET', `/api/assistant/changes/${proposed.data.changeId}`)).body;
    expect(shown?.steps[0].label === before.courseTitle, `[Claude] the approval page doesn’t name the course: ${shown?.steps[0].label}`);
    expect(shown?.steps[0].fields.length === 1, `[Claude] renaming a course shows other changes too: ${proposed.text} ${JSON.stringify(shown?.steps[0].fields.map((f) => f.label))}`);
    const saved = await approve(who.admin, proposed.data.changeId);
    const after = one('SELECT * FROM Course WHERE id = ?', anyCourse);
    expect(after.courseTitle === 'Renamed by Claude', `[Claude] an approved course edit wasn’t saved: ${JSON.stringify(saved.body?.message ?? saved.body?.steps?.[0].result)}`);
    for (const key of ['coursePrice', 'discount', 'validityMonths', 'educatorId', 'isPublished', 'courseDescription', 'courseThumbnail']) expect(after[key] === before[key], `[Claude] renaming a course changed its ${key}`);
    const lessons = (row) => JSON.parse(row.courseContent).flatMap((m) => m.moduleContent.flatMap((s) => s.submoduleContent.map((l) => `${l.lessonId}|${l.lessonTitle}|${l.videoMeta?.videoId}|${l.lessonUrl}`))).join('\n');
    expect(lessons(after) === lessons(before), '[Claude] renaming a course changed its lessons');
  }

  // ---- A mock test from a question paper
  const q = (n, section = 'Paper 1', answerSource = 'answer_key') => ({ section, question: `Question ${n}: what is $\\frac{${n}}{2}$?\n\n| Year | Output |\n|---|---|\n| 2020 | 120 |`, options: ['$\\theta$', 'b', 'c', 'd'], answer: 'B', answerSource, explanation: 'Because.' });
  const create = { action: 'create_mock_test', body: { title: 'Security paper', durationMinutes: 60, sections: [{ id: 'p1', title: 'Paper 1', marksPerQuestion: 2, negativeMarks: 0.5 }] } };
  const load = (questions) => ({ action: 'import_questions', params: { id: '{{1._id}}' }, body: { questions } });
  expect((await propose(full, 'Paper', [create, load([q(1, 'Paper 9')])], { expectedQuestions: 1 })).isError, '[Claude] questions for a section the test doesn’t have were accepted');
  expect((await propose(full, 'Paper', [create, load([q(1), q(2)])], { expectedQuestions: 3 })).isError, '[Claude] a paper with a question missing was accepted');
  expect((await propose(full, 'Paper', [{ ...create, body: { ...create.body, isPublished: true } }])).isError, '[Claude] could propose a new test already published');
  const first = await propose(full, 'Paper', [create, load([q(1), q(2)])], { complete: false });
  expect((await approve(who.admin, first.data.changeId)).status === 409, '[Claude] an unfinished proposal could be approved');
  const last = await ask(full, 'propose_change', { changeId: first.data.changeId, steps: [load([q(3, 'Paper 1', 'worked_out')])], complete: true, expectedQuestions: 3 });
  const paper = (await approve(who.admin, first.data.changeId)).body;
  const test = one("SELECT * FROM MockTest WHERE title = 'Security paper'");
  expect(paper?.status === 'done' && test, `[Claude] the mock test wasn’t made: ${last.text} ${JSON.stringify(paper?.message ?? paper?.steps?.map((s) => s.result))}`);
  if (test) {
    const rows = db.prepare('SELECT * FROM MockQuestion WHERE testId = ? ORDER BY position').all(test.id);
    expect(!test.isPublished, '[Claude] the new mock test isn’t a draft');
    expect(rows.length === 3 && rows.every((r, i) => r.correctIndex === 1 && r.sectionId === 'p1' && r.text.includes(`$\\frac{${i + 1}}{2}$`)), '[Claude] the questions weren’t saved as sent');
    expect(JSON.parse(test.sections).length === 1, '[Claude] importing added a section');
    expect(paper.steps[2].questions[0].workedOut && !paper.steps[1].questions[0].workedOut, '[Claude] answers it worked out aren’t flagged');
  }

  // ---- Disconnecting ends it at once
  const mine = one("SELECT id FROM AssistantConnection WHERE userId = 'sec_admin' AND revokedAt IS NULL").id;
  expect((await call(who.allFull, 'DELETE', `/api/assistant/connections/${mine}`)).status === 404, '[another admin] could disconnect someone else’s Claude');
  await call(who.admin, 'DELETE', `/api/assistant/connections/${mine}`);
  expect((await ask(full, 'find_actions')).status === 401, '[Claude] still works after Disconnect');
  db.prepare("UPDATE User SET role = 'student' WHERE id = 'sec_finance'").run();
  expect((await ask(finance, 'find_actions')).status === 401, '[Claude] still works for someone who is no longer an admin');
  db.prepare("UPDATE User SET role = 'admin' WHERE id = 'sec_finance'").run();
  db.close();
}
