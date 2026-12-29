import { Router, Response } from 'express';
import { ObjectId } from 'mongodb';
import { AuthenticatedRequest, deleteIdentity } from '../middleware/auth.js';
import { getDb } from '../db/mongo.js';
import { sendRouteError } from '../lib/http.js';
import { logAuditEvent } from '../services/audit.js';
import { sensitiveOpsLimiter } from '../middleware/rateLimiter.js';
import { UpdateProfileInputSchema } from '@reportbd/shared';

export const meRouter = Router();

// GET /api/v1/me
meRouter.get('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const db = await getDb();
    const userRecord = await db.collection('users').findOne({ _id: new ObjectId(user.userId) });

    if (!userRecord) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'User profile not found' });
      return;
    }

    // Suspended members have no active membership either, but need a different answer than newcomers
    const suspended =
      !user.orgId && Boolean(await db.collection('memberships').findOne({ userId: user.userId, status: 'suspended' }));

    res.json({
      user: {
        id: userRecord._id.toString(),
        firebaseUid: userRecord.firebaseUid,
        email: userRecord.email,
        name: userRecord.name,
        photoUrl: userRecord.photoUrl,
        status: userRecord.status,
        profile: userRecord.profile || {},
        roles: user.roles,
        permissions: user.permissions || [],
        orgId: user.orgId,
        suspended,
        emailVerified: Boolean(req.emailVerified),
      },
    });
  } catch (err) {
    sendRouteError(res, err, 'SERVER_ERROR');
  }
});

// GET /api/v1/me/memberships — List all organization memberships for the current user
meRouter.get('/memberships', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const db = await getDb();

    const memberships = await db
      .collection('memberships')
      .find({ userId: user.userId, status: 'active' })
      .toArray();

    const orgIds = memberships.map((m) => m.orgId);
    const orgs = await db
      .collection('organizations')
      .find({
        $or: [{ id: { $in: orgIds } }, { slug: { $in: orgIds } }],
      })
      .toArray();

    const orgMap: Record<string, any> = {};
    for (const o of orgs) {
      orgMap[o.id || o.slug] = o;
    }

    res.json({
      memberships: memberships.map((m) => ({
        id: m._id.toString(),
        orgId: m.orgId,
        roles: m.roles,
        branchId: m.branchId,
        status: m.status,
        joinedAt: m.joinedAt,
        organization: {
          id: m.orgId,
          nameBn: orgMap[m.orgId]?.nameBn || 'শাখা',
          nameEn: orgMap[m.orgId]?.nameEn || 'Organization',
        },
      })),
    });
  } catch (err: any) {
    sendRouteError(res, err, 'FETCH_FAILED');
  }
});

// PATCH /api/v1/me
meRouter.patch('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const payload = UpdateProfileInputSchema.parse(req.body);
    const db = await getDb();

    const updateDoc: Record<string, any> = {
      name: payload.name,
      updatedAt: new Date().toISOString(),
    };
    if (payload.photoUrl !== undefined) updateDoc.photoUrl = payload.photoUrl;
    if (payload.profile !== undefined) updateDoc.profile = payload.profile;

    await db.collection('users').updateOne(
      { _id: new ObjectId(user.userId) },
      { $set: updateDoc }
    );

    res.json({ success: true, message: 'Profile updated successfully' });
  } catch (err: any) {
    sendRouteError(res, err, 'UPDATE_FAILED');
  }
});

// GET /api/v1/me/export — Everything stored about the signed-in person
meRouter.get('/export', sensitiveOpsLimiter, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { userId } = req.user!;
    const db = await getDb();
    const mine = (name: string, field = 'studentId') => db.collection(name).find({ [field]: userId }).toArray();

    const [profile, memberships, dailyReports, dailyReportRevisions, monthlyPlans, monthlyOutcomes, advice, notifications] =
      await Promise.all([
        db.collection('users').findOne({ _id: new ObjectId(userId) }),
        mine('memberships', 'userId'),
        mine('dailyReports'),
        mine('dailyReportRevisions'),
        mine('monthlyPlans'),
        mine('monthlyOutcomes'),
        mine('advice'),
        mine('notifications', 'recipientId'),
      ]);

    res.setHeader('Content-Disposition', 'attachment; filename="bps-report-data.json"');
    res.json({
      exportedAt: new Date().toISOString(),
      profile,
      memberships,
      dailyReports,
      dailyReportRevisions,
      monthlyPlans,
      monthlyOutcomes,
      advice,
      notifications,
    });
  } catch (err: any) {
    sendRouteError(res, err, 'EXPORT_FAILED');
  }
});

// DELETE /api/v1/me — Permanently delete the signed-in person's account and reports
meRouter.delete('/', sensitiveOpsLimiter, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    if (req.body?.confirm !== 'DELETE') {
      res.status(400).json({ code: 'CONFIRMATION_REQUIRED', message: 'Send confirm: "DELETE" to delete this account.' });
      return;
    }
    const db = await getDb();

    // An organization must never be left without anyone who can manage it
    const adminRoles = ['org_admin', 'platform_admin'];
    const memberships = await db.collection('memberships').find({ userId: user.userId, status: 'active' }).toArray();
    for (const membership of memberships) {
      if (!(membership.roles || []).some((r: string) => adminRoles.includes(r))) continue;
      const members = await db.collection('memberships').find({ orgId: membership.orgId, status: 'active' }).toArray();
      const hasOtherAdmin = members.some(
        (m: any) => m.userId !== user.userId && (m.roles || []).some((r: string) => adminRoles.includes(r))
      );
      if (!hasOtherAdmin) {
        res.status(409).json({
          code: 'LAST_ADMIN',
          message: 'You are the only administrator. Make someone else an administrator before deleting your account.',
        });
        return;
      }
    }

    // Reports first and the user record last, so a failure part-way can be retried
    for (const name of ['dailyReports', 'dailyReportRevisions', 'monthlyPlans', 'monthlyOutcomes', 'advice']) {
      await db.collection(name).deleteMany({ studentId: user.userId });
    }
    await db.collection('notifications').deleteMany({ recipientId: user.userId });
    await db.collection('supervisorAssignments').deleteMany({ studentId: user.userId });
    await db.collection('supervisorAssignments').deleteMany({ supervisorId: user.userId });
    await db.collection('invitations').deleteMany({ email: user.email.toLowerCase() });
    // Advice given to other people belongs to them, but no longer carries this name
    await db.collection('advice').updateMany({ authorId: user.userId }, { $set: { authorName: 'Deleted user' } });
    await db.collection('memberships').deleteMany({ userId: user.userId });
    await deleteIdentity(user.firebaseUid);
    await db.collection('users').deleteOne({ _id: new ObjectId(user.userId) });

    await logAuditEvent(db, {
      orgId: user.orgId || 'none',
      actorId: user.userId,
      actorRole: user.roles[0],
      action: 'account.deleted',
      entityType: 'user',
      entityId: user.userId,
    });

    res.json({ success: true });
  } catch (err: any) {
    sendRouteError(res, err, 'ACCOUNT_DELETION_FAILED');
  }
});
