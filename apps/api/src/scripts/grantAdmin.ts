import { connectToDatabase, closeDatabase } from '../db/mongo.js';

/**
 * Makes one existing person an administrator. Run by someone who already holds
 * the database credentials, after that person has signed in once:
 *
 *   npm run admin:grant -w apps/api -- person@example.org
 */
async function grantAdmin(emailArg: string | undefined): Promise<void> {
  const email = emailArg?.trim().toLowerCase();
  if (!email || !email.includes('@')) {
    throw new Error('Usage: npm run admin:grant -w apps/api -- person@example.org');
  }

  const { db } = await connectToDatabase();
  const matches = await db
    .collection('users')
    .find({ email })
    .collation({ locale: 'en', strength: 2 })
    .toArray();
  if (matches.length === 0) throw new Error('No account has this email. Sign in to the app once, then run this again.');
  if (matches.length > 1) throw new Error('More than one account has this email. Remove the duplicate first.');

  const userId = matches[0]._id.toString();
  const now = new Date().toISOString();
  const roles = ['student', 'supervisor', 'org_admin', 'platform_admin'];
  await db.collection('memberships').updateOne(
    { orgId: 'org_default', userId },
    { $set: { roles, status: 'active', updatedAt: now }, $setOnInsert: { joinedAt: now, createdAt: now } },
    { upsert: true }
  );
  await db.collection('auditEvents').insertOne({
    orgId: 'org_default',
    actorId: 'system:grant-admin',
    action: 'member.admin_granted',
    entityType: 'user',
    entityId: userId,
    time: now,
    timestamp: now,
    metadata: { roles },
  });
  console.log('Done. This account is now an administrator. Reload the app to see the admin pages.');
}

grantAdmin(process.argv[2])
  .then(() => closeDatabase())
  .catch(async (err) => {
    console.error(err.message);
    await closeDatabase();
    process.exit(1);
  });
