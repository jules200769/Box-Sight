import { supabase } from './supabase';

// Get the API base URL from environment or use localhost for development
const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5000';

// Helper to get current user ID
async function getUserId(): Promise<string | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.id ?? null;
}

// Generic fetch wrapper with auth headers
async function fetchWithAuth(
  endpoint: string,
  options: RequestInit = {}
): Promise<Response> {
  const userId = await getUserId();

  if (!userId) {
    throw new Error('User not authenticated');
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'x-user-id': userId,
      ...options.headers,
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Unknown error' }));
    throw new Error(error.error || `HTTP ${response.status}`);
  }

  return response;
}

// Session types
export type SessionType = 'training' | 'sparring' | 'shadow';

export interface Session {
  id: number;
  userId: string;
  type: SessionType;
  duration: number;
  score: number | null;
  videoUri: string | null;
  feedback: string | null;
  createdAt: string;
}

export interface Stats {
  totalSessions: number;
  totalMinutes: number;
  avgScore: number;
  byType: Array<{
    type: SessionType;
    count: number;
    totalMinutes: number;
    avgScore: number;
  }>;
}

export interface CreateSessionInput {
  type: SessionType;
  duration?: number;
  videoUri?: string;
}

// API functions
export const api = {
  // Sessions
  getSessions: async (): Promise<Session[]> => {
    const response = await fetchWithAuth('/api/sessions');
    return response.json();
  },

  getSession: async (id: number): Promise<Session> => {
    const response = await fetchWithAuth(`/api/sessions/${id}`);
    return response.json();
  },

  createSession: async (data: CreateSessionInput): Promise<Session> => {
    const response = await fetchWithAuth('/api/sessions', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    return response.json();
  },

  updateSession: async (
    id: number,
    data: Partial<Pick<Session, 'duration' | 'score' | 'feedback' | 'videoUri'>>
  ): Promise<Session> => {
    const response = await fetchWithAuth(`/api/sessions/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
    return response.json();
  },

  deleteSession: async (id: number): Promise<void> => {
    await fetchWithAuth(`/api/sessions/${id}`, {
      method: 'DELETE',
    });
  },

  // Stats
  getStats: async (): Promise<Stats> => {
    const response = await fetchWithAuth('/api/stats');
    return response.json();
  },
};
