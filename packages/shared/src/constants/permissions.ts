import { SystemRole } from './roles.js';

export const PERMISSIONS = {
  DAILY_REPORT_READ_OWN: 'daily_report:read_own',
  DAILY_REPORT_WRITE_OWN: 'daily_report:write_own',

  MONTHLY_PLAN_READ_OWN: 'monthly_plan:read_own',
  MONTHLY_PLAN_WRITE_OWN: 'monthly_plan:write_own',
  MONTHLY_PLAN_SHARE_OWN: 'monthly_plan:share_own',

  MONTHLY_OUTCOME_READ_OWN: 'monthly_outcome:read_own',
  MONTHLY_OUTCOME_WRITE_OWN: 'monthly_outcome:write_own',
  MONTHLY_OUTCOME_SUBMIT_OWN: 'monthly_outcome:submit_own',

  SUPERVISOR_DASHBOARD_READ: 'supervisor:dashboard_read',
  SUPERVISOR_QUEUE_READ: 'supervisor:queue_read',
  SUPERVISOR_STUDENTS_READ: 'supervisor:students_read',
  SUPERVISOR_REPORT_READ: 'supervisor:report_read',
  SUPERVISOR_REVIEW_SUBMIT: 'supervisor:review_submit',
  SUPERVISOR_ADVICE_CREATE: 'supervisor:advice_create',

  ADVICE_READ_OWN: 'advice:read_own',
  ADVICE_ACKNOWLEDGE_OWN: 'advice:acknowledge_own',
  ADVICE_REPLY: 'advice:reply',

  NOTIFICATIONS_READ_OWN: 'notifications:read_own',
  NOTIFICATIONS_WRITE_OWN: 'notifications:write_own',

  PROFILE_READ_OWN: 'profile:read_own',
  PROFILE_WRITE_OWN: 'profile:write_own',

  ORG_USERS_READ: 'org:users_read',
  ORG_ASSIGNMENTS_MANAGE: 'org:assignments_manage',
  ORG_INVITATIONS_MANAGE: 'org:invitations_manage',
  ORG_AUDIT_READ: 'org:audit_read',

  PLATFORM_MANAGE: 'platform:manage',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

/** Everyone with a role can manage their own profile and notifications. */
const EVERYONE: Permission[] = [
  PERMISSIONS.ADVICE_REPLY,
  PERMISSIONS.NOTIFICATIONS_READ_OWN,
  PERMISSIONS.NOTIFICATIONS_WRITE_OWN,
  PERMISSIONS.PROFILE_READ_OWN,
  PERMISSIONS.PROFILE_WRITE_OWN,
];

const SUPERVISOR: Permission[] = [
  ...EVERYONE,
  PERMISSIONS.SUPERVISOR_DASHBOARD_READ,
  PERMISSIONS.SUPERVISOR_QUEUE_READ,
  PERMISSIONS.SUPERVISOR_STUDENTS_READ,
  PERMISSIONS.SUPERVISOR_REPORT_READ,
  PERMISSIONS.SUPERVISOR_REVIEW_SUBMIT,
  PERMISSIONS.SUPERVISOR_ADVICE_CREATE,
];

export const ROLE_PERMISSIONS: Record<SystemRole, readonly Permission[]> = {
  student: [
    ...EVERYONE,
    PERMISSIONS.DAILY_REPORT_READ_OWN,
    PERMISSIONS.DAILY_REPORT_WRITE_OWN,
    PERMISSIONS.MONTHLY_PLAN_READ_OWN,
    PERMISSIONS.MONTHLY_PLAN_WRITE_OWN,
    PERMISSIONS.MONTHLY_PLAN_SHARE_OWN,
    PERMISSIONS.MONTHLY_OUTCOME_READ_OWN,
    PERMISSIONS.MONTHLY_OUTCOME_WRITE_OWN,
    PERMISSIONS.MONTHLY_OUTCOME_SUBMIT_OWN,
    PERMISSIONS.ADVICE_READ_OWN,
    PERMISSIONS.ADVICE_ACKNOWLEDGE_OWN,
  ],
  supervisor: SUPERVISOR,
  org_admin: [
    ...SUPERVISOR,
    PERMISSIONS.ORG_USERS_READ,
    PERMISSIONS.ORG_ASSIGNMENTS_MANAGE,
    PERMISSIONS.ORG_INVITATIONS_MANAGE,
    PERMISSIONS.ORG_AUDIT_READ,
  ],
  platform_admin: Object.values(PERMISSIONS),
};

/** Everything that the person's roles allow together. An unknown role allows nothing. */
export function getEffectivePermissions(roles: SystemRole[]): Permission[] {
  return Array.from(new Set((roles ?? []).flatMap((role) => ROLE_PERMISSIONS[role] ?? [])));
}

export function hasPermission(roles: SystemRole[], permission: Permission): boolean {
  return (roles ?? []).some((role) => ROLE_PERMISSIONS[role]?.includes(permission));
}

/** An empty list is never enough: a guard without permissions must not let everyone in. */
export function hasAnyPermission(roles: SystemRole[], permissions: Permission[]): boolean {
  return (permissions ?? []).some((permission) => hasPermission(roles, permission));
}

export function hasAllPermissions(roles: SystemRole[], permissions: Permission[]): boolean {
  return permissions?.length > 0 && permissions.every((permission) => hasPermission(roles, permission));
}
