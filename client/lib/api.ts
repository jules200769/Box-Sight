import { supabase } from './supabase';
import * as FileSystem from 'expo-file-system/legacy';
import { decode } from 'base64-arraybuffer';

// Re-export types from supabase-sessions for backward compatibility
export type { SessionType, SessionClient as Session, CreateSessionInput } from './supabase-sessions';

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

// Generic fetch wrapper with auth headers (still needed for AI analysis endpoints)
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
    const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
    const errorMessage = errorData.details || errorData.error || `HTTP ${response.status}`;
    throw new Error(errorMessage);
  }

  return response;
}

export interface Stats {
  totalSessions: number;
  totalMinutes: number;
  avgScore: number;
  byType: Array<{
    type: 'training' | 'sparring' | 'shadow';
    count: number;
    totalMinutes: number;
    avgScore: number;
  }>;
}

// Analysis result from AI
export interface AnalysisResult {
  summary: string;
  stats: {
    punchesThrown: number;
    defensiveMoves: number;
    footworkScore: number;
    timing: number;
  };
  techniques: Array<{
    name: string;
    count: number;
    quality: 'Excellent' | 'Good' | 'Needs Work';
  }>;
  userStyle: {
    stance: 'Orthodox' | 'Southpaw';
    strengths: string[];
    weaknesses: string[];
    overallRating: number;
  };
  recommendations: string[];
}

// API functions - only backend-dependent operations remain
export const api = {
  // Stats (still via backend for now)
  getStats: async (): Promise<Stats> => {
    const response = await fetchWithAuth('/api/stats');
    return response.json();
  },

  // Video Analysis
  uploadVideoToStorage: async (localUri: string): Promise<string> => {
    const userId = await getUserId();
    if (!userId) {
      throw new Error('User not authenticated');
    }

    // Generate unique filename
    const timestamp = Date.now();
    const filename = `${userId}/${timestamp}.mp4`;

    // Read file as base64 using expo-file-system (React Native compatible)
    const base64 = await FileSystem.readAsStringAsync(localUri, {
      encoding: 'base64',
    });

    // Decode base64 to ArrayBuffer for Supabase
    const arrayBuffer = decode(base64);

    // Upload to Supabase Storage
    const { data, error } = await supabase.storage
      .from('videos')
      .upload(filename, arrayBuffer, {
        contentType: 'video/mp4',
        upsert: false,
      });

    if (error) {
      throw new Error(`Failed to upload video: ${error.message}`);
    }

    // Get public URL
    const {
      data: { publicUrl },
    } = supabase.storage.from('videos').getPublicUrl(data.path);

    return publicUrl;
  },

  analyzeSession: async (
    sessionId: string,
    videoUrl: string
  ): Promise<AnalysisResult> => {
    const response = await fetchWithAuth(`/api/sessions/${sessionId}/analyze`, {
      method: 'POST',
      body: JSON.stringify({ videoUrl }),
    });
    return response.json();
  },

  getSessionAnalysis: async (sessionId: string): Promise<AnalysisResult | null> => {
    try {
      const response = await fetchWithAuth(`/api/sessions/${sessionId}/analysis`);
      return response.json();
    } catch {
      // Return null if no analysis exists
      return null;
    }
  },
};
