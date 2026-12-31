import { Router, Response } from 'express';
import { AuthenticatedRequest, requirePermission } from '../middleware/auth.js';
import { getDb } from '../db/mongo.js';
import { sendRouteError } from '../lib/http.js';
import { currentMonthKey } from '../lib/dates.js';
import {
  SaveMonthlyOutcomeInputSchema,
  MonthKeySchema,
  PERMISSIONS,
} from '@reportbd/shared';
import { loadMonth } from '../services/monthTotals.js';
import { nextRevision, refuseOutdated, saveRevision, sendConflict } from '../services/revisions.js';
import { notifySupervisors } from '../services/notifications.js';
import { auditActor, logAuditEvent } from '../services/audit.js';

export const monthlyOutcomesRouter = Router();

/** Out of the student's hands until the supervisor returns it. */
const SUBMITTED = ['submitted', 'in_review', 'acknowledged'];

function refuseFutureMonth(month: string, res: Response): boolean {
  if (month <= currentMonthKey()) return false;
  res.status(400).json({ code: 'FUTURE_DATE', message: 'A month that has not begun cannot be reported.' });
  return true;
}

// GET /api/v1/monthly-outcomes/:month
monthlyOutcomesRouter.get('/:month', requirePermission(PERMISSIONS.MONTHLY_OUTCOME_READ_OWN), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const month = req.params.month as string;
    if (!/^\d{4}-\d{2}$/.test(month)) {
      res.status(400).json({ code: 'INVALID_MONTH', message: 'Month format must be YYYY-MM' });
      return;
    }

    const user = req.user!;
    const db = await getDb();

    const key = { orgId: user.orgId!, studentId: user.userId, monthKey: month };
    const [{ totals }, plan, outcome] = await Promise.all([
      loadMonth(db, user.orgId!, user.userId, month),
      db.collection('monthlyPlans').findOne(key),
      db.collection('monthlyOutcomes').findOne(key),
    ]);

    // Once submitted, the totals are the ones the supervisor sees, not today's
    const derivedValues = (SUBMITTED.includes(outcome?.status) && outcome?.snapshot?.derivedValues) || totals;

    res.json({
      monthKey: month,
      derivedValues,
      manualValues: outcome?.manualValues || {},
      reflections: outcome?.reflections || {},
      status: outcome?.status || 'draft',
      targets: plan?.targets || {},
      isStale: Boolean(outcome?.isStale),
      staleReason: outcome?.staleReason || null,
      staleAt: outcome?.staleAt || null,
      snapshot: outcome?.snapshot || null,
      submittedAt: outcome?.submittedAt || null,
      reviewedAt: outcome?.reviewedAt || null,
      reviewedBy: outcome?.reviewedBy || null,
      revision: outcome?.revision || 0,
    });
  } catch (err: any) {
    sendRouteError(res, err, 'FETCH_FAILED');
  }
});

// PUT /api/v1/monthly-outcomes/:month
monthlyOutcomesRouter.put('/:month', requirePermission(PERMISSIONS.MONTHLY_OUTCOME_WRITE_OWN), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const month = req.params.month as string;
    const body = SaveMonthlyOutcomeInputSchema.parse({ ...req.body, monthKey: month });
    if (refuseFutureMonth(month, res)) return;
    const user = req.user!;
    const db = await getDb();
    const now = new Date().toISOString();

    const key = { orgId: user.orgId!, studentId: user.userId, monthKey: month };
    const existing = await db.collection('monthlyOutcomes').findOne(key);

    if (SUBMITTED.includes(existing?.status)) {
      res.status(400).json({
        code: 'IMMUTABLE_OUTCOME',
        message: 'A submitted report can only be changed after your supervisor returns it.',
      });
      return;
    }
    if (refuseOutdated(existing, body.revision, res)) return;

    const outcomeDoc = {
      ...key,
      manualValues: Object.keys(body.manualValues ?? {}).length > 0 ? body.manualValues : (existing?.manualValues ?? {}),
      reflections: body.reflections ?? existing?.reflections ?? {},
      status: existing?.status || 'draft',
      revision: nextRevision(existing),
      updatedAt: now,
    };
    if (!(await saveRevision(db.collection('monthlyOutcomes'), key, existing, outcomeDoc))) {
      sendConflict(res);
      return;
    }

    res.json({ success: true, outcome: outcomeDoc });
  } catch (err: any) {
    sendRouteError(res, err, 'SAVE_FAILED');
  }
});

// POST /api/v1/monthly-outcomes/:month/submit
monthlyOutcomesRouter.post('/:month/submit', requirePermission(PERMISSIONS.MONTHLY_OUTCOME_SUBMIT_OWN), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const month = MonthKeySchema.parse(req.params.month);
    if (refuseFutureMonth(month, res)) return;
    const user = req.user!;
    const db = await getDb();
    const now = new Date().toISOString();

    const key = { orgId: user.orgId!, studentId: user.userId, monthKey: month };
    const existing = await db.collection('monthlyOutcomes').findOne(key);

    if (SUBMITTED.includes(existing?.status)) {
      res.status(400).json({ code: 'INVALID_STATE_TRANSITION', message: 'Report is already submitted or reviewed.' });
      return;
    }

    const { days, valuesByDate, totals } = await loadMonth(db, user.orgId!, user.userId, month);
    const snapshot = {
      calculatedAt: now,
      templateVersionId: 'default_v1',
      derivedValues: totals,
      dailyReportsCount: days.length,
      dailyValuesSummary: valuesByDate,
    };
    const revision = nextRevision(existing);

    // Matching the revision we read stops a double submit from overwriting a review
    const submitResult = await db.collection('monthlyOutcomes').updateOne(
      { ...key, ...(existing ? { revision: existing.revision } : {}) },
      {
        $set: {
          derivedValues: totals,
          snapshot,
          status: 'submitted',
          isStale: false,
          staleReason: null,
          staleAt: null,
          submittedAt: now,
          revision,
          updatedAt: now,
        },
        $setOnInsert: {
          manualValues: existing?.manualValues || {},
          reflections: existing?.reflections || {},
          createdAt: now,
        },
      },
      { upsert: !existing }
    );
    if (existing && submitResult.matchedCount === 0) {
      sendConflict(res);
      return;
    }

    await notifySupervisors(db, user, {
      type: 'report_submitted',
      title: 'নতুন রিপোর্ট জমা হয়েছে',
      message: `${user.name} ${month} মাসের রিপোর্ট পর্যালোচনার জন্য জমা দিয়েছেন।`,
      targetType: 'outcome',
      targetId: month,
      idempotencyKey: `outcome_${user.userId}_${month}_submitted_${revision}`,
    });

    await logAuditEvent(db, {
      ...auditActor(req),
      action: 'report.submitted',
      entityType: 'monthlyOutcome',
      entityId: `${user.userId}_${month}`,
      metadata: {
        monthKey: month,
        dailyReportsCount: days.length,
        revision,
      },
    });

    res.json({
      success: true,
      message: 'Monthly report submitted for supervisor review.',
      snapshot,
    });
  } catch (err: any) {
    sendRouteError(res, err, 'SUBMISSION_FAILED');
  }
});
