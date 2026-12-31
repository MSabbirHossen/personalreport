import { SystemRole } from '../constants/roles.js';
import { Permission } from '../constants/permissions.js';

export interface Membership {
  id: string;
  orgId: string;
  userId: string;
  roles: SystemRole[];
  branchId?: string;
  membershipLevelId?: string;
  status: 'active' | 'suspended';
  joinedAt: string;
}

/** The signed-in person, as the API sees them. */
export interface UserAuthContext {
  userId: string;
  firebaseUid: string;
  email: string;
  name: string;
  orgId?: string;
  roles: SystemRole[];
  permissions?: Permission[];
  membership?: Membership;
}

export type NotificationType =
  | 'report_submitted'
  | 'report_returned'
  | 'report_acknowledged'
  | 'advice_received'
  | 'plan_shared';

export interface AuditEvent {
  orgId: string;
  actorId: string;
  actorRole?: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, any>;
  timestamp?: string;
  time: string;
  ip?: string;
  userAgent?: string;
}
