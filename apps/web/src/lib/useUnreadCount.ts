import { useQuery } from '@tanstack/react-query';
import { api } from '../services/api.js';

export const notificationsQuery = {
  queryKey: ['notifications'],
  queryFn: () => api.getNotifications(),
  refetchInterval: 60_000,
};

export const useUnreadCount = () => useQuery(notificationsQuery).data?.unreadCount ?? 0;
