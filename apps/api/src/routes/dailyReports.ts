import { Router, Response } from 'express';
import { AuthenticatedRequest, requirePermission } from '../middleware/auth.js';
import { getDb } from '../db/mongo.js';
import { sendRouteError } from '../lib/http.js';
import { DEFAULT_TIMEZONE, todayKey } from '../lib/dates.js';
import { nextRevision, refuseOutdated, saveRevision, sendConflict } from '../services/revisions.js';
import { SaveDailyReportInputSchema, PERMISSIONS } from '@reportbd/shared';

export const dailyReportsRouter = Router();

// GET /api/v1/daily-reports?month=YYYY-MM
dailyReportsRouter.get('/', requirePermission(PERMISSIONS.DAILY_REPORT_READ_OWN), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { month } = req.query;
    if (!month || typeof month !== 'string' || !/^\d{4}-\d{2}$/.test(month)) {
      res.status(400).json({ code: 'INVALID_MONTH', message: 'Query parameter month=YYYY-MM is required' });
      return;
    }

    const user = req.user!;
    const db = await getDb();

    const reports = await db
      .collection('dailyReports')
      .find({
        orgId: user.orgId!,
        studentId: user.userId,
        dateKey: { $regex: `^${month}-\\d{2}$` },
      })
      .toArray();

    const reportsByDate: Record<string, any> = {};
    for (const r of reports) {
      reportsByDate[r.dateKey] = {
        dateKey: r.dateKey,
        values: r.values,
        revision: r.revision || 1,
        status: r.status || 'saved',
        templateVersionId: r.templateVersionId,
        lastSavedAt: r.lastSavedAt,
        createdAt: r.createdAt || r.lastSavedAt,
        updatedAt: r.updatedAt || r.lastSavedAt,
      };
    }

    res.json({ month, reports: reportsByDate });
  } catch (err: any) {
    sendRouteError(res, err, 'FETCH_FAILED');
  }
});

// PUT /api/v1/daily-reports/:date
dailyReportsRouter.put('/:date', requirePermission(PERMISSIONS.DAILY_REPORT_WRITE_OWN), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const date = req.params.date as string;
    const body = SaveDailyReportInputSchema.parse({ ...req.body, dateKey: date });
    const user = req.user!;
    const db = await getDb();
    const now = new Date().toISOString();

    const key = { orgId: user.orgId!, studentId: user.userId, dateKey: date };
    const existing = await db.collection('dailyReports').findOne(key);
    if (refuseOutdated(existing, body.revision, res)) return;

    const orgDoc = user.orgId ? await db.collection('organizations').findOne({ id: user.orgId }) : null;
    const reportingTimezone = (orgDoc as any)?.timezone || (orgDoc as any)?.settings?.timezone || DEFAULT_TIMEZONE;
    const todayDateKey = todayKey(reportingTimezone);

    if (date > todayDateKey) {
      res.status(400).json({ code: 'FUTURE_DATE', message: 'A report cannot be saved for a future date.' });
      return;
    }

    // "I filled in today's report" can only be ticked on the day itself
    const confirmed = body.values['routine_report_confirmed'];
    if (date !== todayDateKey && confirmed !== undefined && confirmed !== existing?.values?.['routine_report_confirmed']) {
      res.status(400).json({ code: 'DATE_RESTRICTED', message: 'This can only be changed on the day itself.' });
      return;
    }

    const reportDoc = {
      ...key,
      templateVersionId: body.templateVersionId || 'default_v1',
      values: body.values,
      revision: nextRevision(existing),
      status: existing ? 'corrected' : 'saved',
      lastSavedAt: now,
      updatedAt: now,
    };

    if (!(await saveRevision(db.collection('dailyReports'), key, existing, reportDoc))) {
      sendConflict(res);
      return;
    }

    if (existing) {
      await db.collection('dailyReportRevisions').insertOne({
        ...key,
        revision: reportDoc.revision,
        oldValues: existing.values,
        newValues: body.values,
        changedBy: user.userId,
        reason: body.reason || 'User update',
        timestamp: now,
      });
    }

    // A report that was already submitted no longer matches the days behind it
    await db.collection('monthlyOutcomes').updateOne(
      {
        orgId: user.orgId!,
        studentId: user.userId,
        monthKey: date.substring(0, 7),
        status: { $in: ['submitted', 'in_review', 'acknowledged'] },
      },
      {
        $set: {
          isStale: true,
          staleReason: `Daily report for ${date} was updated after submission.`,
          staleAt: now,
          updatedAt: now,
        },
      }
    );

    res.json({
      success: true,
      report: {
        ...reportDoc,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      },
    });
  } catch (err: any) {
    sendRouteError(res, err, 'SAVE_FAILED');
  }
});
