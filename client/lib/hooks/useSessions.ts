import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, Session, CreateSessionInput } from '../api';

// Query keys
export const sessionKeys = {
  all: ['sessions'] as const,
  detail: (id: number) => ['sessions', id] as const,
};

// Get all sessions
export function useSessions() {
  return useQuery({
    queryKey: sessionKeys.all,
    queryFn: api.getSessions,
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
export function useSession(id: number) {
  return useQuery({
    queryKey: sessionKeys.detail(id),
    queryFn: () => api.getSession(id),
    enabled: !!id,
  });
}

// Create session
export function useCreateSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateSessionInput) => api.createSession(data),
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
      id: number;
      data: Partial<Pick<Session, 'duration' | 'score' | 'feedback' | 'videoUri'>>;
    }) => api.updateSession(id, data),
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
    mutationFn: (id: number) => api.deleteSession(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: sessionKeys.all });
      queryClient.invalidateQueries({ queryKey: ['stats'] });
    },
  });
}
