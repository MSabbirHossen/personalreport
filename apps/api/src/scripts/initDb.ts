import { connectToDatabase } from '../db/mongo.js';

export async function initializeDatabase() {
  console.log('Creating indexes and the default organization');
  const { db } = await connectToDatabase();

  try {
    await db.collection('users').createIndex({ firebaseUid: 1 }, { unique: true });
    await db.collection('users').createIndex({ email: 1 });

    await db.collection('memberships').createIndex({ orgId: 1, userId: 1 }, { unique: true });
    await db.collection('memberships').createIndex({ orgId: 1, roles: 1 });
    await db.collection('memberships').createIndex({ userId: 1, status: 1 });

    await db.collection('dailyReports').createIndex(
      { orgId: 1, studentId: 1, dateKey: 1 },
      { unique: true }
    );
    await db.collection('dailyReports').createIndex({ orgId: 1, studentId: 1, dateKey: -1 });

    await db.collection('dailyReportRevisions').createIndex({ orgId: 1, studentId: 1, dateKey: 1, timestamp: -1 });

    await db.collection('monthlyPlans').createIndex(
      { orgId: 1, studentId: 1, monthKey: 1 },
      { unique: true }
    );

    await db.collection('monthlyOutcomes').createIndex(
      { orgId: 1, studentId: 1, monthKey: 1 },
      { unique: true }
    );

    await db.collection('monthlyOutcomes').createIndex({ orgId: 1, status: 1, submittedAt: -1 });

    await db.collection('supervisorAssignments').createIndex({
      orgId: 1,
      supervisorId: 1,
      status: 1,
    });
    await db.collection('supervisorAssignments').createIndex({
      orgId: 1,
      studentId: 1,
      status: 1,
    });

    // One active assignment per student-supervisor pair
    await db.collection('supervisorAssignments').createIndex(
      { orgId: 1, studentId: 1, supervisorId: 1 },
      { unique: true, partialFilterExpression: { status: 'active' } }
    );

    // Shared rate-limit counters remove themselves once their window has passed
    await db.collection('rateLimits').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 60 });

    await db.collection('advice').createIndex({ orgId: 1, studentId: 1, createdAt: -1 });

    await db.collection('invitations').createIndex({ token: 1 }, { unique: true });
    await db.collection('invitations').createIndex({ orgId: 1, email: 1, status: 1 });
    await db.collection('invitations').createIndex({ expiresAt: 1 });

    await db.collection('notifications').createIndex({ orgId: 1, recipientId: 1, isRead: 1, createdAt: -1 });
    await db.collection('notifications').createIndex(
      { orgId: 1, recipientId: 1, idempotencyKey: 1 },
      { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
    );

    await db.collection('auditEvents').createIndex({ orgId: 1, time: -1 });
    await db.collection('auditEvents').createIndex({ orgId: 1, action: 1, time: -1 });
    await db.collection('auditEvents').createIndex({ orgId: 1, entityType: 1, entityId: 1, time: -1 });
    await db.collection('auditEvents').createIndex({ orgId: 1, actorId: 1, time: -1 });

    await db.collection('organizations').updateOne(
      { slug: 'default-org' },
      {
        $set: {
          nameBn: 'বাংলাদেশ কেন্দ্রীয় শাখা',
          nameEn: 'Bangladesh Central Branch',
          slug: 'default-org',
          timezone: 'Asia/Dhaka',
          status: 'active',
          updatedAt: new Date().toISOString(),
        },
        $setOnInsert: {
          id: 'org_default',
          createdAt: new Date().toISOString(),
        },
      },
      { upsert: true }
    );

    console.log('Done');
  } catch (error) {
    console.error('The database could not be set up:', error);
    throw error;
  }
}

// Allow direct execution: tsx src/scripts/initDb.ts
if (process.argv[1]?.includes('initDb')) {
  initializeDatabase()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}
