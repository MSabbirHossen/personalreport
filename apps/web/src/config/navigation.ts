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
  requiredRoles?: SystemRole[];
  group: 'student' | 'supervisor' | 'admin' | 'common';
  order: number;
}

export interface NavigationGroup {
  id: 'student' | 'supervisor' | 'admin' | 'common';
  groupTitleKey: string;
  items: NavigationItem[];
}

/**
 * Registry of all navigation items across the application.
 */
export const NAVIGATION_ITEMS: NavigationItem[] = [
  // Student / Personal Reporting Items
  {
    id: 'nav-dashboard',
    labelKey: 'nav.home',
    href: '/app/home',
    icon: LayoutDashboard,
    group: 'common',
    order: 1,
  },
  {
    id: 'nav-daily-report',
    labelKey: 'nav.dailyReport',
    href: '/app/reports/daily',
    icon: CalendarCheck,
    requiredPermissions: [PERMISSIONS.DAILY_REPORT_READ_OWN],
    group: 'student',
    order: 2,
  },
  {
    id: 'nav-monthly-plan',
    labelKey: 'nav.monthlyPlan',
    href: '/app/reports/monthly-plan',
    icon: Target,
    requiredPermissions: [PERMISSIONS.MONTHLY_PLAN_READ_OWN],
    group: 'student',
    order: 3,
  },
  {
    id: 'nav-monthly-outcome',
    labelKey: 'nav.monthlyReport',
    href: '/app/reports/monthly-outcome',
    icon: FileSpreadsheet,
    requiredPermissions: [PERMISSIONS.MONTHLY_OUTCOME_READ_OWN],
    group: 'student',
    order: 4,
  },
  {
    id: 'nav-advice',
    labelKey: 'nav.advice',
    href: '/app/advice',
    icon: MessageSquareQuote,
    requiredPermissions: [PERMISSIONS.ADVICE_READ_OWN],
    group: 'student',
    order: 5,
  },

  // Supervisor Items
  {
    id: 'nav-supervisor-dashboard',
    labelKey: 'nav.review',
    href: '/supervisor/dashboard',
    section: '/supervisor',
    icon: ClipboardCheck,
    requiredPermissions: [PERMISSIONS.SUPERVISOR_DASHBOARD_READ],
    group: 'supervisor',
    order: 10,
  },

  // Organization Administration Items
  {
    id: 'nav-people',
    labelKey: 'nav.people',
    href: '/organization/people',
    icon: Users,
    requiredPermissions: [PERMISSIONS.ORG_USERS_READ],
    group: 'admin',
    order: 19,
  },
  {
    id: 'nav-audit-log',
    labelKey: 'nav.auditLog',
    href: '/organization/audit-log',
    icon: ShieldAlert,
    requiredPermissions: [PERMISSIONS.ORG_AUDIT_READ],
    group: 'admin',
    order: 20,
  },

  // User Profile (accessible to all authenticated active users)
  {
    id: 'nav-notifications',
    labelKey: 'nav.notifications',
    href: '/app/notifications',
    icon: Bell,
    requiredPermissions: [PERMISSIONS.NOTIFICATIONS_READ_OWN],
    group: 'common',
    order: 30,
  },
  {
    id: 'nav-profile',
    labelKey: 'nav.profile',
    href: '/app/profile',
    icon: User,
    requiredPermissions: [PERMISSIONS.PROFILE_READ_OWN],
    group: 'common',
    order: 31,
  },
  {
    id: 'nav-settings',
    labelKey: 'nav.settings',
    href: '/app/settings',
    icon: Settings,
    requiredPermissions: [PERMISSIONS.PROFILE_READ_OWN],
    group: 'common',
    order: 32,
  },
  {
    id: 'nav-developer',
    labelKey: 'nav.developerInfo',
    href: '/app/developer',
    icon: Code2,
    group: 'common',
    order: 33,
  },
];

/**
 * Checks whether a given role set is permitted to access a navigation item.
 */
export function canAccessNavigationItem(
  userRoles: SystemRole[],
  item: NavigationItem
): boolean {
  if (!userRoles || userRoles.length === 0) {
    // If an item has NO required roles and NO required permissions (e.g. common nav links like Dashboard and Developer Info), allow access
    const hasRequiredPerms = Boolean(item.requiredPermissions && item.requiredPermissions.length > 0);
    const hasRequiredRoles = Boolean(item.requiredRoles && item.requiredRoles.length > 0);
    return !hasRequiredPerms && !hasRequiredRoles;
  }

  // Permission checks are primary
  if (item.requiredPermissions && item.requiredPermissions.length > 0) {
    if (!hasAllPermissions(userRoles, item.requiredPermissions)) {
      return false;
    }
  }

  // Genuine role constraints if specified
  if (item.requiredRoles && item.requiredRoles.length > 0) {
    if (!userRoles.some((r) => item.requiredRoles!.includes(r))) {
      return false;
    }
  }

  return true;
}

/**
 * Returns grouped navigation items authorized for the user's roles.
 */
export function getVisibleNavigationGroups(userRoles: SystemRole[]): NavigationGroup[] {
  const groups: Record<'student' | 'supervisor' | 'admin' | 'common', NavigationItem[]> = {
    common: [],
    student: [],
    supervisor: [],
    admin: [],
  };

  for (const item of NAVIGATION_ITEMS) {
    if (canAccessNavigationItem(userRoles, item)) {
      groups[item.group].push(item);
    }
  }

  // Sort each group by configured order
  for (const k of Object.keys(groups) as Array<'student' | 'supervisor' | 'admin' | 'common'>) {
    groups[k].sort((a, b) => a.order - b.order);
  }

  const result: NavigationGroup[] = [];

  // 1. Common / Main Menu (if contains items)
  if (groups.common.length > 0) {
    result.push({
      id: 'common',
      groupTitleKey: 'nav.general',
      items: groups.common,
    });
  }

  // 2. Student reporting menu
  if (groups.student.length > 0) {
    result.push({
      id: 'student',
      groupTitleKey: 'nav.myReports',
      items: groups.student,
    });
  }

  // 3. Supervisor oversight menu
  if (groups.supervisor.length > 0) {
    result.push({
      id: 'supervisor',
      groupTitleKey: 'nav.supervising',
      items: groups.supervisor,
    });
  }

  // 4. Admin menu
  if (groups.admin.length > 0) {
    result.push({
      id: 'admin',
      groupTitleKey: 'nav.administration',
      items: groups.admin,
    });
  }

  return result;
}

/**
 * Returns authorized bottom mobile navigation items (up to 5 items).
 */
export function getVisibleMobileNavItems(userRoles: SystemRole[]): NavigationItem[] {
  const visible = NAVIGATION_ITEMS.filter((item) => canAccessNavigationItem(userRoles, item));

  // Determine top 5 primary links based on user roles
  if (userRoles.includes('student')) {
    const studentIds = ['nav-dashboard', 'nav-daily-report', 'nav-monthly-plan', 'nav-monthly-outcome', 'nav-advice'];
    return visible.filter((i) => studentIds.includes(i.id)).sort((a, b) => a.order - b.order);
  }

  if (userRoles.includes('supervisor')) {
    const supervisorIds = ['nav-dashboard', 'nav-supervisor-dashboard', 'nav-notifications', 'nav-profile'];
    return visible.filter((i) => supervisorIds.includes(i.id)).sort((a, b) => a.order - b.order);
  }

  if (userRoles.includes('org_admin') || userRoles.includes('platform_admin')) {
    const adminIds = ['nav-dashboard', 'nav-supervisor-dashboard', 'nav-people', 'nav-audit-log'];
    return visible.filter((i) => adminIds.includes(i.id)).sort((a, b) => a.order - b.order);
  }

  return visible.slice(0, 5);
}

/**
 * Which of the items the address belongs to, or -1. A page below an item counts as that item.
 */
export function openItemIndex(items: NavigationItem[], pathname: string): number {
  return items.findIndex(({ href, section = href }) => pathname === section || pathname.startsWith(`${section}/`));
}
