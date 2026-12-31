import { NotificationType, UserAuthContext } from '@reportbd/shared';
import { logger } from '../lib/logger.js';

export interface CreateNotificationParams {
  orgId: string;
  recipientId: string;
  actorId: string;
  actorName: string;
  type: NotificationType;
  title: string;
  message: string;
  link: string;
  targetType: 'outcome' | 'plan' | 'advice';
  targetId: string;
  idempotencyKey?: string;
}

/** Creates a notification. The same idempotencyKey for the same person never creates a second one. */
export async function createInAppNotification(
  db: any,
  params: CreateNotificationParams
): Promise<{ id: string; isDuplicate: boolean }> {
  const collection = db.collection('notifications');

  if (params.idempotencyKey) {
    const existing = await collection.findOne({
      orgId: params.orgId,
      recipientId: params.recipientId,
      idempotencyKey: params.idempotencyKey,
    });

    if (existing) {
      return { id: existing._id ? existing._id.toString() : existing.id, isDuplicate: true };
    }
  }

  const now = new Date().toISOString();
  const doc = {
    orgId: params.orgId,
    recipientId: params.recipientId,
    actorId: params.actorId,
    actorName: params.actorName,
    type: params.type,
    title: params.title,
    message: params.message,
    link: params.link,
    targetType: params.targetType,
    targetId: params.targetId,
    idempotencyKey: params.idempotencyKey,
    isRead: false,
    createdAt: now,
  };

  try {
    const result = await collection.insertOne(doc);
    return { id: result.insertedId.toString(), isDuplicate: false };
  } catch (err: any) {
    // A simultaneous request created it first
    if (err.code === 11000 && params.idempotencyKey) {
      const existing = await collection.findOne({
        orgId: params.orgId,
        recipientId: params.recipientId,
        idempotencyKey: params.idempotencyKey,
      });
      if (existing) {
        return { id: existing._id ? existing._id.toString() : existing.id, isDuplicate: true };
      }
    }
    throw err;
  }
}

type Notice = Pick<
  CreateNotificationParams,
  'recipientId' | 'type' | 'title' | 'message' | 'link' | 'targetType' | 'targetId' | 'idempotencyKey'
>;

/** Notifies someone about what `actor` did. A failure is logged and does not stop the action itself. */
export async function notify(db: any, actor: UserAuthContext, notice: Notice): Promise<void> {
  try {
    await createInAppNotification(db, { ...notice, orgId: actor.orgId!, actorId: actor.userId, actorName: actor.name });
  } catch (err) {
    logger.error('notification_failed', { reason: String(err) });
  }
}

/** Tells every supervisor currently assigned to the student. */
export async function notifySupervisors(
  db: any,
  student: UserAuthContext,
  notice: Omit<Notice, 'recipientId' | 'link'>
): Promise<void> {
  const assignments = await db
    .collection('supervisorAssignments')
    .find({ orgId: student.orgId, studentId: student.userId, status: 'active' })
    .toArray();
  const link = `/supervisor/students/${student.userId}/reports`;
  await Promise.all(assignments.map((a: any) => notify(db, student, { ...notice, recipientId: a.supervisorId, link })));
}
