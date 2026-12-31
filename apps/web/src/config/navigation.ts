import React from 'react';
import {
  LayoutDashboard,
  CalendarCheck,
  Target,
  FileSpreadsheet,
  MessageSquareQuote,
  User,
  ShieldAlert,
  Bell,
  ClipboardCheck,
  Users,
  Code2,
  Settings,
} from 'lucide-react';
import {
  SystemRole,
  Permission,
  PERMISSIONS,
  hasAllPermissions,
} from '@reportbd/shared';

export interface NavigationItem {
  id: string;
  labelKey: string;
  href: string;
  /** Every address under this belongs to the item, when that is more than its own page */
  section?: string;
  icon: React.ElementType;
  requiredPermissions?: Permission[];
  group: GroupId;
}

const GROUPS = [
  { id: 'common', groupTitleKey: 'nav.general' },
  { id: 'student', groupTitleKey: 'nav.myReports' },
  { id: 'supervisor', groupTitleKey: 'nav.supervising' },
  { id: 'admin', groupTitleKey: 'nav.administration' },
] as const;
type GroupId = (typeof GROUPS)[number]['id'];

/** In the order they are shown. */
export const NAVIGATION_ITEMS: NavigationItem[] = [
  {
    id: 'nav-dashboard',
    labelKey: 'nav.home',
    href: '/app/home',
    icon: LayoutDashboard,
    group: 'common',
  },
  {
    id: 'nav-daily-report',
    labelKey: 'nav.dailyReport',
    href: '/app/reports/daily',
    icon: CalendarCheck,
    requiredPermissions: [PERMISSIONS.DAILY_REPORT_READ_OWN],
    group: 'student',
  },
  {
    id: 'nav-monthly-plan',
    labelKey: 'nav.monthlyPlan',
    href: '/app/reports/monthly-plan',
    icon: Target,
    requiredPermissions: [PERMISSIONS.MONTHLY_PLAN_READ_OWN],
    group: 'student',
  },
  {
    id: 'nav-monthly-outcome',
    labelKey: 'nav.monthlyReport',
    href: '/app/reports/monthly-outcome',
    icon: FileSpreadsheet,
    requiredPermissions: [PERMISSIONS.MONTHLY_OUTCOME_READ_OWN],
    group: 'student',
  },
  {
    id: 'nav-advice',
    labelKey: 'nav.advice',
    href: '/app/advice',
    icon: MessageSquareQuote,
    requiredPermissions: [PERMISSIONS.ADVICE_READ_OWN],
    group: 'student',
  },
  {
    id: 'nav-supervisor-dashboard',
    labelKey: 'nav.review',
    href: '/supervisor/dashboard',
    section: '/supervisor',
    icon: ClipboardCheck,
    requiredPermissions: [PERMISSIONS.SUPERVISOR_DASHBOARD_READ],
    group: 'supervisor',
  },
  {
    id: 'nav-people',
    labelKey: 'nav.people',
    href: '/organization/people',
    icon: Users,
    requiredPermissions: [PERMISSIONS.ORG_USERS_READ],
    group: 'admin',
  },
  {
    id: 'nav-audit-log',
    labelKey: 'nav.auditLog',
    href: '/organization/audit-log',
    icon: ShieldAlert,
    requiredPermissions: [PERMISSIONS.ORG_AUDIT_READ],
    group: 'admin',
  },
  {
    id: 'nav-notifications',
    labelKey: 'nav.notifications',
    href: '/app/notifications',
    icon: Bell,
    requiredPermissions: [PERMISSIONS.NOTIFICATIONS_READ_OWN],
    group: 'common',
  },
  {
    id: 'nav-profile',
    labelKey: 'nav.profile',
    href: '/app/profile',
    icon: User,
    requiredPermissions: [PERMISSIONS.PROFILE_READ_OWN],
    group: 'common',
  },
  {
    id: 'nav-settings',
    labelKey: 'nav.settings',
    href: '/app/settings',
    icon: Settings,
    requiredPermissions: [PERMISSIONS.PROFILE_READ_OWN],
    group: 'common',
  },
  {
    id: 'nav-developer',
    labelKey: 'nav.developerInfo',
    href: '/app/developer',
    icon: Code2,
    group: 'common',
  },
];

export function canAccessNavigationItem(roles: SystemRole[], { requiredPermissions }: NavigationItem): boolean {
  return !requiredPermissions || hasAllPermissions(roles, requiredPermissions);
}

export function getVisibleNavigationGroups(roles: SystemRole[]) {
  return GROUPS.map((group) => ({
    ...group,
    items: NAVIGATION_ITEMS.filter((item) => item.group === group.id && canAccessNavigationItem(roles, item)),
  })).filter((group) => group.items.length > 0);
}

/** The bar at the bottom of a phone has room for five. The first role that applies decides. */
const MOBILE_ITEMS: [SystemRole[], string[]][] = [
  [['student'], ['nav-dashboard', 'nav-daily-report', 'nav-monthly-plan', 'nav-monthly-outcome', 'nav-advice']],
  [['supervisor'], ['nav-dashboard', 'nav-supervisor-dashboard', 'nav-notifications', 'nav-profile']],
  [['org_admin', 'platform_admin'], ['nav-dashboard', 'nav-supervisor-dashboard', 'nav-people', 'nav-audit-log']],
];

export function getVisibleMobileNavItems(roles: SystemRole[]): NavigationItem[] {
  const visible = NAVIGATION_ITEMS.filter((item) => canAccessNavigationItem(roles, item));
  const chosen = MOBILE_ITEMS.find(([forRoles]) => forRoles.some((role) => roles.includes(role)));
  return chosen ? visible.filter((item) => chosen[1].includes(item.id)) : visible.slice(0, 5);
}

/** Which of the items the address belongs to, or -1. A page below an item counts as that item. */
export function openItemIndex(items: NavigationItem[], pathname: string): number {
  return items.findIndex(({ href, section = href }) => pathname === section || pathname.startsWith(`${section}/`));
}
