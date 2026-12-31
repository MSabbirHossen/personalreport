import { Router, Response } from 'express';
import crypto from 'node:crypto';
import { Db, ObjectId } from 'mongodb';
import { AuthenticatedRequest, requirePermission, requireAnyPermission } from '../middleware/auth.js';
import { getDb } from '../db/mongo.js';
import { sendRouteError } from '../lib/http.js';
import { dayEnd, dayStart } from '../lib/dates.js';
import {
  CreateInvitationInputSchema,
  AssignSupervisorInputSchema,
  UpdateMemberInputSchema,
  AuditEventsQuerySchema,
  DateKeySchema,
  PERMISSIONS,
} from '@reportbd/shared';
import { logAuditEvent } from '../services/audit.js';
import { inviteRateLimiter, sensitiveOpsLimiter } from '../middleware/rateLimiter.js';

export const organizationRouter = Router();

// Enforce org_admin permissions
organizationRouter.use(
  requireAnyPermission([
    PERMISSIONS.ORG_USERS_READ,
    PERMISSIONS.ORG_ASSIGNMENTS_MANAGE,
    PERMISSIONS.ORG_INVITATIONS_MANAGE,
    PERMISSIONS.ORG_AUDIT_READ,
  ])
);

async function loadUsers(db: Db, ids: string[]): Promise<Record<string, any>> {
  const objectIds = Array.from(new Set(ids)).filter((id) => ObjectId.isValid(id)).map((id) => new ObjectId(id));
  if (objectIds.length === 0) return {};
  const users = await db.collection('users').find({ _id: { $in: objectIds } }).toArray();
  return Object.fromEntries(users.map((u) => [u._id.toString(), u]));
}

// GET /api/v1/organization/users — Members of the organization, with names
organizationRouter.get('/users', requirePermission(PERMISSIONS.ORG_USERS_READ), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const db = await getDb();

    const memberships = await db
      .collection('memberships')
      .find({ orgId: user.orgId! })
      .toArray();
    const people = await loadUsers(db, memberships.map((m) => m.userId));

    res.json({
      users: memberships.map((m) => ({
        id: m._id.toString(),
        userId: m.userId,
        name: people[m.userId]?.name || '',
        email: people[m.userId]?.email || '',
        photoUrl: people[m.userId]?.photoUrl || '',
        roles: m.roles || [],
        status: m.status,
        joinedAt: m.joinedAt || m.createdAt || null,
      })),
    });
  } catch (err: any) {
    sendRouteError(res, err, 'FETCH_FAILED');
  }
});

// PATCH /api/v1/organization/users/:userId — Change a member's roles or suspend them
organizationRouter.patch('/users/:userId', sensitiveOpsLimiter, requirePermission(PERMISSIONS.ORG_INVITATIONS_MANAGE), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const targetId = req.params.userId as string;
    const body = UpdateMemberInputSchema.parse(req.body);
    const db = await getDb();
    const now = new Date().toISOString();

    // Admins cannot lock themselves out; another admin has to do it
    if (targetId === user.userId) {
      res.status(400).json({ code: 'CANNOT_EDIT_SELF', message: 'Ask another administrator to change your own access.' });
      return;
    }

    const membership = await db.collection('memberships').findOne({ orgId: user.orgId!, userId: targetId });
    if (!membership) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Member not found.' });
      return;
    }
    const isPlatformAdmin = (membership.roles || []).includes('platform_admin');
    if (isPlatformAdmin && !user.roles.includes('platform_admin')) {
      res.status(403).json({ code: 'FORBIDDEN', message: 'Only a platform administrator can change this member.' });
      return;
    }

    const update: Record<string, any> = { updatedAt: now };
    if (body.status) update.status = body.status;
    if (body.roles) {
      update.roles = Array.from(new Set([...body.roles, ...(isPlatformAdmin ? ['platform_admin'] : [])]));
    }
    await db.collection('memberships').updateOne({ orgId: user.orgId!, userId: targetId }, { $set: update });

    await logAuditEvent(db, {
      orgId: user.orgId!,
      actorId: user.userId,
      actorRole: user.roles[0],
      action: body.status === 'suspended' ? 'member.suspended' : body.status === 'active' ? 'member.reactivated' : 'member.roles_changed',
      entityType: 'membership',
      entityId: membership._id.toString(),
      metadata: {
        memberId: targetId,
        previousRoles: membership.roles,
        roles: update.roles,
        previousStatus: membership.status,
        status: update.status,
      },
      ip: req.ip,
      userAgent: req.get('user-agent'),
    });

    res.json({ success: true, roles: update.roles || membership.roles, status: update.status || membership.status });
  } catch (err: any) {
    sendRouteError(res, err, 'MEMBER_UPDATE_FAILED');
  }
});

// GET /api/v1/organization/assignments — Active student-supervisor pairs
organizationRouter.get('/assignments', requirePermission(PERMISSIONS.ORG_ASSIGNMENTS_MANAGE), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const db = await getDb();
    const assignments = await db
      .collection('supervisorAssignments')
      .find({ orgId: user.orgId!, status: 'active' })
      .toArray();
    const people = await loadUsers(db, assignments.flatMap((a) => [a.studentId, a.supervisorId]));

    res.json({
      assignments: assignments.map((a) => ({
        id: a._id.toString(),
        studentId: a.studentId,
        studentName: people[a.studentId]?.name || '',
        supervisorId: a.supervisorId,
        supervisorName: people[a.supervisorId]?.name || '',
        startAt: a.startAt,
      })),
    });
  } catch (err: any) {
    sendRouteError(res, err, 'FETCH_FAILED');
  }
});

// POST /api/v1/organization/assignments
organizationRouter.post('/assignments', requirePermission(PERMISSIONS.ORG_ASSIGNMENTS_MANAGE), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const body = AssignSupervisorInputSchema.parse(req.body);
    const db = await getDb();
    const now = new Date().toISOString();

    if (body.studentId === body.supervisorId) {
      res.status(400).json({ code: 'INVALID_ASSIGNMENT', message: 'A person cannot supervise themselves.' });
      return;
    }

    const findActive = (userId: string) =>
      db.collection('memberships').findOne({ orgId: user.orgId!, userId, status: 'active' });
    const [student, supervisor] = await Promise.all([findActive(body.studentId), findActive(body.supervisorId)]);
    if (!student?.roles?.includes('student')) {
      res.status(400).json({ code: 'INVALID_STUDENT', message: 'The student must be an active student member of this organization.' });
      return;
    }
    if (!supervisor?.roles?.some((r: string) => ['supervisor', 'org_admin', 'platform_admin'].includes(r))) {
      res.status(400).json({ code: 'INVALID_SUPERVISOR', message: 'The supervisor must be an active supervisor of this organization.' });
      return;
    }

    const pair = { orgId: user.orgId!, studentId: body.studentId, supervisorId: body.supervisorId, status: 'active' };
    if (await db.collection('supervisorAssignments').findOne(pair)) {
      res.status(409).json({ code: 'ALREADY_ASSIGNED', message: 'This supervisor is already assigned to this student.' });
      return;
    }

    const assignmentDoc = { ...pair, startAt: body.startAt || now, createdAt: now };
    let insertedId: string;
    try {
      insertedId = (await db.collection('supervisorAssignments').insertOne(assignmentDoc)).insertedId.toString();
    } catch (insertErr: any) {
      if (insertErr?.code !== 11000) throw insertErr;
      res.status(409).json({ code: 'ALREADY_ASSIGNED', message: 'This supervisor is already assigned to this student.' });
      return;
    }

    await logAuditEvent(db, {
      orgId: user.orgId!,
      actorId: user.userId,
      actorRole: user.roles[0],
      action: 'assignment.created',
      entityType: 'supervisorAssignment',
      entityId: insertedId,
      metadata: {
        studentId: body.studentId,
        supervisorId: body.supervisorId,
        startAt: assignmentDoc.startAt,
      },
      ip: req.ip,
      userAgent: req.get('user-agent'),
    });

    res.json({ success: true, assignment: { id: insertedId, ...assignmentDoc } });
  } catch (err: any) {
    sendRouteError(res, err, 'ASSIGNMENT_FAILED');
  }
});

// DELETE /api/v1/organization/assignments/:id — End an assignment (history is kept)
organizationRouter.delete('/assignments/:id', requirePermission(PERMISSIONS.ORG_ASSIGNMENTS_MANAGE), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const id = req.params.id as string;
    if (!ObjectId.isValid(id)) {
      res.status(400).json({ code: 'INVALID_ID', message: 'Malformed assignment ID' });
      return;
    }
    const db = await getDb();
    const now = new Date().toISOString();
    const result = await db.collection('supervisorAssignments').updateOne(
      { _id: new ObjectId(id), orgId: user.orgId!, status: 'active' },
      { $set: { status: 'ended', endAt: now, updatedAt: now } }
    );
    if (result.matchedCount === 0) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Active assignment not found.' });
      return;
    }
    await logAuditEvent(db, {
      orgId: user.orgId!,
      actorId: user.userId,
      actorRole: user.roles[0],
      action: 'assignment.ended',
      entityType: 'supervisorAssignment',
      entityId: id,
      ip: req.ip,
      userAgent: req.get('user-agent'),
    });
    res.json({ success: true });
  } catch (err: any) {
    sendRouteError(res, err, 'ASSIGNMENT_END_FAILED');
  }
});

// POST /api/v1/organization/invitations — Generate expiring single-use invitation
organizationRouter.post('/invitations', inviteRateLimiter, requirePermission(PERMISSIONS.ORG_INVITATIONS_MANAGE), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const body = CreateInvitationInputSchema.parse(req.body);
    const db = await getDb();
    const now = new Date();
    const nowIso = now.toISOString();

    // Security check: Org admins cannot grant platform_admin
    if ((body.role as string) === 'platform_admin' && !user.roles.includes('platform_admin')) {
      res.status(403).json({ code: 'FORBIDDEN', message: 'You cannot delegate this role.' });
      return;
    }

    const email = body.email.toLowerCase().trim();

    // Check if user with this email already has an active membership in this org
    const existingUser = await db.collection('users').findOne({ email });
    if (existingUser) {
      const existingMembership = await db.collection('memberships').findOne({
        orgId: user.orgId!,
        userId: existingUser._id.toString(),
        status: 'active',
      });
      if (existingMembership) {
        res.status(409).json({
          code: 'ALREADY_MEMBER',
          message: 'This user is already an active member of this organization.',
        });
        return;
      }
    }

    const openInvitation = await db.collection('invitations').findOne({
      orgId: user.orgId!,
      email,
      status: 'pending',
      expiresAt: { $gte: nowIso },
    });
    if (openInvitation) {
      res.status(409).json({ code: 'ALREADY_INVITED', message: 'This email already has an open invitation. Cancel it first.' });
      return;
    }

    // Generate cryptographically secure token
    const token = crypto.randomBytes(24).toString('hex');
    const expiresInDays = body.expiresInDays || 7;
    const expiresAt = new Date(now.getTime() + expiresInDays * 24 * 60 * 60 * 1000).toISOString();

    const invitationDoc = {
      orgId: user.orgId!,
      email,
      role: body.role,
      branchId: body.branchId || undefined,
      membershipLevelId: body.membershipLevelId || undefined,
      token,
      status: 'pending',
      createdBy: user.userId,
      expiresAt,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const insertResult = await db.collection('invitations').insertOne(invitationDoc);

    // Record audit event (redacting the token)
    await logAuditEvent(db, {
      orgId: user.orgId!,
      actorId: user.userId,
      actorRole: user.roles[0],
      action: 'invitation.created',
      entityType: 'invitation',
      entityId: insertResult.insertedId.toString(),
      metadata: {
        email,
        role: body.role,
        branchId: body.branchId,
        expiresInDays,
      },
      ip: req.ip,
      userAgent: req.get('user-agent'),
    });

    res.json({
      success: true,
      invitation: {
        id: insertResult.insertedId.toString(),
        ...invitationDoc,
      },
    });
  } catch (err: any) {
    sendRouteError(res, err, 'INVITATION_CREATION_FAILED');
  }
});

// GET /api/v1/organization/invitations — List invitations for organization
organizationRouter.get('/invitations', requirePermission(PERMISSIONS.ORG_INVITATIONS_MANAGE), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const db = await getDb();

    const invitations = await db
      .collection('invitations')
      .find({ orgId: user.orgId! })
      .sort({ createdAt: -1 })
      .toArray();

    res.json({
      invitations: invitations.map((inv) => ({
        id: inv._id.toString(),
        email: inv.email,
        role: inv.role,
        branchId: inv.branchId,
        status: inv.status,
        expiresAt: inv.expiresAt,
        createdAt: inv.createdAt,
      })),
    });
  } catch (err: any) {
    sendRouteError(res, err, 'FETCH_FAILED');
  }
});

// DELETE /api/v1/organization/invitations/:id — Revoke a pending invitation
organizationRouter.delete('/invitations/:id', requirePermission(PERMISSIONS.ORG_INVITATIONS_MANAGE), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const id = req.params.id as string;
    const db = await getDb();
    const nowIso = new Date().toISOString();

    let objectId: ObjectId;
    try {
      objectId = new ObjectId(id);
    } catch {
      res.status(400).json({ code: 'INVALID_ID', message: 'Malformed invitation ID' });
      return;
    }

    const result = await db.collection('invitations').updateOne(
      { _id: objectId, orgId: user.orgId!, status: 'pending' },
      { $set: { status: 'revoked', updatedAt: nowIso } }
    );

    if (result.matchedCount === 0) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Pending invitation not found or already processed.' });
      return;
    }

    // Record audit event
    await logAuditEvent(db, {
      orgId: user.orgId!,
      actorId: user.userId,
      actorRole: user.roles[0],
      action: 'invitation.revoked',
      entityType: 'invitation',
      entityId: id,
      metadata: { status: 'revoked' },
      ip: req.ip,
      userAgent: req.get('user-agent'),
    });

    res.json({ success: true, message: 'Invitation revoked successfully.' });
  } catch (err: any) {
    sendRouteError(res, err, 'REVOCATION_FAILED');
  }
});

// GET /api/v1/organization/audit-events — ADMINISTRATIVE AUDIT LOG EXPLORER (ADMIN-07)
organizationRouter.get('/audit-events', sensitiveOpsLimiter, requirePermission(PERMISSIONS.ORG_AUDIT_READ), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const parsedQuery = AuditEventsQuerySchema.safeParse(req.query);

    if (!parsedQuery.success) {
      res.status(400).json({
        code: 'INVALID_QUERY',
        message: 'Invalid audit query parameters',
        details: parsedQuery.error.format(),
      });
      return;
    }

    const { from, to, actorId, action, entityType, limit = 50, offset = 0 } = parsedQuery.data;
    const db = await getDb();

    // Strict organization scoping
    const filter: Record<string, any> = {
      orgId: user.orgId!,
    };

    if (actorId) {
      filter.actorId = actorId;
    }

    if (action) {
      filter.action = action;
    }

    if (entityType) {
      filter.entityType = entityType;
    }

    // A bare day means that day in Bangladesh
    const isDay = (value: string) => DateKeySchema.safeParse(value).success;
    if (from || to) {
      filter.time = {
        ...(from ? { $gte: isDay(from) ? dayStart(from) : from } : {}),
        ...(to ? { $lte: isDay(to) ? dayEnd(to) : to } : {}),
      };
    }

    const total = await db.collection('auditEvents').countDocuments(filter);

    const events = await db
      .collection('auditEvents')
      .find(filter)
      .sort({ time: -1 })
      .skip(offset)
      .limit(limit)
      .toArray();

    res.json({
      events: events.map((ev) => ({
        id: ev._id ? ev._id.toString() : ev.id,
        orgId: ev.orgId,
        actorId: ev.actorId,
        actorRole: ev.actorRole,
        action: ev.action,
        entityType: ev.entityType,
        entityId: ev.entityId,
        time: ev.time || ev.timestamp,
        metadata: ev.metadata,
        ip: ev.ip,
        userAgent: ev.userAgent,
      })),
      total,
      limit,
      offset,
    });
  } catch (err: any) {
    sendRouteError(res, err, 'AUDIT_FETCH_FAILED');
  }
});
