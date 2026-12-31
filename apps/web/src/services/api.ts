import { auth } from '../config/firebase.js';
import { getDevToken } from './devSession.js';

const API_PREFIX = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const API_BASE = `${API_PREFIX}/api/v1`;
const TIMEOUT_MS = 20_000;

export class ApiError extends Error {
  constructor(
    public code: string,
    public status = 0
  ) {
    super(code);
  }
}

/** Firebase keeps and refreshes the token itself, so it is never copied into localStorage. */
async function currentToken(forceRefresh = false): Promise<string | null> {
  return auth?.currentUser ? auth.currentUser.getIdToken(forceRefresh) : getDevToken();
}

async function fetchWithAuth<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const send = async (token: string | null) => {
    const headers = new Headers(options.headers);
    if (token) headers.set('Authorization', `Bearer ${token}`);
    if (options.body) headers.set('Content-Type', 'application/json');
    try {
      return await fetch(`${API_BASE}${endpoint}`, { ...options, headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
    } catch {
      throw new ApiError('NETWORK');
    }
  };

  let response = await send(await currentToken());
  if (response.status === 401 && auth?.currentUser) {
    response = await send(await currentToken(true));
  }

  const isJson = response.headers.get('content-type')?.includes('application/json');
  if (!isJson) throw new ApiError(response.ok || response.status >= 500 ? 'NETWORK' : 'NOT_FOUND', response.status);

  const data = await response.json();
  if (!response.ok) throw new ApiError(data.code || 'UNKNOWN', response.status);
  return data;
}

/** "?a=1&b=2", leaving out what is not set. */
const query = (params: Record<string, string | number | undefined> = {}): string => {
  const set = Object.entries(params).filter(([, value]) => value !== undefined && value !== '');
  return set.length > 0 ? `?${new URLSearchParams(set.map(([key, value]) => [key, String(value)]))}` : '';
};

export interface Member {
  id: string;
  userId: string;
  name: string;
  email: string;
  roles: string[];
  status: 'active' | 'suspended';
}

export interface Assignment {
  id: string;
  studentId: string;
  studentName: string;
  supervisorId: string;
  supervisorName: string;
}

export const api = {
  // Profile
  getMe: () => fetchWithAuth<{ user: any }>('/me'),
  updateProfile: (data: any) =>
    fetchWithAuth<{ success: boolean; message: string }>('/me', {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  exportMyData: () => fetchWithAuth<Record<string, unknown>>('/me/export'),
  deleteMyAccount: () =>
    fetchWithAuth<{ success: boolean }>('/me', { method: 'DELETE', body: JSON.stringify({ confirm: 'DELETE' }) }),

  // Daily Reports
  getDailyReportsForMonth: (monthKey: string) =>
    fetchWithAuth<{ month: string; reports: Record<string, any> }>(`/daily-reports?month=${monthKey}`),
  saveDailyReport: (dateKey: string, payload: any) =>
    fetchWithAuth<{ success: boolean; report: any }>(`/daily-reports/${dateKey}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  // Monthly Plan
  getMonthlyPlan: (monthKey: string) =>
    fetchWithAuth<any>(`/monthly-plans/${monthKey}`),
  saveMonthlyPlan: (monthKey: string, payload: any) =>
    fetchWithAuth<{ success: boolean; plan: any }>(`/monthly-plans/${monthKey}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  shareMonthlyPlan: (monthKey: string) =>
    fetchWithAuth<{ success: boolean; message: string }>(`/monthly-plans/${monthKey}/share`, {
      method: 'POST',
    }),

  // Monthly Outcome
  getMonthlyOutcome: (monthKey: string) =>
    fetchWithAuth<any>(`/monthly-outcomes/${monthKey}`),
  saveMonthlyOutcome: (monthKey: string, payload: any) =>
    fetchWithAuth<{ success: boolean; outcome: any }>(`/monthly-outcomes/${monthKey}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  submitMonthlyOutcome: (monthKey: string) =>
    fetchWithAuth<{ success: boolean; message: string }>(`/monthly-outcomes/${monthKey}/submit`, {
      method: 'POST',
    }),

  // Advice & Mentorship
  getAdvice: (params?: { studentId: string }) => fetchWithAuth<{ advice: any[] }>(`/advice${query(params)}`),
  acknowledgeAdvice: (id: string) =>
    fetchWithAuth<{ success: boolean; message: string }>(`/advice/${id}/acknowledge`, {
      method: 'POST',
    }),
  replyAdvice: (id: string, body: string) =>
    fetchWithAuth<{ success: boolean; message: string; reply: any }>(`/advice/${id}/reply`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    }),

  // Notifications
  getNotifications: () =>
    fetchWithAuth<{ notifications: any[]; unreadCount: number }>('/notifications'),
  markNotificationRead: (id: string) =>
    fetchWithAuth<{ success: boolean; message: string }>(`/notifications/${id}/read`, {
      method: 'PATCH',
    }),
  markAllNotificationsRead: () =>
    fetchWithAuth<{ success: boolean; message: string; updatedCount: number }>(
      '/notifications/read-all',
      { method: 'POST' }
    ),

  // Supervisor Dashboard & Review
  getSupervisorDashboard: () =>
    fetchWithAuth<{ summary: any }>('/supervisor/dashboard'),
  getSupervisorQueue: (params: { monthKey?: string; status: string; page: number; limit: number }) =>
    fetchWithAuth<{ queue: any[]; total: number }>(`/supervisor/queue${query(params)}`),
  getSupervisorStudents: () =>
    fetchWithAuth<{ students: any[] }>('/supervisor/students'),
  getSupervisorStudentReports: (studentId: string) =>
    fetchWithAuth<{ studentId: string; studentName: string; reports: any[]; plans: any[] }>(`/supervisor/students/${studentId}/reports`),
  getSupervisorReportDetail: (outcomeId: string) =>
    fetchWithAuth<{ outcome: any; student: any; plan: any; adviceHistory: any[] }>(
      `/supervisor/reports/${outcomeId}`
    ),
  submitSupervisorReview: (
    outcomeId: string,
    payload: { action: 'acknowledge' | 'return'; feedback?: string; revision?: number }
  ) =>
    fetchWithAuth<{ success: boolean; message: string; status: string; reviewedAt: string; revision: number }>(
      `/supervisor/reviews/${outcomeId}`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  postSupervisorAdvice: (payload: {
    studentId: string;
    targetType: 'plan' | 'outcome' | 'general';
    targetId?: string;
    monthKey?: string;
    body: string;
  }) =>
    fetchWithAuth<{ success: boolean; advice: any }>('/supervisor/advice', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Memberships & Invitations
  getMemberships: () =>
    fetchWithAuth<{ memberships: { organization?: { nameBn?: string; nameEn?: string } }[] }>('/me/memberships'),
  getInvitation: (token: string) =>
    fetchWithAuth<{ valid: boolean; invitation: any; organization: any }>(`/invitations/${token}`),
  acceptInvitation: (token: string) =>
    fetchWithAuth<{ success: boolean; message: string; membership: any }>(`/invitations/${token}/accept`, {
      method: 'POST',
    }),
  getOrganizationInvitations: () =>
    fetchWithAuth<{ invitations: any[] }>('/organization/invitations'),
  createInvitation: (payload: any) =>
    fetchWithAuth<{ success: boolean; invitation: any }>('/organization/invitations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  revokeInvitation: (id: string) =>
    fetchWithAuth<{ success: boolean; message: string }>(`/organization/invitations/${id}`, {
      method: 'DELETE',
    }),

  // Members & supervisor assignments
  getMembers: () => fetchWithAuth<{ users: Member[] }>('/organization/users'),
  updateMember: (userId: string, payload: { roles?: string[]; status?: 'active' | 'suspended' }) =>
    fetchWithAuth<{ success: boolean }>(`/organization/users/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  getAssignments: () => fetchWithAuth<{ assignments: Assignment[] }>('/organization/assignments'),
  createAssignment: (payload: { studentId: string; supervisorId: string }) =>
    fetchWithAuth<{ success: boolean }>('/organization/assignments', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  removeAssignment: (id: string) =>
    fetchWithAuth<{ success: boolean }>(`/organization/assignments/${id}`, { method: 'DELETE' }),

  // Activity log
  getAuditEvents: (params: { from?: string; to?: string; actorId?: string; action?: string; limit: number; offset: number }) =>
    fetchWithAuth<{ events: any[]; total: number }>(`/organization/audit-events${query(params)}`),
};
