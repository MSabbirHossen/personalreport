/** Error codes from the API and Firebase, matched to a message that says what to do next. */
const MESSAGE_KEYS: Record<string, string> = {
  NETWORK: 'errors.network',
  BACKEND_OFFLINE: 'errors.network',
  DATABASE_UNAVAILABLE: 'errors.network',
  UNAUTHORIZED: 'errors.signedOut',
  INVALID_TOKEN: 'errors.signedOut',
  CONFLICT: 'errors.conflict',
  VALIDATION_ERROR: 'errors.validation',
  DATE_RESTRICTED: 'daily.onlyToday',
  FUTURE_DATE: 'errors.futureDate',
  FORBIDDEN: 'errors.forbidden',
  CANNOT_EDIT_SELF: 'errors.forbidden',
  NO_ACTIVE_MEMBERSHIP: 'errors.forbidden',
  NOT_FOUND: 'errors.notFound',
  INVALID_ID: 'errors.notFound',
  STUDENT_NOT_FOUND: 'errors.notFound',
  TOO_MANY_REQUESTS: 'errors.tooMany',
  ACCOUNT_SUSPENDED: 'errors.suspended',
  MEMBERSHIP_SUSPENDED: 'errors.suspended',
  PLAN_LOCKED: 'errors.planLocked',
  IMMUTABLE_OUTCOME: 'errors.reportLocked',
  INVALID_STATE_TRANSITION: 'errors.reportLocked',
  INVITATION_NOT_FOUND: 'errors.inviteExpired',
  INVITATION_EXPIRED: 'errors.inviteExpired',
  INVITATION_EMAIL_MISMATCH: 'invite.wrongAccount',
  EMAIL_NOT_VERIFIED: 'invite.verifyNotYet',
  ALREADY_MEMBER: 'errors.alreadyMember',
  ALREADY_INVITED: 'errors.alreadyInvited',
  ALREADY_ASSIGNED: 'errors.alreadyAssigned',
  INVALID_STUDENT: 'errors.invalidAssignment',
  INVALID_SUPERVISOR: 'errors.invalidAssignment',
  INVALID_ASSIGNMENT: 'errors.invalidAssignment',
  LAST_ADMIN: 'errors.lastAdmin',
  ALREADY_REVIEWED: 'errors.alreadyReviewed',
  NOT_CONFIGURED: 'errors.notConfigured',
  AUTH_MISCONFIGURED: 'errors.notConfigured',
  'auth/invalid-credential': 'errors.badCredentials',
  'auth/wrong-password': 'errors.badCredentials',
  'auth/user-not-found': 'errors.badCredentials',
  'auth/invalid-email': 'validation.invalidEmail',
  'auth/email-already-in-use': 'errors.emailInUse',
  'auth/weak-password': 'validation.passwordTooShort',
  'auth/too-many-requests': 'errors.tooMany',
  'auth/network-request-failed': 'errors.network',
  'auth/popup-blocked': 'errors.popupBlocked',
  'auth/user-disabled': 'errors.suspended',
  GOOGLE_UNAVAILABLE: 'errors.googleUnavailable',
  'auth/account-exists-with-different-credential': 'errors.otherSignIn',
  'auth/requires-recent-login': 'errors.recentLogin',
};

export function errorKey(error: unknown): string {
  const code = (error as { code?: string } | null)?.code;
  return (code && MESSAGE_KEYS[code]) || 'errors.generic';
}

/** Closing the Google window is a choice, not a failure. */
export const wasCancelled = (error: unknown) =>
  ['USER_CANCELLED', 'auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes((error as { code?: string })?.code ?? '');
