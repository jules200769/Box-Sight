import { SessionType } from '../db/schema';

const TWELVELABS_API_KEY = process.env.TWELVELABS_API_KEY;
const TWELVELABS_INDEX_ID = process.env.TWELVELABS_INDEX_ID;
const TWELVELABS_API_URL = 'https://api.twelvelabs.io/v1.3';

// Polling configuration
const POLL_INTERVAL_MS = 5000; // 5 seconds
const MAX_POLL_ATTEMPTS = 60; // 5 minutes max wait time

// Custom prompts for each session type
const analysisPrompts: Record<SessionType, string> = {
  training: `Analyze this boxing training video in detail. Please provide:
1. Count all punches by type (jab, cross, hook, uppercut) - be specific with numbers
2. Count defensive movements (slips, rolls, blocks, parries)
3. Evaluate footwork quality (1-10 scale) - lateral movement, pivots, stance transitions
4. Evaluate timing and rhythm (1-10 scale)
5. Identify the boxer's stance (orthodox or southpaw)
6. List 3 specific strengths observed
7. List 3 specific areas needing improvement
8. Provide 3 actionable training recommendations

Be detailed and specific with counts and observations.`,

  sparring: `Analyze this boxing sparring session in detail. Please provide:
1. Count all punches thrown by type (jab, cross, hook, uppercut)
2. Count defensive movements and reactions
3. Evaluate footwork and ring generalship (1-10 scale)
4. Evaluate timing and counter-punching ability (1-10 scale)
5. Identify the boxer's stance (orthodox or southpaw)
6. List 3 specific strengths observed (reaction time, distance management, etc.)
7. List 3 specific weaknesses or vulnerabilities
8. Provide 3 tactical recommendations for improvement

Focus on fight IQ, reactions, and tactical execution.`,

  shadow: `Analyze this shadow boxing session in detail. Please provide:
1. Count all punches thrown by type (jab, cross, hook, uppercut)
2. Count defensive movements incorporated (slips, rolls, shoulder rolls)
3. Evaluate movement patterns and flow (1-10 scale)
4. Evaluate combination creativity and visualization (1-10 scale)
5. Identify the boxer's stance (orthodox or southpaw)
6. List 3 specific strengths observed (fluidity, combinations, etc.)
7. List 3 areas needing improvement
8. Provide 3 recommendations to enhance shadow boxing practice

Focus on movement quality, combination flow, and visualization technique.`,
};

export interface TwelveLabsAnalysisResult {
  rawText: string;
  sessionType: SessionType;
  videoId: string; // TwelveLabs video ID for cleanup on delete
}

/**
 * Helper function to wait/sleep
 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Step 1: Upload video to TwelveLabs index
 * Returns the task_id for tracking progress
 */
async function uploadVideoToIndex(videoUrl: string): Promise<string> {
  console.log('Uploading video to TwelveLabs index...');
  console.log('Video URL:', videoUrl);

  // TwelveLabs requires multipart/form-data for task creation
  const formData = new FormData();
  formData.append('index_id', TWELVELABS_INDEX_ID!);
  formData.append('video_url', videoUrl);

  const response = await fetch(`${TWELVELABS_API_URL}/tasks`, {
    method: 'POST',
    headers: {
      'x-api-key': TWELVELABS_API_KEY!,
      // Don't set Content-Type - fetch will set it automatically with boundary for FormData
    },
    body: formData,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(
      `TwelveLabs upload error: ${response.status} - ${JSON.stringify(errorData)}`
    );
  }

  const data = await response.json();
  console.log(`Task created with ID: ${data._id}`);
  return data._id;
}

/**
 * Step 2: Poll for task completion
 * Returns the video_id once indexing is complete
 */
async function waitForTaskCompletion(taskId: string): Promise<string> {
  console.log('Waiting for video indexing to complete...');

  for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt++) {
    const response = await fetch(`${TWELVELABS_API_URL}/tasks/${taskId}`, {
      method: 'GET',
      headers: {
        'x-api-key': TWELVELABS_API_KEY!,
      },
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(
        `TwelveLabs status check error: ${response.status} - ${JSON.stringify(errorData)}`
      );
    }

    const data = await response.json();
    const status = data.status;

    console.log(`Task status: ${status} (attempt ${attempt + 1}/${MAX_POLL_ATTEMPTS})`);

    if (status === 'ready') {
      console.log(`Video indexed successfully with video_id: ${data.video_id}`);
      return data.video_id;
    }

    if (status === 'failed') {
      throw new Error(`Video indexing failed: ${data.error_message || 'Unknown error'}`);
    }

    // Status is 'pending' or 'indexing', wait and retry
    await sleep(POLL_INTERVAL_MS);
  }

  throw new Error('Video indexing timed out after 5 minutes');
}

/**
 * Step 3: Generate analysis using the indexed video
 * Uses the /analyze endpoint (formerly /generate in older API versions)
 */
async function generateAnalysis(videoId: string, prompt: string): Promise<string> {
  console.log('Generating analysis with TwelveLabs...');

  const response = await fetch(`${TWELVELABS_API_URL}/analyze`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': TWELVELABS_API_KEY!,
    },
    body: JSON.stringify({
      video_id: videoId,
      prompt: prompt,
      temperature: 0.2,
      stream: false,
    }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(
      `TwelveLabs analyze error: ${response.status} - ${JSON.stringify(errorData)}`
    );
  }

  const data = await response.json();
  console.log('Analysis generated successfully');

  // Response format: { data: "analysis text" } or similar
  return data.data || data.text || data.response || JSON.stringify(data);
}

/**
 * Main function: Analyze a video using TwelveLabs Video Understanding API
 * This performs the full flow: upload -> wait for indexing -> generate analysis
 */
export async function analyzeVideoWithTwelveLabs(
  videoUrl: string,
  sessionType: SessionType
): Promise<TwelveLabsAnalysisResult> {
  // Validate environment variables
  if (!TWELVELABS_API_KEY) {
    throw new Error('TWELVELABS_API_KEY environment variable is not set');
  }

  if (!TWELVELABS_INDEX_ID) {
    throw new Error(
      'TWELVELABS_INDEX_ID environment variable is not set. ' +
        'Please create an index at dashboard.twelvelabs.io and add the index_id to your .env file.'
    );
  }

  const prompt = analysisPrompts[sessionType];

  try {
    // Step 1: Upload video to index
    const taskId = await uploadVideoToIndex(videoUrl);

    // Step 2: Wait for indexing to complete
    const videoId = await waitForTaskCompletion(taskId);

    // Step 3: Generate analysis
    const analysisText = await generateAnalysis(videoId, prompt);

    return {
      rawText: analysisText,
      sessionType,
      videoId, // Return for storage in database
    };
  } catch (error) {
    console.error('TwelveLabs analysis error:', error);
    throw error;
  }
}

/**
 * Delete a video from the TwelveLabs index
 * Used for cleanup when a session is deleted
 */
export async function deleteVideoFromTwelveLabs(videoId: string): Promise<void> {
  if (!TWELVELABS_API_KEY) {
    throw new Error('TWELVELABS_API_KEY environment variable is not set');
  }

  if (!TWELVELABS_INDEX_ID) {
    throw new Error('TWELVELABS_INDEX_ID environment variable is not set');
  }

  console.log(`Deleting video ${videoId} from TwelveLabs index...`);

  const response = await fetch(
    `${TWELVELABS_API_URL}/indexes/${TWELVELABS_INDEX_ID}/videos/${videoId}`,
    {
      method: 'DELETE',
      headers: {
        'x-api-key': TWELVELABS_API_KEY,
      },
    }
  );

  if (!response.ok) {
    // 404 means video already deleted or doesn't exist - that's fine
    if (response.status === 404) {
      console.log(`Video ${videoId} not found in TwelveLabs (already deleted or never existed)`);
      return;
    }

    const errorData = await response.json().catch(() => ({}));
    throw new Error(
      `TwelveLabs delete error: ${response.status} - ${JSON.stringify(errorData)}`
    );
  }

  console.log(`Video ${videoId} deleted from TwelveLabs successfully`);
}
