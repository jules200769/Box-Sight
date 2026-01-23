import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { sessionsApi, SessionClient, CreateSessionInput } from '../supabase-sessions';

// Re-export types for convenience
export type { SessionClient as Session, CreateSessionInput };

// Query keys
export const sessionKeys = {
  all: ['sessions'] as const,
  detail: (id: string) => ['sessions', id] as const,
};

// Get all sessions
export function useSessions() {
  return useQuery({
    queryKey: sessionKeys.all,
    queryFn: sessionsApi.getSessions,
  });
}

// Get recent sessions (limited)
export function useRecentSessions(limit: number = 3) {
  const query = useSessions();

  return {
    ...query,
    data: query.data?.slice(0, limit),
  };
}

// Get single session
export function useSession(id: string) {
  return useQuery({
    queryKey: sessionKeys.detail(id),
    queryFn: () => sessionsApi.getSession(id),
    enabled: !!id,
  });
}

// Create session
export function useCreateSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateSessionInput) => sessionsApi.createSession(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: sessionKeys.all });
      queryClient.invalidateQueries({ queryKey: ['stats'] });
    },
  });
}

// Update session
export function useUpdateSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: Partial<Pick<SessionClient, 'duration' | 'score' | 'feedback' | 'videoUri'>>;
    }) => sessionsApi.updateSession(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: sessionKeys.all });
      queryClient.invalidateQueries({ queryKey: sessionKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: ['stats'] });
    },
  });
}

// Delete session
export function useDeleteSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => sessionsApi.deleteSession(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: sessionKeys.all });
      queryClient.invalidateQueries({ queryKey: ['stats'] });
    },
  });
}
