import { unwrap } from '@runmon/api-client';
import type { NotificationSettings } from '@runmon/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/shared/lib/api';
import { gameKeys } from '@/shared/lib/query-keys';

export function useNotificationSettings() {
  return useQuery({
    queryKey: gameKeys.notificationSettings,
    queryFn: () => unwrap(api.GET('/api/v1/notifications/settings')),
  });
}

export function useUpdateNotificationSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: NotificationSettings) =>
      unwrap(api.PUT('/api/v1/notifications/settings', { body })),
    onSuccess: (settings) => queryClient.setQueryData(gameKeys.notificationSettings, settings),
  });
}
