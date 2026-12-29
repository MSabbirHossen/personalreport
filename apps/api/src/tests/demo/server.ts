/**
 * The API with made-up data kept in memory: no MongoDB, no Firebase, nothing saved.
 * Started by `npm run dev:demo`. It lives under tests so it is never part of a build.
 */
// Set before anything reads .env, so real credentials cannot be used by accident
process.env.NODE_ENV = 'development';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:1/demo';
process.env.FIREBASE_PRIVATE_KEY = '';

const { app } = await import('../../app.js');
const { setCustomTokenVerifier } = await import('../../middleware/auth.js');
const { setTestDb } = await import('../../db/mongo.js');
const { todayKey } = await import('../../lib/dates.js');
const { FakeDb } = await import('../helpers/fakeDb.js');

const ORG = 'org_default';
const now = new Date().toISOString();
const db = new FakeDb();
setTestDb(db as any);

const PEOPLE = {
  student: { name: 'রাফি আহমেদ', roles: ['student'] },
  supervisor: { name: 'তানভীর হাসান', roles: ['supervisor'] },
  org_admin: { name: 'মাহমুদ আলী', roles: ['org_admin'] },
};
const emailOf = (role: string) => `${role}@demo.test`;

setCustomTokenVerifier(async (token) => {
  const role = token.replace(/^demo-/, '') as keyof typeof PEOPLE;
  const person = PEOPLE[role];
  if (!token.startsWith('demo-') || !person) throw new Error('Unknown demo account');
  return { uid: token, email: emailOf(role), name: person.name, emailVerified: true };
});

await db.collection('organizations').insertOne({ id: ORG, nameBn: 'ডেমো শাখা', nameEn: 'Demo Branch' });
const ids: Record<string, string> = {};
for (const [role, person] of Object.entries(PEOPLE)) {
  const { insertedId } = await db.collection('users').insertOne({
    firebaseUid: `demo-${role}`,
    email: emailOf(role),
    name: person.name,
    status: 'active',
    profile: {},
  });
  ids[role] = insertedId.toString();
  await db.collection('memberships').insertOne({ orgId: ORG, userId: ids[role], roles: person.roles, status: 'active', joinedAt: now });
}
const student = { orgId: ORG, studentId: ids.student };
await db.collection('supervisorAssignments').insertOne({ ...student, supervisorId: ids.supervisor, status: 'active', createdAt: now });

const today = todayKey();
const daysAgo = (days: number) => new Date(Date.parse(`${today}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);
for (let i = 1; i <= 60; i++) {
  if (i % 6 === 4) continue; // Some days are missed, as in real life
  await db.collection('dailyReports').insertOne({
    ...student,
    dateKey: daysAgo(i),
    values: {
      quran_study_ayat: 5 + (i % 7),
      quran_recitation_minutes: 20,
      hadith_study_count: 2,
      salah_jamaat_count: 3 + (i % 3),
      islamic_book_pages: 10,
      academic_study_minutes: 150 + i,
      ...(i % 3 ? { class_total_count: 4, class_attended_count: 3, contact_general_students: 2, routine_sleep_hours: 6.5 } : {}),
    },
    revision: 1,
    status: 'saved',
    updatedAt: `${daysAgo(i)}T15:00:00.000Z`,
  });
}

const thisMonth = today.slice(0, 7);
const lastMonth = daysAgo(Number(today.slice(8))).slice(0, 7);
const targets = { quran_study_ayat: 200, salah_jamaat_count: 150, academic_study_minutes: 6000, islamic_book_pages: 300 };
for (const monthKey of [thisMonth, lastMonth]) {
  await db.collection('monthlyPlans').insertOne({ ...student, monthKey, targets, notes: '', status: 'shared', revision: 1 });
}
await db.collection('monthlyOutcomes').insertOne({
  ...student,
  monthKey: lastMonth,
  status: 'submitted',
  derivedValues: { quran_study_ayat: 180, salah_jamaat_count: 120, academic_study_minutes: 5400, islamic_book_pages: 310 },
  reflections: { achievements: 'নিয়মিত কুরআন অধ্যয়ন করতে পেরেছি।', challenges: 'পরীক্ষার কারণে কিছু ক্লাস বাদ গেছে।' },
  submittedAt: now,
  revision: 1,
});
await db.collection('advice').insertOne({
  ...student,
  authorId: ids.supervisor,
  authorName: PEOPLE.supervisor.name,
  targetType: 'general',
  body: 'পড়াশোনার সময়টা সকালে রাখার চেষ্টা করো।',
  isAcknowledged: false,
  replies: [],
  createdAt: now,
});

const port = Number(process.env.PORT) || 4000;
app
  .listen(port, '127.0.0.1', () => console.log(`Demo API on port ${port}. Changes are lost when it stops.`))
  .on('error', (err: NodeJS.ErrnoException) => {
    console.error(err.code === 'EADDRINUSE' ? `Port ${port} is in use. Stop the other server first.` : err.message);
    process.exit(1);
  });
