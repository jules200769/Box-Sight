import { createClient } from '@supabase/supabase-js';

// Server-side Supabase client with service role key
// This bypasses RLS for admin operations like deleting storage files
const supabaseUrl = process.env.SUPABASE_URL || process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl) {
  console.warn('Warning: SUPABASE_URL or EXPO_PUBLIC_SUPABASE_URL is not set');
}

if (!supabaseServiceKey) {
  console.warn('Warning: SUPABASE_SERVICE_ROLE_KEY is not set - storage operations will fail');
}

// Create admin client with service role key (bypasses RLS)
export const supabaseAdmin = createClient(supabaseUrl || '', supabaseServiceKey || '', {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

/**
 * Delete a video from Supabase Storage
 * @param videoUrl The public URL of the video (e.g., https://xxx.supabase.co/storage/v1/object/public/videos/userId/timestamp.mp4)
 */
export async function deleteVideoFromStorage(videoUrl: string): Promise<void> {
  if (!supabaseServiceKey) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is not configured');
  }

  // Parse the storage path from the URL
  // URL format: https://xxx.supabase.co/storage/v1/object/public/videos/{userId}/{timestamp}.mp4
  const urlPattern = /\/storage\/v1\/object\/public\/videos\/(.+)$/;
  const match = videoUrl.match(urlPattern);

  if (!match) {
    console.warn(`Could not parse storage path from URL: ${videoUrl}`);
    return;
  }

  const storagePath = match[1]; // e.g., "userId/timestamp.mp4"
  console.log(`Deleting video from Supabase Storage: ${storagePath}`);

  const { error } = await supabaseAdmin.storage.from('videos').remove([storagePath]);

  if (error) {
    // Log but don't throw - we still want to delete the database record
    console.error(`Failed to delete video from storage: ${error.message}`);
    throw error;
  }

  console.log(`Video deleted from Supabase Storage: ${storagePath}`);
}
