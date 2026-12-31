import { test, describe, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { Server } from 'node:http';
import { app } from '../app.js';
import { setCustomTokenVerifier } from '../middleware/auth.js';
import { createRateLimiter, clearRateLimits } from '../middleware/rateLimiter.js';
import { setTestDb } from '../db/mongo.js';
import { FakeDb } from './helpers/fakeDb.js';

const ORG = 'org_default';

describe('Access control regressions', () => {
  let server: Server;
  let base: string;
  let db: FakeDb;

  // The bearer token is the email; a "?" suffix marks the address as unverified
  const call = async (path: string, token: string, init: RequestInit = {}) => {
    const res = await fetch(`${base}/api/v1${path}`, {
      ...init,
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    });
    return { status: res.status, body: (await res.json()) as any };
  };
  const send = (method: string, body?: unknown): RequestInit => ({ method, body: body ? JSON.stringify(body) : undefined });

  const addMember = async (email: string, roles: string[], status = 'active') => {
    const { insertedId } = await db.collection('users').insertOne({ firebaseUid: email, email, name: email.split('@')[0], status: 'active' });
    const userId = insertedId.toString();
    await db.collection('memberships').insertOne({ orgId: ORG, userId, roles, status });
    return userId;
  };
  const addInvitation = async (email: string, role: string) => {
    const token = 'k'.repeat(48);
    await db.collection('invitations').insertOne({ token, email, role, orgId: ORG, status: 'pending', expiresAt: '2099-01-01T00:00:00Z' });
    return token;
  };

  before(async () => {
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => resolve());
    });
    base = `http://127.0.0.1:${(server.address() as any).port}`;
  });
  after(() => {
    server.close();
    setTestDb(null);
    setCustomTokenVerifier(null);
  });
  beforeEach(() => {
    db = new FakeDb();
    setTestDb(db as any);
    setCustomTokenVerifier(async (token) => {
      const email = token.replace(/\?$/, '');
      return { uid: email, email, name: email.split('@')[0], emailVerified: !token.endsWith('?') };
    });
  });

  test('no email address grants a role by itself', async () => {
    for (const email of ['admin@attacker.example', 'admin@reportbd.org']) {
      const me = await call('/me', email);
      assert.equal(me.status, 200);
      assert.deepEqual(me.body.user.roles, [], `${email} must start with no roles`);
      assert.equal((await call('/organization/users', email)).status, 403);
    }
  });

  test('an invitation is refused for a different email, and stays usable', async () => {
    const token = await addInvitation('invited@x.example', 'org_admin');
    const stranger = await call(`/invitations/${token}/accept`, 'stranger@y.example', send('POST'));
    assert.equal(stranger.status, 403);
    assert.equal(stranger.body.code, 'INVITATION_EMAIL_MISMATCH');
    assert.equal((await call(`/invitations/${token}/accept`, 'Invited@X.example', send('POST'))).status, 200);
  });

  test('an invitation is refused until the email is verified', async () => {
    const token = await addInvitation('invited@x.example', 'student');
    const res = await call(`/invitations/${token}/accept`, 'invited@x.example?', send('POST'));
    assert.equal(res.status, 403);
    assert.equal(res.body.code, 'EMAIL_NOT_VERIFIED');
  });

  test('accepting an invitation adds a role, works once, and cannot lift a suspension', async () => {
    await addMember('sup@x.example', ['supervisor']);
    const token = await addInvitation('sup@x.example', 'student');
    const results = await Promise.all([1, 2].map(() => call(`/invitations/${token}/accept`, 'sup@x.example', send('POST'))));
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 410]);
    assert.deepEqual((await call('/me', 'sup@x.example')).body.user.roles.sort(), ['student', 'supervisor']);

    await db.collection('invitations').deleteMany({});
    await addMember('out@x.example', ['student'], 'suspended');
    const second = await addInvitation('out@x.example', 'student');
    assert.equal((await call(`/invitations/${second}/accept`, 'out@x.example', send('POST'))).body.code, 'MEMBERSHIP_SUSPENDED');
  });

  test('query-string operators cannot widen a supervisor\'s access', async () => {
    const supervisorId = await addMember('sup@x.example', ['supervisor']);
    await db.collection('supervisorAssignments').insertOne({ orgId: ORG, supervisorId, studentId: 'mine', status: 'active' });
    await db.collection('advice').insertOne({ orgId: ORG, studentId: 'other', body: 'private' });
    for (const query of ['studentId[$ne]=zz', 'studentId[$regex]=.*', 'studentId=other', 'studentId=mine&studentId=other']) {
      const res = await call(`/advice?${query}`, 'sup@x.example');
      assert.equal((res.body.advice || []).length, 0, `${query} leaked advice`);
    }
  });

  test('a draft stays private until the student submits it', async () => {
    const studentId = await addMember('s1@x.example', ['student']);
    const supervisorId = await addMember('sup@x.example', ['supervisor']);
    await db.collection('supervisorAssignments').insertOne({ orgId: ORG, studentId, supervisorId, status: 'active' });
    const add = async (monthKey: string, status: string) =>
      (await db.collection('monthlyOutcomes').insertOne({ orgId: ORG, studentId, monthKey, status, reflections: {} })).insertedId.toString();
    const draft = await add('2026-02', 'draft');
    const submitted = await add('2026-01', 'submitted');

    const list = await call(`/supervisor/students/${studentId}/reports`, 'sup@x.example');
    assert.equal(list.body.studentName, 's1');
    assert.deepEqual(list.body.reports.map((r: any) => r.id), [submitted]);
    const queue = await call('/supervisor/queue?status=all', 'sup@x.example');
    assert.deepEqual(queue.body.queue.map((r: any) => r.id), [submitted]);
    assert.equal((await call(`/supervisor/reports/${draft}`, 'sup@x.example')).status, 404);
    assert.equal((await call(`/supervisor/reports/${submitted}`, 'sup@x.example')).status, 200);
  });

  test('reviewers get the monthly totals but never the daily entries behind them', async () => {
    const studentId = await addMember('s1@x.example', ['student']);
    const supervisorId = await addMember('sup@x.example', ['supervisor']);
    await addMember('boss@x.example', ['org_admin']);
    await db.collection('supervisorAssignments').insertOne({ orgId: ORG, studentId, supervisorId, status: 'active' });
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' });
    const month = today.slice(0, 7);
    assert.equal((await call(`/daily-reports/${today}`, 's1@x.example', send('PUT', { values: { quran_study_ayat: 7 } }))).status, 200);
    assert.equal((await call(`/monthly-outcomes/${month}/submit`, 's1@x.example', send('POST'))).status, 200);
    const { _id } = await db.collection('monthlyOutcomes').findOne({ studentId });

    for (const reviewer of ['sup@x.example', 'boss@x.example']) {
      for (const path of [`/supervisor/reports/${_id}`, `/supervisor/students/${studentId}/reports`]) {
        const res = await call(path, reviewer);
        assert.equal(res.status, 200);
        const report = res.body.outcome ?? res.body.reports[0];
        assert.equal(report.derivedValues.quran_study_ayat, 7);
        assert.equal(report.snapshot.dailyReportsCount, 1);
        assert.ok(!JSON.stringify(res.body).includes('dailyValuesSummary'), `${path} sent daily entries to ${reviewer}`);
        assert.ok(!JSON.stringify(res.body).includes(today + '":'), `${path} sent a day's values to ${reviewer}`);
      }
    }
    const own = await call(`/monthly-outcomes/${month}`, 's1@x.example');
    assert.equal(own.body.snapshot.dailyValuesSummary[today].quran_study_ayat, 7);
  });

  test('each rate limiter keeps its own count', async () => {
    clearRateLimits();
    const run = async (limiter: any) => {
      let status = 200;
      const res: any = { setHeader() {}, status: (s: number) => ((status = s), { json() {} }) };
      await limiter({ ip: '1.2.3.4' }, res, () => {});
      return status;
    };
    const general = createRateLimiter({ name: 'a', windowMs: 60000, max: 100, skipInTest: false });
    const strict = createRateLimiter({ name: 'b', windowMs: 60000, max: 2, skipInTest: false });
    for (let i = 0; i < 20; i++) await run(general);
    assert.equal(await run(strict), 200);
    assert.equal(await run(strict), 200);
    assert.equal(await run(strict), 429);
    clearRateLimits();
  });

  test('database errors are not described to the caller', async () => {
    await addMember('s@x.example', ['student']);
    const original = db.collection('advice').find;
    db.collection('advice').find = () => {
      throw new Error('connect ECONNREFUSED cluster0-secret-host');
    };
    const res = await call('/advice', 's@x.example');
    db.collection('advice').find = original;
    assert.equal(res.status, 500);
    assert.ok(!JSON.stringify(res.body).includes('secret-host'));
  });

  test('members: roles and suspension follow the rules', async () => {
    const adminId = await addMember('boss@x.example', ['org_admin']);
    const platformId = await addMember('root@x.example', ['platform_admin']);
    const studentId = await addMember('s@x.example', ['student']);

    const list = await call('/organization/users', 'boss@x.example');
    assert.equal(list.body.users.length, 3);
    assert.equal(list.body.users.find((u: any) => u.userId === studentId).name, 's');

    assert.equal((await call(`/organization/users/${studentId}`, 'boss@x.example', send('PATCH', { roles: ['platform_admin'] }))).status, 400);
    assert.equal((await call(`/organization/users/${platformId}`, 'boss@x.example', send('PATCH', { status: 'suspended' }))).status, 403);
    assert.equal((await call(`/organization/users/${adminId}`, 'boss@x.example', send('PATCH', { status: 'suspended' }))).status, 400);
    assert.equal((await call(`/organization/users/${adminId}`, 's@x.example', send('PATCH', { status: 'suspended' }))).status, 403);

    assert.equal((await call(`/organization/users/${studentId}`, 'boss@x.example', send('PATCH', { status: 'suspended' }))).status, 200);
    assert.equal((await call('/daily-reports/2026-10-01', 's@x.example')).status, 403);
  });

  test('assignments: validated, not duplicated, and can be ended', async () => {
    await addMember('boss@x.example', ['org_admin']);
    const studentId = await addMember('s@x.example', ['student']);
    const supervisorId = await addMember('sup@x.example', ['supervisor']);
    const assign = (body: unknown) => call('/organization/assignments', 'boss@x.example', send('POST', body));

    assert.equal((await assign({ studentId: supervisorId, supervisorId: studentId })).status, 400);
    const created = await assign({ studentId, supervisorId });
    assert.equal(created.status, 200);
    assert.equal((await assign({ studentId, supervisorId })).status, 409);
    assert.equal((await call(`/supervisor/students/${studentId}/reports`, 'sup@x.example')).status, 200);

    const ended = await call(`/organization/assignments/${created.body.assignment.id}`, 'boss@x.example', send('DELETE'));
    assert.equal(ended.status, 200);
    assert.equal((await call(`/supervisor/students/${studentId}/reports`, 'sup@x.example')).status, 403);
  });

  test('export contains only the caller\'s data; deletion removes it', async () => {
    const mine = await addMember('s@x.example', ['student']);
    const other = await addMember('o@x.example', ['student']);
    for (const studentId of [mine, other]) await db.collection('dailyReports').insertOne({ orgId: ORG, studentId, dateKey: '2026-10-01', values: {} });

    const exported = await call('/me/export', 's@x.example');
    assert.deepEqual(exported.body.dailyReports.map((r: any) => r.studentId), [mine]);

    assert.equal((await call('/me', 's@x.example', send('DELETE', {}))).status, 400);
    assert.equal((await call('/me', 's@x.example', send('DELETE', { confirm: 'DELETE' }))).status, 200);
    assert.equal(await db.collection('dailyReports').countDocuments({ studentId: mine }), 0);
    assert.equal(await db.collection('dailyReports').countDocuments({ studentId: other }), 1);
    assert.equal(await db.collection('users').countDocuments({ firebaseUid: 's@x.example' }), 0);
  });

  test('a deleted person\'s name and email leave the records that remain', async () => {
    const studentId = await addMember('s@x.example', ['student']);
    const supervisorId = await addMember('sup@x.example', ['supervisor']);
    await addMember('boss@x.example', ['org_admin']);
    await db.collection('supervisorAssignments').insertOne({ orgId: ORG, studentId, supervisorId, status: 'active' });
    for (const email of ['Leaving@x.example', 'staying@x.example']) {
      const res = await call('/organization/invitations', 'boss@x.example', send('POST', { email, role: 'supervisor' }));
      assert.equal(res.status, 200);
    }
    const leavingId = await addMember('leaving@x.example', ['supervisor']);
    await db.collection('supervisorAssignments').insertOne({ orgId: ORG, studentId, supervisorId: leavingId, status: 'active' });

    const advice = await call('/supervisor/advice', 'sup@x.example', send('POST', { studentId, targetType: 'general', body: 'Keep going' }));
    for (const who of ['leaving@x.example', 'sup@x.example']) {
      assert.equal((await call(`/advice/${advice.body.advice.id}/reply`, who, send('POST', { body: 'Well done' }))).status, 200);
    }
    const { insertedId } = await db.collection('monthlyOutcomes').insertOne({ orgId: ORG, studentId, monthKey: '2026-01', status: 'submitted', revision: 1 });
    assert.equal((await call(`/supervisor/reviews/${insertedId}`, 'leaving@x.example', send('POST', { action: 'acknowledge' }))).status, 200);

    assert.equal((await call('/me', 'leaving@x.example', send('DELETE', { confirm: 'DELETE' }))).status, 200);

    const thread = (await call('/advice', 's@x.example')).body.advice[0];
    assert.equal(thread.authorName, 'sup');
    assert.deepEqual(thread.replies.map((r: any) => [r.authorName, r.body]), [['Deleted user', 'Well done'], ['sup', 'Well done']]);
    for (const name of ['advice', 'monthlyOutcomes', 'notifications', 'auditEvents', 'invitations', 'users']) {
      assert.ok(!/leaving/i.test(JSON.stringify(await db.collection(name).find().toArray())), `${name} still names the person`);
    }
    const ownActions = await db.collection('auditEvents').find({ actorId: leavingId }).toArray();
    assert.ok(ownActions.length > 1);
    assert.ok(ownActions.every((e: any) => !e.ip && !e.userAgent), 'the log still holds the address or device of a deleted person');
    const log = await call('/organization/audit-events?action=invitation.created', 'boss@x.example');
    assert.deepEqual(log.body.events.map((e: any) => e.metadata.email).sort(), ['[deleted]', 'staying@x.example']);
  });

  test('the only administrator cannot delete their account', async () => {
    await addMember('boss@x.example', ['org_admin']);
    const res = await call('/me', 'boss@x.example', send('DELETE', { confirm: 'DELETE' }));
    assert.equal(res.body.code, 'LAST_ADMIN');
  });

  test('impossible, future and operator-shaped report input is refused', async () => {
    await addMember('s@x.example', ['student']);
    const save = (date: string, values: unknown) => call(`/daily-reports/${date}`, 's@x.example', send('PUT', { values }));
    assert.equal((await save('2026-02-31', {})).status, 400);
    assert.equal((await save('2099-01-01', {})).body.code, 'FUTURE_DATE');
    assert.equal((await save('2026-10-01', { 'a.$set': 1 })).status, 400);
    assert.equal((await save('2026-10-01', { quran_time: 10 })).status, 200);
    assert.equal((await call('/monthly-outcomes/2026-13/submit', 's@x.example', send('POST'))).status, 400);
  });

  test('a suspended member is told so, and a newcomer is not', async () => {
    await addMember('paused@x.example', ['student'], 'suspended');
    const paused = (await call('/me', 'paused@x.example')).body.user;
    assert.equal(paused.suspended, true);
    assert.deepEqual(paused.roles, []);
    assert.equal((await call('/me', 'new@x.example')).body.user.suspended, false);
  });

  test('one open invitation per email; cancelling or expiry allows another', async () => {
    await addMember('admin@x.example', ['org_admin']);
    const invite = () => call('/organization/invitations', 'admin@x.example', send('POST', { email: 'New@x.example', role: 'student' }));
    const first = await invite();
    assert.equal(first.status, 200);
    assert.equal((await invite()).body.code, 'ALREADY_INVITED');
    await call(`/organization/invitations/${first.body.invitation.id}`, 'admin@x.example', send('DELETE'));
    assert.equal((await invite()).status, 200);
    await db.collection('invitations').updateMany({ status: 'pending' }, { $set: { expiresAt: '2020-01-01T00:00:00.000Z' } });
    assert.equal((await invite()).status, 200);
  });

  test('the supervisor dashboard counts reviews by when they were made', async () => {
    const studentId = await addMember('s@x.example', ['student']);
    const supervisorId = await addMember('sup@x.example', ['supervisor']);
    await db.collection('supervisorAssignments').insertOne({ orgId: ORG, studentId, supervisorId, status: 'active' });
    const report = (monthKey: string, reviewedAt: string) =>
      db.collection('monthlyOutcomes').insertOne({ orgId: ORG, studentId, monthKey, status: 'acknowledged', reviewedAt });
    await report('2020-01', new Date().toISOString());
    await report('2020-02', '2020-03-01T00:00:00.000Z');
    const { summary } = (await call('/supervisor/dashboard', 'sup@x.example')).body;
    assert.equal(summary.acknowledgedThisMonthCount, 1);
  });

  test('a second device cannot replace a first save it has never seen', async () => {
    await addMember('s@x.example', ['student']);
    const day = (values: unknown) => call('/daily-reports/2026-10-01', 's@x.example', send('PUT', { values }));
    assert.equal((await day({ quran_study_ayat: 5 })).status, 200);
    assert.equal((await day({ quran_study_ayat: 1 })).body.code, 'CONFLICT');
    for (const [path, body] of [
      ['/monthly-plans/2026-10', { targets: { quran_study_ayat: 5 } }],
      ['/monthly-outcomes/2026-10', { reflections: { achievements: 'a' } }],
    ] as const) {
      assert.equal((await call(path, 's@x.example', send('PUT', body))).status, 200);
      assert.equal((await call(path, 's@x.example', send('PUT', body))).body.code, 'CONFLICT', path);
    }
  });

  test('a month that has not begun cannot be reported', async () => {
    await addMember('s@x.example', ['student']);
    const save = await call('/monthly-outcomes/2099-01', 's@x.example', send('PUT', { reflections: {} }));
    assert.equal(save.body.code, 'FUTURE_DATE');
    assert.equal((await call('/monthly-outcomes/2099-01/submit', 's@x.example', send('POST'))).body.code, 'FUTURE_DATE');
  });

  test('the activity log keeps the month readable and filters by days in Bangladesh', async () => {
    await addMember('boss@x.example', ['org_admin']);
    await addMember('s@x.example', ['student']);
    await call('/monthly-outcomes/2026-01/submit', 's@x.example', send('POST'));
    const log = await call('/organization/audit-events?action=report.submitted', 'boss@x.example');
    assert.equal(log.body.events[0].metadata.monthKey, '2026-01');

    // 1:30 at night on 5 March in Dhaka
    await db.collection('auditEvents').insertOne({ orgId: ORG, action: 'night', time: '2026-03-04T19:30:00.000Z' });
    const on = async (day: string) =>
      (await call(`/organization/audit-events?action=night&from=${day}&to=${day}`, 'boss@x.example')).body.total;
    assert.equal(await on('2026-03-05'), 1);
    assert.equal(await on('2026-03-04'), 0);
  });

  test('a supervisor who is no longer assigned cannot write to the student', async () => {
    const studentId = await addMember('s@x.example', ['student']);
    const supervisorId = await addMember('sup@x.example', ['supervisor']);
    const { insertedId } = await db.collection('supervisorAssignments').insertOne({ orgId: ORG, studentId, supervisorId, status: 'active' });
    const { body } = await call('/supervisor/advice', 'sup@x.example', send('POST', { studentId, targetType: 'general', body: 'Keep going' }));
    const reply = () => call(`/advice/${body.advice.id}/reply`, 'sup@x.example', send('POST', { body: 'More' }));
    assert.equal((await reply()).status, 200);
    await db.collection('supervisorAssignments').updateOne({ _id: insertedId }, { $set: { status: 'ended' } });
    assert.equal((await reply()).status, 403);

    // Nor does the student's answer reach them
    assert.equal((await call(`/advice/${body.advice.id}/reply`, 's@x.example', send('POST', { body: 'Something private' }))).status, 200);
    assert.ok(!JSON.stringify(await db.collection('notifications').find({ recipientId: supervisorId }).toArray()).includes('private'));
  });

  test('an administrator cannot look up the name of someone in another organization', async () => {
    await addMember('boss@x.example', ['org_admin']);
    const { insertedId } = await db.collection('users').insertOne({ email: 'far@y.example', name: 'Faraway', status: 'active' });
    const res = await call(`/supervisor/students/${insertedId}/reports`, 'boss@x.example');
    assert.equal(res.status, 403);
    assert.ok(!JSON.stringify(res.body).includes('Faraway'));
  });

  test('supervisors do not receive a student\'s phone number, address or other profile details', async () => {
    const studentId = await addMember('s@x.example', ['student']);
    const supervisorId = await addMember('sup@x.example', ['supervisor']);
    await db.collection('users').updateOne({ email: 's@x.example' }, { $set: { profile: { contactNumber: '01700-secret' } } });
    await db.collection('supervisorAssignments').insertOne({ orgId: ORG, studentId, supervisorId, status: 'active' });
    const { insertedId } = await db.collection('monthlyOutcomes').insertOne({ orgId: ORG, studentId, monthKey: '2026-01', status: 'submitted' });
    for (const path of ['/supervisor/students', `/supervisor/reports/${insertedId}`]) {
      const res = await call(path, 'sup@x.example');
      assert.equal(res.status, 200);
      assert.ok(!JSON.stringify(res.body).includes('01700-secret'), path);
    }
  });

  test('a shared plan reaches the supervisor; a draft does not', async () => {
    const studentId = await addMember('s@x.example', ['student']);
    const supervisorId = await addMember('sup@x.example', ['supervisor']);
    await db.collection('supervisorAssignments').insertOne({ orgId: ORG, studentId, supervisorId, status: 'active' });
    for (const month of ['2026-10', '2026-11']) {
      await call(`/monthly-plans/${month}`, 's@x.example', send('PUT', { targets: { quran_study_ayat: 50 }, notes: 'n' }));
    }
    assert.equal((await call('/monthly-plans/2026-10/share', 's@x.example', send('POST'))).status, 200);
    const { plans } = (await call(`/supervisor/students/${studentId}/reports`, 'sup@x.example')).body;
    assert.deepEqual(plans.map((p: any) => [p.monthKey, p.targets.quran_study_ayat, p.notes]), [['2026-10', 50, 'n']]);
    const inbox = (await call('/notifications', 'sup@x.example')).body.notifications;
    assert.deepEqual(inbox.map((n: any) => [n.type, n.link]), [['plan_shared', `/supervisor/students/${studentId}/reports`]]);
  });
});
