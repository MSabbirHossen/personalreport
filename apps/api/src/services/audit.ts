import { Db } from 'mongodb';
import { AuditEvent } from '@reportbd/shared';
import { logger } from '../lib/logger.js';
import { AuthenticatedRequest } from '../middleware/auth.js';

export interface LogAuditEventParams {
  orgId: string;
  actorId: string;
  actorRole?: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, any>;
  ip?: string;
  userAgent?: string;
}

/** Who is acting, in which organization, and from where. */
export const auditActor = (req: AuthenticatedRequest) => ({
  orgId: req.user!.orgId!,
  actorId: req.user!.userId,
  actorRole: req.user!.roles[0],
  ip: req.ip,
  userAgent: req.get('user-agent'),
});

// Whole words only: monthKey and replyAuthorRole are safe to show
const SENSITIVE_KEY_REGEX = /(password|token|secret|credential|api_?key|private_?key|authorization|cookie|hash)/i;

/** Hides secrets, shortens long texts and drops anything nested too deeply. */
export function sanitizeMetadata(value: any, depth = 0): any {
  if (depth > 6) {
    return '[TRUNCATED_DEPTH]';
  }

  if (value === null || value === undefined) {
    return undefined;
  }

  if (typeof value === 'string') {
    if (
      value.startsWith('Bearer ') ||
      value.includes('BEGIN PRIVATE KEY') ||
      value.includes('BEGIN RSA PRIVATE KEY')
    ) {
      return '[REDACTED]';
    }
    return value.length > 256 ? `${value.substring(0, 253)}...` : value;
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }

  if (Array.isArray(value)) {
    return value.slice(0, 50).map((item) => sanitizeMetadata(item, depth + 1));
  }

  if (typeof value === 'object') {
    const sanitizedObj: Record<string, any> = {};
    for (const [key, val] of Object.entries(value)) {
      if (SENSITIVE_KEY_REGEX.test(key)) {
        sanitizedObj[key] = '[REDACTED]';
      } else {
        const sanitizedVal = sanitizeMetadata(val, depth + 1);
        if (sanitizedVal !== undefined) {
          sanitizedObj[key] = sanitizedVal;
        }
      }
    }
    return sanitizedObj;
  }

  return String(value);
}

/** Writes one line to the activity log. A failure is logged and does not stop the action itself. */
export async function logAuditEvent(db: Db, params: LogAuditEventParams): Promise<boolean> {
  try {
    const time = new Date().toISOString();
    const doc: AuditEvent = {
      orgId: params.orgId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      time,
      timestamp: time,
      metadata: sanitizeMetadata(params.metadata),
      ip: params.ip,
      userAgent: params.userAgent ? params.userAgent.substring(0, 200) : undefined,
    };

    await db.collection('auditEvents').insertOne(doc as any);
    return true;
  } catch (err: any) {
    logger.error('audit_write_failed', {
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      error: err?.message,
    });
    return false;
  }
}
