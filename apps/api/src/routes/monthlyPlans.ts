import { Router, Response } from 'express';
import { AuthenticatedRequest, requirePermission } from '../middleware/auth.js';
import { getDb } from '../db/mongo.js';
import { sendRouteError } from '../lib/http.js';
import { SaveMonthlyPlanInputSchema, PERMISSIONS } from '@reportbd/shared';
import { auditActor, logAuditEvent } from '../services/audit.js';
import { nextRevision, refuseOutdated, saveRevision, sendConflict } from '../services/revisions.js';
import { notifySupervisors } from '../services/notifications.js';

export const monthlyPlansRouter = Router();

// GET /api/v1/monthly-plans/:month
monthlyPlansRouter.get('/:month', requirePermission(PERMISSIONS.MONTHLY_PLAN_READ_OWN), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const month = req.params.month as string;
    if (!/^\d{4}-\d{2}$/.test(month)) {
      res.status(400).json({ code: 'INVALID_MONTH', message: 'Month format must be YYYY-MM' });
      return;
    }

    const user = req.user!;
    const db = await getDb();

    const plan = await db.collection('monthlyPlans').findOne({
      orgId: user.orgId!,
      studentId: user.userId,
      monthKey: month,
    });

    if (!plan) {
      res.json({
        monthKey: month,
        targets: {},
        status: 'draft',
        revision: 0,
      });
      return;
    }

    res.json({
      monthKey: plan.monthKey,
      targets: plan.targets,
      notes: plan.notes,
      status: plan.status,
      revision: plan.revision,
      sharedAt: plan.sharedAt,
      updatedAt: plan.updatedAt,
    });
  } catch (err: any) {
    sendRouteError(res, err, 'FETCH_FAILED');
  }
});

// PUT /api/v1/monthly-plans/:month
monthlyPlansRouter.put('/:month', requirePermission(PERMISSIONS.MONTHLY_PLAN_WRITE_OWN), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const month = req.params.month as string;
    const body = SaveMonthlyPlanInputSchema.parse({ ...req.body, monthKey: month });
    const user = req.user!;
    const db = await getDb();
    const now = new Date().toISOString();

    const key = { orgId: user.orgId!, studentId: user.userId, monthKey: month };
    const existing = await db.collection('monthlyPlans').findOne(key);
    if (refuseOutdated(existing, body.revision, res)) return;

    const planDoc = {
      ...key,
      targets: body.targets,
      notes: body.notes,
      status: existing?.status || 'draft',
      revision: nextRevision(existing),
      updatedAt: now,
    };
    if (!(await saveRevision(db.collection('monthlyPlans'), key, existing, planDoc))) {
      sendConflict(res);
      return;
    }

    res.json({ success: true, plan: planDoc });
  } catch (err: any) {
    sendRouteError(res, err, 'SAVE_FAILED');
  }
});

// POST /api/v1/monthly-plans/:month/share
monthlyPlansRouter.post('/:month/share', requirePermission(PERMISSIONS.MONTHLY_PLAN_SHARE_OWN), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const month = req.params.month as string;
    const user = req.user!;
    const db = await getDb();
    const now = new Date().toISOString();

    const key = { orgId: user.orgId!, studentId: user.userId, monthKey: month };
    const plan = await db.collection('monthlyPlans').findOne(key);
    if (!plan) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Monthly plan draft not found' });
      return;
    }
    await db.collection('monthlyPlans').updateOne(key, { $set: { status: 'shared', sharedAt: now, updatedAt: now } });

    await notifySupervisors(db, user, {
      type: 'plan_shared',
      title: 'নতুন মাসিক পরিকল্পনা',
      message: `${user.name} ${month} মাসের পরিকল্পনা শেয়ার করেছেন।`,
      targetType: 'plan',
      targetId: month,
      idempotencyKey: `plan_${user.userId}_${month}_shared_${plan.revision}`,
    });

    await logAuditEvent(db, {
      ...auditActor(req),
      action: 'plan.shared',
      entityType: 'monthlyPlan',
      entityId: `${user.userId}_${month}`,
      metadata: { monthKey: month },
    });

    res.json({ success: true, message: 'Plan shared with supervisor' });
  } catch (err: any) {
    sendRouteError(res, err, 'SHARE_FAILED');
  }
});
