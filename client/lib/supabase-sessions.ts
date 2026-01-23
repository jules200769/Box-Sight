import { supabase } from './supabase';

// Get the API base URL from environment or use localhost for development
const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5000';

// Session types
export type SessionType = 'training' | 'sparring' | 'shadow';

export interface Session {
  id: string;
  user_id: string;
  type: SessionType;
  duration: number;
  score: number | null;
  video_uri: string | null;
  feedback: string | null;
  created_at: string;
}

// Camelcase version for client-side use
export interface SessionClient {
  id: string;
  userId: string;
  type: SessionType;
  duration: number;
  score: number | null;
  videoUri: string | null;
  feedback: string | null;
  createdAt: string;
}

export interface CreateSessionInput {
  type: SessionType;
  duration?: number;
  videoUri?: string;
}

// Transform snake_case DB response to camelCase for client
function transformSession(session: Session): SessionClient {
  return {
    id: session.id,
    userId: session.user_id,
    type: session.type,
    duration: session.duration,
    score: session.score,
    videoUri: session.video_uri,
    feedback: session.feedback,
    createdAt: session.created_at,
  };
}

// Direct Supabase session operations
// Note: RLS (Row Level Security) handles authorization automatically
// The auth.uid() function in RLS policies reads the user ID from the JWT
export const sessionsApi = {
  // Get all sessions for the current user
  // RLS automatically filters by user_id based on JWT
  getSessions: async (): Promise<SessionClient[]> => {
    const { data, error } = await supabase
      .from('sessions')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      throw new Error(`Failed to fetch sessions: ${error.message}`);
    }

    return (data || []).map(transformSession);
  },

  // Get a single session by ID
  // RLS automatically ensures user can only access their own sessions
  getSession: async (id: string): Promise<SessionClient> => {
    const { data, error } = await supabase
      .from('sessions')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      throw new Error(`Failed to fetch session: ${error.message}`);
    }

    return transformSession(data);
  },

  // Create a new session
  // Uses cached session (fast) instead of getUser (slow server call)
  createSession: async (input: CreateSessionInput): Promise<SessionClient> => {
    // Use getSession() for cached local session - much faster than getUser()
    const { data: { session } } = await supabase.auth.getSession();

    if (!session?.user) {
      throw new Error('User not authenticated');
    }

    const { data, error } = await supabase
      .from('sessions')
      .insert({
        user_id: session.user.id,
        type: input.type,
        duration: input.duration ?? 0,
        video_uri: input.videoUri ?? null,
      })
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to create session: ${error.message}`);
    }

    return transformSession(data);
  },

  // Update a session
  // RLS automatically ensures user can only update their own sessions
  updateSession: async (
    id: string,
    updates: Partial<Pick<SessionClient, 'duration' | 'score' | 'feedback' | 'videoUri'>>
  ): Promise<SessionClient> => {
    // Transform camelCase to snake_case for DB
    const dbUpdates: Record<string, unknown> = {};
    if (updates.duration !== undefined) dbUpdates.duration = updates.duration;
    if (updates.score !== undefined) dbUpdates.score = updates.score;
    if (updates.feedback !== undefined) dbUpdates.feedback = updates.feedback;
    if (updates.videoUri !== undefined) dbUpdates.video_uri = updates.videoUri;

    const { data, error } = await supabase
      .from('sessions')
      .update(dbUpdates)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to update session: ${error.message}`);
    }

    return transformSession(data);
  },

  // Delete a session
  // Goes through server API to clean up videos from Supabase Storage and TwelveLabs
  deleteSession: async (id: string): Promise<void> => {
    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) {
      throw new Error('User not authenticated');
    }

    const response = await fetch(`${API_BASE_URL}/api/sessions/${id}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'x-user-id': user.id,
      },
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(`Failed to delete session: ${errorData.error || response.statusText}`);
    }
  },
};
