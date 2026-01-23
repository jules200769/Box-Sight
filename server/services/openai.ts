const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const OPENAI_API_URL = 'https://api.openai.com/v1/chat/completions';

// Structured analysis result interface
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

const SYSTEM_PROMPT = `You are a boxing analysis AI that converts raw video analysis text into structured JSON data.

You will receive raw analysis text from a video analysis system. Your job is to extract and structure this information into a specific JSON format.

IMPORTANT: You must respond ONLY with valid JSON, no additional text or markdown.

The JSON structure must be:
{
  "summary": "A 2-3 sentence summary of the session performance",
  "stats": {
    "punchesThrown": <total number of punches, integer>,
    "defensiveMoves": <total defensive movements, integer>,
    "footworkScore": <1-10 score, integer>,
    "timing": <1-10 score, integer>
  },
  "techniques": [
    { "name": "Jab", "count": <number>, "quality": "Excellent" | "Good" | "Needs Work" },
    { "name": "Cross", "count": <number>, "quality": "Excellent" | "Good" | "Needs Work" },
    { "name": "Hook", "count": <number>, "quality": "Excellent" | "Good" | "Needs Work" },
    { "name": "Uppercut", "count": <number>, "quality": "Excellent" | "Good" | "Needs Work" }
  ],
  "userStyle": {
    "stance": "Orthodox" | "Southpaw",
    "strengths": ["strength 1", "strength 2", "strength 3"],
    "weaknesses": ["weakness 1", "weakness 2", "weakness 3"],
    "overallRating": <1-10 score based on overall performance, integer>
  },
  "recommendations": ["recommendation 1", "recommendation 2", "recommendation 3"]
}

Rules:
- All number fields must be integers
- Quality must be exactly one of: "Excellent", "Good", "Needs Work"
- Stance must be exactly: "Orthodox" or "Southpaw"
- Arrays should have exactly 3 items where specified
- If information is missing, make reasonable estimates based on context
- Ensure overallRating reflects the combined performance across all metrics`;

/**
 * Structure raw analysis text into JSON using OpenAI
 */
export async function structureAnalysisWithOpenAI(
  rawAnalysisText: string
): Promise<AnalysisResult> {
  if (!OPENAI_API_KEY) {
    throw new Error('OPENAI_API_KEY environment variable is not set');
  }

  try {
    const response = await fetch(OPENAI_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          {
            role: 'user',
            content: `Please structure the following boxing analysis into JSON:\n\n${rawAnalysisText}`,
          },
        ],
        temperature: 0.3,
        response_format: { type: 'json_object' },
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(
        `OpenAI API error: ${response.status} - ${JSON.stringify(errorData)}`
      );
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;

    if (!content) {
      throw new Error('No content in OpenAI response');
    }

    const analysisResult: AnalysisResult = JSON.parse(content);

    // Validate and sanitize the result
    return validateAnalysisResult(analysisResult);
  } catch (error) {
    console.error('OpenAI structuring error:', error);
    throw error;
  }
}

/**
 * Validate and sanitize the analysis result
 */
function validateAnalysisResult(result: AnalysisResult): AnalysisResult {
  // Ensure all required fields exist with defaults
  return {
    summary: result.summary || 'Analysis completed.',
    stats: {
      punchesThrown: Math.max(0, Math.round(result.stats?.punchesThrown || 0)),
      defensiveMoves: Math.max(0, Math.round(result.stats?.defensiveMoves || 0)),
      footworkScore: Math.min(10, Math.max(1, Math.round(result.stats?.footworkScore || 5))),
      timing: Math.min(10, Math.max(1, Math.round(result.stats?.timing || 5))),
    },
    techniques: (result.techniques || []).map((t) => ({
      name: t.name || 'Unknown',
      count: Math.max(0, Math.round(t.count || 0)),
      quality: validateQuality(t.quality),
    })),
    userStyle: {
      stance: result.userStyle?.stance === 'Southpaw' ? 'Southpaw' : 'Orthodox',
      strengths: ensureStringArray(result.userStyle?.strengths, 3),
      weaknesses: ensureStringArray(result.userStyle?.weaknesses, 3),
      overallRating: Math.min(
        10,
        Math.max(1, Math.round(result.userStyle?.overallRating || 5))
      ),
    },
    recommendations: ensureStringArray(result.recommendations, 3),
  };
}

function validateQuality(
  quality: string | undefined
): 'Excellent' | 'Good' | 'Needs Work' {
  if (quality === 'Excellent' || quality === 'Good' || quality === 'Needs Work') {
    return quality;
  }
  return 'Good';
}

function ensureStringArray(arr: unknown, minLength: number): string[] {
  if (!Array.isArray(arr)) {
    return Array(minLength).fill('Not available');
  }
  const result = arr.filter((item): item is string => typeof item === 'string');
  while (result.length < minLength) {
    result.push('Not available');
  }
  return result.slice(0, minLength);
}
