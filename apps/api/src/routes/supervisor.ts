import { Router, Response } from 'express';
import { Db } from 'mongodb';
import { AuthenticatedRequest, requirePermission, requireAnyPermission } from '../middleware/auth.js';
import { getDb } from '../db/mongo.js';
import { parseObjectId, sendRouteError } from '../lib/http.js';
import {
  ReviewOutcomeInputSchema,
  CreateAdviceInputSchema,
  SupervisorQueueQuerySchema,
  PERMISSIONS,
  UserAuthContext,
} from '@reportbd/shared';
import { currentMonthStart } from '../lib/dates.js';
import { notify } from '../services/notifications.js';
import { auditActor, logAuditEvent } from '../services/audit.js';
import { canSuperviseStudent, isOrgAdmin } from '../services/studentAccess.js';
import { loadUsers } from '../services/people.js';
import { sensitiveOpsLimiter } from '../middleware/rateLimiter.js';

export const supervisorRouter = Router();

// Enforce supervisor permissions
supervisorRouter.use(
  requireAnyPermission([
    PERMISSIONS.SUPERVISOR_DASHBOARD_READ,
    PERMISSIONS.SUPERVISOR_QUEUE_READ,
    PERMISSIONS.SUPERVISOR_STUDENTS_READ,
    PERMISSIONS.SUPERVISOR_REPORT_READ,
    PERMISSIONS.SUPERVISOR_REVIEW_SUBMIT,
    PERMISSIONS.SUPERVISOR_ADVICE_CREATE,
  ])
);

/** Limits a query to the students this person may see: null for administrators, who see everyone. */
async function visibleStudentIds(db: Db, user: UserAuthContext): Promise<string[] | null> {
  if (isOrgAdmin(user)) return null;
  const assignments = await db
    .collection('supervisorAssignments')
    .find({ orgId: user.orgId, supervisorId: user.userId, status: 'active' })
    .toArray();
  return assignments.map((a) => a.studentId);
}

/** One line in the list of reports, with the student's name. */
async function toQueueItems(db: Db, reports: any[]) {
  const people = await loadUsers(db, reports.map((r) => r.studentId));
  return reports.map((r) => ({
    id: r._id.toString(),
    studentId: r.studentId,
    studentName: people[r.studentId]?.name || 'Unknown',
    studentEmail: people[r.studentId]?.email || '',
    monthKey: r.monthKey,
    status: r.status,
    submittedAt: r.submittedAt,
    reviewedAt: r.reviewedAt,
    isStale: Boolean(r.isStale),
    staleReason: r.staleReason || null,
    revision: r.revision || 1,
  }));
}

// The snapshot also holds every daily entry of the month. Those stay with the student.
function withoutDailyEntries(snapshot: any) {
  if (!snapshot) return null;
  const { dailyValuesSummary: _private, ...shared } = snapshot;
  return shared;
}

// GET /api/v1/supervisor/dashboard
supervisorRouter.get('/dashboard', requirePermission(PERMISSIONS.SUPERVISOR_DASHBOARD_READ), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const db = await getDb();

    const assigned = await visibleStudentIds(db, user);
    const scope: any = { orgId: user.orgId!, ...(assigned && { studentId: { $in: assigned } }) };
    const outcomes = db.collection('monthlyOutcomes');
    const pending = { ...scope, status: 'submitted' };
    // Whichever month the report is about
    const reviewedThisMonth = { ...scope, reviewedAt: { $gte: currentMonthStart() } };

    const [assignedStudentsCount, pendingReviewsCount, acknowledgedThisMonthCount, returnedThisMonthCount, recent] =
      await Promise.all([
        assigned?.length ?? db.collection('memberships').countDocuments({ orgId: user.orgId!, roles: 'student', status: 'active' }),
        outcomes.countDocuments(pending),
        outcomes.countDocuments({ ...reviewedThisMonth, status: 'acknowledged' }),
        outcomes.countDocuments({ ...reviewedThisMonth, status: 'returned' }),
        outcomes.find(pending).sort({ submittedAt: -1, updatedAt: -1 }).limit(10).toArray(),
      ]);
    const recentQueue = await toQueueItems(db, recent);

    res.json({
      summary: {
        assignedStudentsCount,
        pendingReviewsCount,
        acknowledgedThisMonthCount,
        returnedThisMonthCount,
        recentQueue,
      },
    });
  } catch (err: any) {
    sendRouteError(res, err, 'FETCH_FAILED');
  }
});

// GET /api/v1/supervisor/queue
supervisorRouter.get('/queue', requirePermission(PERMISSIONS.SUPERVISOR_QUEUE_READ), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const db = await getDb();
    const queryParams = SupervisorQueueQuerySchema.parse(req.query);

    const assigned = await visibleStudentIds(db, user);
    if (queryParams.studentId && assigned && !assigned.includes(queryParams.studentId)) {
      res.status(403).json({ code: 'FORBIDDEN', message: 'You are not assigned to this student.' });
      return;
    }

    // Drafts are private to the student until submitted
    const filter: any = { orgId: user.orgId!, status: { $ne: 'draft' }, ...(assigned && { studentId: { $in: assigned } }) };
    if (queryParams.studentId) filter.studentId = queryParams.studentId;

    if (queryParams.monthKey) {
      filter.monthKey = queryParams.monthKey;
    }

    if (queryParams.status && queryParams.status !== 'all') {
      filter.status = queryParams.status;
    }

    const total = await db.collection('monthlyOutcomes').countDocuments(filter);
    const skip = (queryParams.page - 1) * queryParams.limit;

    const docs = await db
      .collection('monthlyOutcomes')
      .find(filter)
      .sort({ submittedAt: -1, updatedAt: -1 })
      .skip(skip)
      .limit(queryParams.limit)
      .toArray();

    const queue = await toQueueItems(db, docs);

    res.json({
      queue,
      total,
      page: queryParams.page,
      limit: queryParams.limit,
    });
  } catch (err: any) {
    sendRouteError(res, err, 'FETCH_FAILED');
  }
});

// GET /api/v1/supervisor/students
supervisorRouter.get('/students', requirePermission(PERMISSIONS.SUPERVISOR_STUDENTS_READ), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const db = await getDb();

    const assignments = await db
      .collection('supervisorAssignments')
      .find({ orgId: user.orgId, supervisorId: user.userId, status: 'active' })
      .toArray();
    const people = await loadUsers(db, assignments.map((a) => a.studentId));

    res.json({
      students: Object.values(people).map((s) => ({
        id: s._id.toString(),
        name: s.name,
        email: s.email,
      })),
    });
  } catch (err: any) {
    sendRouteError(res, err, 'FETCH_FAILED');
  }
});

// GET /api/v1/supervisor/students/:studentId/reports
supervisorRouter.get('/students/:studentId/reports', requirePermission(PERMISSIONS.SUPERVISOR_REPORT_READ), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const studentId = req.params.studentId as string;
    const user = req.user!;
    const db = await getDb();

    if (!(await canSuperviseStudent(db, user, studentId))) {
      res.status(403).json({ code: 'FORBIDDEN', message: 'You are not assigned to this student.' });
      return;
    }

    const reports = await db
      .collection('monthlyOutcomes')
      .find({
        orgId: user.orgId,
        studentId: studentId,
        status: { $ne: 'draft' },
      })
      .sort({ monthKey: -1 })
      .toArray();

    // A plan stays private until the student shares it
    const plans = await db
      .collection('monthlyPlans')
      .find({ orgId: user.orgId, studentId, status: { $in: ['shared', 'acknowledged'] } })
      .sort({ monthKey: -1 })
      .limit(12)
      .toArray();

    const student = (await loadUsers(db, [studentId]))[studentId];

    res.json({
      studentId,
      studentName: student?.name || 'Unknown',
      plans: plans.map((p: any) => ({
        monthKey: p.monthKey,
        targets: p.targets || {},
        notes: p.notes || '',
        sharedAt: p.sharedAt || null,
      })),
      reports: reports.map((r: any) => ({
        id: r._id.toString(),
        monthKey: r.monthKey,
        status: r.status,
        derivedValues: r.snapshot?.derivedValues || r.derivedValues,
        manualValues: r.manualValues || {},
        reflections: r.reflections || {},
        submittedAt: r.submittedAt,
        reviewedAt: r.reviewedAt,
        isStale: Boolean(r.isStale),
        staleReason: r.staleReason || null,
        snapshot: withoutDailyEntries(r.snapshot),
        revision: r.revision || 1,
      })),
    });
  } catch (err: any) {
    sendRouteError(res, err, 'FETCH_FAILED');
  }
});

// GET /api/v1/supervisor/reports/:outcomeId
supervisorRouter.get('/reports/:outcomeId', requirePermission(PERMISSIONS.SUPERVISOR_REPORT_READ), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const outcomeId = req.params.outcomeId as string;
    const user = req.user!;
    const db = await getDb();

    const objectId = parseObjectId(outcomeId, res);
    if (!objectId) return;

    const outcome = await db.collection('monthlyOutcomes').findOne({
      _id: objectId,
      orgId: user.orgId,
    });

    if (!outcome || outcome.status === 'draft') {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Monthly report not found.' });
      return;
    }

    if (!(await canSuperviseStudent(db, user, outcome.studentId))) {
      res.status(403).json({ code: 'FORBIDDEN', message: 'You are not assigned to this student.' });
      return;
    }

    const student = (await loadUsers(db, [outcome.studentId]))[outcome.studentId];

    // Monthly plan targets for comparison
    const plan = await db.collection('monthlyPlans').findOne({
      orgId: user.orgId,
      studentId: outcome.studentId,
      monthKey: outcome.monthKey,
    });

    // Associated advice history
    const adviceList = await db
      .collection('advice')
      .find({
        orgId: user.orgId,
        studentId: outcome.studentId,
        monthKey: outcome.monthKey,
      })
      .sort({ createdAt: 1 })
      .toArray();

    res.json({
      outcome: {
        id: outcome._id.toString(),
        studentId: outcome.studentId,
        monthKey: outcome.monthKey,
        status: outcome.status,
        derivedValues: outcome.snapshot?.derivedValues || outcome.derivedValues,
        manualValues: outcome.manualValues || {},
        reflections: outcome.reflections || {},
        isStale: Boolean(outcome.isStale),
        staleReason: outcome.staleReason || null,
        staleAt: outcome.staleAt || null,
        snapshot: withoutDailyEntries(outcome.snapshot),
        submittedAt: outcome.submittedAt || null,
        reviewedAt: outcome.reviewedAt || null,
        reviewedBy: outcome.reviewedBy || null,
        reviewFeedback: outcome.reviewFeedback || null,
        revision: outcome.revision || 1,
      },
      student: {
        id: outcome.studentId,
        name: student?.name || 'Unknown',
        email: student?.email || '',
      },
      plan: plan
        ? {
            targets: plan.targets || {},
            status: plan.status,
            revision: plan.revision,
          }
        : null,
      adviceHistory: adviceList.map((a: any) => ({
        id: a._id.toString(),
        authorName: a.authorName,
        authorRole: a.authorRole,
        body: a.body,
        createdAt: a.createdAt,
        replies: a.replies || [],
      })),
    });
  } catch (err: any) {
    sendRouteError(res, err, 'FETCH_FAILED');
  }
});

// POST /api/v1/supervisor/reviews/:outcomeId
supervisorRouter.post('/reviews/:outcomeId', sensitiveOpsLimiter, requirePermission(PERMISSIONS.SUPERVISOR_REVIEW_SUBMIT), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const outcomeId = req.params.outcomeId as string;
    const body = ReviewOutcomeInputSchema.parse({ ...req.body, outcomeId });
    const user = req.user!;
    const db = await getDb();
    const now = new Date().toISOString();

    const objectId = parseObjectId(outcomeId, res);
    if (!objectId) return;

    // Fetch outcome to verify tenant and target student
    const outcome = await db.collection('monthlyOutcomes').findOne({
      _id: objectId,
      orgId: user.orgId,
    });

    if (!outcome) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Monthly outcome not found' });
      return;
    }

    // Lifecycle check: Cannot review unsubmitted drafts
    if (outcome.status === 'draft') {
      res.status(400).json({
        code: 'INVALID_STATUS',
        message: 'Cannot review an unsubmitted draft report.',
      });
      return;
    }

    if (!(await canSuperviseStudent(db, user, outcome.studentId))) {
      res.status(403).json({ code: 'FORBIDDEN', message: 'You are not assigned to this student.' });
      return;
    }

    const newStatus = body.action === 'acknowledge' ? 'acknowledged' : 'returned';

    // Atomic conditional update:
    // Only match reports in reviewable states ('submitted' or 'in_review').
    // If revision is provided, verify matching revision.
    const updateCondition: any = {
      _id: objectId,
      orgId: user.orgId,
      status: { $in: ['submitted', 'in_review'] },
    };
    if (body.revision !== undefined) {
      updateCondition.revision = body.revision;
    }

    const updateResult = await db.collection('monthlyOutcomes').updateOne(
      updateCondition,
      {
        $set: {
          status: newStatus,
          reviewedAt: now,
          reviewedBy: user.userId,
          reviewedByName: user.name,
          reviewFeedback: body.feedback || null,
          updatedAt: now,
        },
        $inc: { revision: 1 },
      }
    );

    // Concurrency Conflict Handling
    if (updateResult.matchedCount === 0) {
      const current = await db.collection('monthlyOutcomes').findOne({
        _id: objectId,
        orgId: user.orgId,
      });

      if (!current) {
        res.status(404).json({ code: 'NOT_FOUND', message: 'Monthly outcome not found.' });
        return;
      }

      if (['acknowledged', 'returned'].includes(current.status)) {
        res.status(409).json({
          code: 'ALREADY_REVIEWED',
          message: `This report was already reviewed by another supervisor (Status: ${current.status}).`,
          currentStatus: current.status,
          serverRevision: current.revision,
        });
        return;
      }

      res.status(409).json({
        code: 'CONFLICT',
        message: 'Report was modified concurrently by another user or session. Please reload.',
        currentStatus: current.status,
        serverRevision: current.revision,
      });
      return;
    }

    // Record feedback in advice thread if provided
    if (body.feedback) {
      await db.collection('advice').insertOne({
        orgId: user.orgId,
        studentId: outcome.studentId,
        authorId: user.userId,
        authorName: user.name,
        authorRole: isOrgAdmin(user) ? 'Admin' : 'Supervisor',
        targetType: 'outcome',
        targetId: outcomeId,
        monthKey: outcome.monthKey,
        body: body.feedback,
        isAcknowledged: false,
        replies: [],
        createdAt: now,
      });
    }

    // Trigger in-app notification to student (idempotent)
    const notifType = body.action === 'acknowledge' ? 'report_acknowledged' : 'report_returned';
    const notifTitle = body.action === 'acknowledge' ? 'রিপোর্ট অনুমোদিত হয়েছে' : 'রিপোর্ট সংশোধনের জন্য ফেরত';
    const notifMsg =
      body.action === 'acknowledge'
        ? `${user.name} আপনার ${outcome.monthKey} মাসের রিপোর্ট অনুমোদন করেছেন।`
        : `${user.name} আপনার ${outcome.monthKey} মাসের রিপোর্ট সংশোধনের জন্য ফেরত পাঠিয়েছেন।`;

    const updatedRevision = (outcome.revision || 1) + 1;

    await notify(db, user, {
      recipientId: outcome.studentId,
      type: notifType,
      title: notifTitle,
      message: notifMsg,
      link: `/app/reports/monthly-outcome?month=${outcome.monthKey}`,
      targetType: 'outcome',
      targetId: outcomeId,
      idempotencyKey: `outcome_${outcomeId}_${notifType}_${updatedRevision}`,
    });

    await logAuditEvent(db, {
      ...auditActor(req),
      action: body.action === 'acknowledge' ? 'review.acknowledged' : 'review.returned',
      entityType: 'monthlyOutcome',
      entityId: outcomeId,
      metadata: {
        studentId: outcome.studentId,
        monthKey: outcome.monthKey,
        action: body.action,
        status: newStatus,
        hasFeedback: Boolean(body.feedback),
        revision: updatedRevision,
      },
    });

    res.json({
      success: true,
      message: `Report marked as ${newStatus}`,
      status: newStatus,
      reviewedAt: now,
      revision: updatedRevision,
    });
  } catch (err: any) {
    sendRouteError(res, err, 'REVIEW_FAILED');
  }
});

// POST /api/v1/supervisor/advice
supervisorRouter.post('/advice', requirePermission(PERMISSIONS.SUPERVISOR_ADVICE_CREATE), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const body = CreateAdviceInputSchema.parse(req.body);
    const user = req.user!;
    const db = await getDb();
    const now = new Date().toISOString();

    if (!(await canSuperviseStudent(db, user, body.studentId))) {
      res.status(403).json({ code: 'FORBIDDEN', message: 'You are not assigned to this student.' });
      return;
    }

    const studentMembership = await db.collection('memberships').findOne({
      orgId: user.orgId,
      userId: body.studentId,
      status: 'active',
    });
    if (!studentMembership) {
      res.status(404).json({ code: 'STUDENT_NOT_FOUND', message: 'This student is not an active member of your organization.' });
      return;
    }

    const adviceDoc = {
      orgId: user.orgId,
      studentId: body.studentId,
      authorId: user.userId,
      authorName: user.name,
      authorRole: isOrgAdmin(user) ? 'Admin' : 'Supervisor',
      targetType: body.targetType,
      targetId: body.targetId,
      monthKey: body.monthKey,
      body: body.body,
      isAcknowledged: false,
      replies: [],
      createdAt: now,
    };

    const insertResult = await db.collection('advice').insertOne(adviceDoc);
    const adviceId = insertResult.insertedId.toString();

    // Trigger notification to student
    await notify(db, user, {
      recipientId: body.studentId,
      type: 'advice_received',
      title: 'নতুন পরামর্শ প্রাপ্তি',
      message: `${user.name} আপনাকে নতুন পরামর্শ দিয়েছেন।`,
      link: '/app/advice',
      targetType: 'advice',
      targetId: adviceId,
      idempotencyKey: `advice_${adviceId}`,
    });

    await logAuditEvent(db, {
      ...auditActor(req),
      action: 'advice.created',
      entityType: 'advice',
      entityId: adviceId,
      metadata: {
        studentId: body.studentId,
        monthKey: body.monthKey,
        targetType: body.targetType,
      },
    });

    res.json({
      success: true,
      advice: { id: adviceId, ...adviceDoc },
    });
  } catch (err: any) {
    sendRouteError(res, err, 'ADVICE_FAILED');
  }
});
