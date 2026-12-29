import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Permission, hasAnyPermission, hasPermission } from '@reportbd/shared';
import { useAuth } from '../../context/AuthContext.js';
import { useLanguage } from '../../context/LanguageContext.js';
import { errorKey } from '../../lib/errors.js';
import { withRedirect } from '../../lib/redirect.js';
import { AccessDenied } from '../ErrorPages.js';
import { AuthFrame } from '../layout/AuthFrame.js';
import { Loading } from '../ui.js';

/** Signed in, but there is nothing to show: no organization yet, suspended, or the server did not answer. */
const Blocked: React.FC<{ title: string; body: string; actionLabel: string }> = ({ title, body, actionLabel }) => {
  const { t } = useLanguage();
  const { refreshUser, logout } = useAuth();
  const [busy, setBusy] = React.useState(false);
  return (
    <AuthFrame title={title} subtitle={body}>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await refreshUser();
            setBusy(false);
          }}
        >
          {actionLabel}
        </button>
        <button type="button" className="btn btn-quiet" onClick={logout}>
          {t('nav.signOut')}
        </button>
      </div>
    </AuthFrame>
  );
};

/** Requires a signed-in member of an organization. */
export const RequireMember: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { status, user, error, leftOnPurpose } = useAuth();
  const { t } = useLanguage();
  const location = useLocation();

  if (status === 'loading') return <Loading fullScreen />;
  if (status === 'signedOut') {
    return <Navigate to={leftOnPurpose ? '/login' : withRedirect('/login', location.pathname + location.search)} replace />;
  }
  if (status === 'failed' || !user) {
    return <Blocked title={t('session.unreachableTitle')} body={t(errorKey(error))} actionLabel={t('common.retry')} />;
  }
  if (user.suspended) {
    return <Blocked title={t('session.suspendedTitle')} body={t('session.suspendedBody')} actionLabel={t('session.checkAgain')} />;
  }
  if (user.roles.length === 0) {
    return (
      <Blocked
        title={t('session.noMembershipTitle')}
        body={t('session.noMembershipBody', { email: user.email })}
        actionLabel={t('session.checkAgain')}
      />
    );
  }
  return <>{children}</>;
};

/** Hides a screen the role cannot use. The API enforces the same rule; this only explains it. */
export const RequirePermission: React.FC<{ permission?: Permission; any?: Permission[]; children: React.ReactNode }> = ({
  permission,
  any,
  children,
}) => {
  const { user } = useAuth();
  const roles = user?.roles ?? [];
  const allowed = (!permission || hasPermission(roles, permission)) && (!any || hasAnyPermission(roles, any));
  return allowed ? <>{children}</> : <AccessDenied />;
};
