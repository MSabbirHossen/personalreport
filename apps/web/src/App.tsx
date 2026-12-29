import React, { lazy, Suspense } from 'react';
import { createBrowserRouter, createRoutesFromElements, Navigate, Outlet, Route, RouterProvider } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PERMISSIONS, Permission } from '@reportbd/shared';
import { AuthProvider } from './context/AuthContext.js';
import { ThemeProvider } from './context/ThemeContext.js';
import { LanguageProvider } from './context/LanguageContext.js';
import { TextSizeProvider } from './context/TextSizeContext.js';
import { AppLayout } from './components/layout/AppLayout.js';
import { RequireMember, RequirePermission } from './components/auth/ProtectedRoute.js';
import { CrashPage, NotFoundPage } from './components/ErrorPages.js';
import { Loading } from './components/ui.js';
import { HOME_PATH } from './lib/redirect.js';

const DashboardPage = lazy(() => import('./pages/DashboardPage.js').then((m) => ({ default: m.DashboardPage })));
const DailyReportPage = lazy(() => import('./pages/DailyReportPage.js').then((m) => ({ default: m.DailyReportPage })));
const MonthlyPlanPage = lazy(() => import('./pages/MonthlyPlanPage.js').then((m) => ({ default: m.MonthlyPlanPage })));
const MonthlyOutcomePage = lazy(() => import('./pages/MonthlyOutcomePage.js').then((m) => ({ default: m.MonthlyOutcomePage })));
const AdvicePage = lazy(() => import('./pages/AdvicePage.js').then((m) => ({ default: m.AdvicePage })));
const ProfilePage = lazy(() => import('./pages/ProfilePage.js').then((m) => ({ default: m.ProfilePage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage.js').then((m) => ({ default: m.SettingsPage })));
const LoginPage = lazy(() => import('./pages/LoginPage.js').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('./pages/RegisterPage.js').then((m) => ({ default: m.RegisterPage })));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage.js').then((m) => ({ default: m.ForgotPasswordPage })));
const InvitePage = lazy(() => import('./pages/InvitePage.js').then((m) => ({ default: m.InvitePage })));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage.js').then((m) => ({ default: m.NotificationsPage })));
const SupervisorDashboardPage = lazy(() => import('./pages/SupervisorDashboardPage.js').then((m) => ({ default: m.SupervisorDashboardPage })));
const StudentReportsPage = lazy(() => import('./pages/StudentReportsPage.js').then((m) => ({ default: m.StudentReportsPage })));
const SupervisorReportReviewPage = lazy(() => import('./pages/SupervisorReportReviewPage.js').then((m) => ({ default: m.SupervisorReportReviewPage })));
const PeoplePage = lazy(() => import('./pages/PeoplePage.js').then((m) => ({ default: m.PeoplePage })));
const AuditLogPage = lazy(() => import('./pages/AuditLogPage.js').then((m) => ({ default: m.AuditLogPage })));
const DeveloperInfoPage = lazy(() => import('./pages/DeveloperInfoPage.js').then((m) => ({ default: m.DeveloperInfoPage })));
const PrivacyPage = lazy(() => import('./pages/PrivacyPage.js').then((m) => ({ default: m.PrivacyPage })));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      // Worth one more try only when the server or network failed, not when it said no
      retry: (failureCount, error: any) => failureCount < 1 && (error?.code === 'NETWORK' || error?.status >= 500),
    },
    // Without internet a save fails at once and says so. The default would wait, showing "Saving…", and be lost if the app closes.
    mutations: { networkMode: 'always' },
  },
});

const guarded = (path: string, permission: Permission, page: React.ReactNode) => (
  <Route path={path} element={<RequirePermission permission={permission}>{page}</RequirePermission>} />
);

const router = createBrowserRouter(
  createRoutesFromElements(
    <Route
      element={
        <Suspense fallback={<Loading fullScreen />}>
          <Outlet />
        </Suspense>
      }
      errorElement={<CrashPage />}
    >
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/invite/:token" element={<InvitePage />} />
      <Route path="/privacy" element={<PrivacyPage />} />
      <Route path="/developer" element={<DeveloperInfoPage />} />
      <Route path="/developer-info" element={<Navigate to="/developer" replace />} />

      <Route
        element={
          <RequireMember>
            <AppLayout />
          </RequireMember>
        }
      >
        {/* A crash in one screen keeps the navigation usable */}
        <Route errorElement={<CrashPage />}>
          <Route path="/app" element={<Navigate to={HOME_PATH} replace />} />
          <Route path={HOME_PATH} element={<DashboardPage />} />
          {guarded('/app/reports/daily', PERMISSIONS.DAILY_REPORT_READ_OWN, <DailyReportPage />)}
          {guarded('/app/reports/monthly-plan', PERMISSIONS.MONTHLY_PLAN_READ_OWN, <MonthlyPlanPage />)}
          {guarded('/app/reports/monthly-outcome', PERMISSIONS.MONTHLY_OUTCOME_READ_OWN, <MonthlyOutcomePage />)}
          {guarded('/app/advice', PERMISSIONS.ADVICE_READ_OWN, <AdvicePage />)}
          {guarded('/app/notifications', PERMISSIONS.NOTIFICATIONS_READ_OWN, <NotificationsPage />)}
          {guarded('/app/profile', PERMISSIONS.PROFILE_READ_OWN, <ProfilePage />)}
          {guarded('/app/settings', PERMISSIONS.PROFILE_READ_OWN, <SettingsPage />)}
          <Route path="/app/developer" element={<DeveloperInfoPage />} />

          <Route path="/supervisor" element={<Navigate to="/supervisor/dashboard" replace />} />
          {guarded('/supervisor/dashboard', PERMISSIONS.SUPERVISOR_DASHBOARD_READ, <SupervisorDashboardPage />)}
          <Route path="/supervisor/students" element={<Navigate to="/supervisor/dashboard?tab=students" replace />} />
          {guarded('/supervisor/students/:studentId/reports', PERMISSIONS.SUPERVISOR_REPORT_READ, <StudentReportsPage />)}
          {guarded('/supervisor/reports/:outcomeId', PERMISSIONS.SUPERVISOR_REPORT_READ, <SupervisorReportReviewPage />)}

          <Route path="/organization" element={<Navigate to="/organization/people" replace />} />
          {guarded('/organization/people', PERMISSIONS.ORG_USERS_READ, <PeoplePage />)}
          {guarded('/organization/audit-log', PERMISSIONS.ORG_AUDIT_READ, <AuditLogPage />)}
        </Route>
      </Route>

      <Route path="/" element={<Navigate to={HOME_PATH} replace />} />
      <Route path="*" element={<NotFoundPage />} />
    </Route>
  )
);

export const App: React.FC = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider defaultTheme="system">
      <TextSizeProvider defaultSize="standard">
        <LanguageProvider defaultLocale="bn">
          <AuthProvider>
            <RouterProvider router={router} />
          </AuthProvider>
        </LanguageProvider>
      </TextSizeProvider>
    </ThemeProvider>
  </QueryClientProvider>
);
