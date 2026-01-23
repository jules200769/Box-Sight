import { Router } from 'express';
import { eq, desc, and } from 'drizzle-orm';
import { db, sessions, sessionAnalysis, insertSessionSchema, SessionType } from '../db';
import { z } from 'zod';
import { analyzeVideoWithTwelveLabs, deleteVideoFromTwelveLabs } from '../services/twelvelabs';
import { structureAnalysisWithOpenAI, AnalysisResult } from '../services/openai';
import { deleteVideoFromStorage } from '../services/supabase';

const router = Router();

// GET /api/sessions - Get all sessions for a user
router.get('/', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'] as string;

    if (!userId) {
      return res.status(401).json({ error: 'User ID required' });
    }

    const userSessions = await db
      .select()
      .from(sessions)
      .where(eq(sessions.userId, userId))
      .orderBy(desc(sessions.createdAt));

    res.json(userSessions);
  } catch (error) {
    console.error('Error fetching sessions:', error);
    res.status(500).json({ error: 'Failed to fetch sessions' });
  }
});

// GET /api/sessions/:id - Get a single session
router.get('/:id', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'] as string;
    const sessionId = req.params.id;

    if (!userId) {
      return res.status(401).json({ error: 'User ID required' });
    }

    const [session] = await db
      .select()
      .from(sessions)
      .where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId)));

    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    res.json(session);
  } catch (error) {
    console.error('Error fetching session:', error);
    res.status(500).json({ error: 'Failed to fetch session' });
  }
});

// POST /api/sessions - Create a new session
router.post('/', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'] as string;

    if (!userId) {
      return res.status(401).json({ error: 'User ID required' });
    }

    const body = insertSessionSchema.parse({
      ...req.body,
      userId,
    });

    const [newSession] = await db.insert(sessions).values(body).returning();

    res.status(201).json(newSession);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors });
    }
    console.error('Error creating session:', error);
    res.status(500).json({ error: 'Failed to create session' });
  }
});

// DELETE /api/sessions/:id - Delete a session and cleanup associated videos
router.delete('/:id', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'] as string;
    const sessionId = req.params.id;

    if (!userId) {
      return res.status(401).json({ error: 'User ID required' });
    }

    // Step 1: Get the session first to retrieve video URLs for cleanup
    const [session] = await db
      .select()
      .from(sessions)
      .where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId)));

    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    // Step 2: Clean up Supabase Storage video (if exists)
    if (session.videoUri) {
      try {
        await deleteVideoFromStorage(session.videoUri);
        console.log(`Deleted video from Supabase Storage for session ${sessionId}`);
      } catch (storageError) {
        // Log but continue - database record should still be deleted
        console.error(`Failed to delete video from storage for session ${sessionId}:`, storageError);
      }
    }

    // Step 3: Clean up TwelveLabs video (if exists)
    if (session.twelveLabsVideoId) {
      try {
        await deleteVideoFromTwelveLabs(session.twelveLabsVideoId);
        console.log(`Deleted video from TwelveLabs for session ${sessionId}`);
      } catch (twelveLabsError) {
        // Log but continue - database record should still be deleted
        console.error(`Failed to delete video from TwelveLabs for session ${sessionId}:`, twelveLabsError);
      }
    }

    // Step 4: Delete the database record
    const [deleted] = await db
      .delete(sessions)
      .where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId)))
      .returning();

    console.log(`Session ${sessionId} deleted successfully`);
    res.json({ success: true, deleted });
  } catch (error) {
    console.error('Error deleting session:', error);
    res.status(500).json({ error: 'Failed to delete session' });
  }
});

// PATCH /api/sessions/:id - Update a session (for AI analysis results)
router.patch('/:id', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'] as string;
    const sessionId = req.params.id;

    if (!userId) {
      return res.status(401).json({ error: 'User ID required' });
    }

    const { score, feedback, duration, videoUri } = req.body;

    const [updated] = await db
      .update(sessions)
      .set({
        ...(score !== undefined && { score }),
        ...(feedback !== undefined && { feedback }),
        ...(duration !== undefined && { duration }),
        ...(videoUri !== undefined && { videoUri }),
      })
      .where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId)))
      .returning();

    if (!updated) {
      return res.status(404).json({ error: 'Session not found' });
    }

    res.json(updated);
  } catch (error) {
    console.error('Error updating session:', error);
    res.status(500).json({ error: 'Failed to update session' });
  }
});

// POST /api/sessions/:id/analyze - Analyze session video with AI
router.post('/:id/analyze', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'] as string;
    const sessionId = req.params.id;
    const { videoUrl } = req.body;

    if (!userId) {
      return res.status(401).json({ error: 'User ID required' });
    }

    if (!videoUrl) {
      return res.status(400).json({ error: 'Video URL is required' });
    }

    // Get the session to verify ownership and get type
    const [session] = await db
      .select()
      .from(sessions)
      .where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId)));

    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    console.log(`Starting AI analysis for session ${sessionId} (${session.type})`);

    // Step 1: Analyze video with TwelveLabs
    const twelveLabsResult = await analyzeVideoWithTwelveLabs(
      videoUrl,
      session.type as SessionType
    );

    console.log('TwelveLabs analysis complete, structuring with OpenAI...');

    // Step 2: Structure the analysis with OpenAI
    const structuredAnalysis: AnalysisResult =
      await structureAnalysisWithOpenAI(twelveLabsResult.rawText);

    console.log('OpenAI structuring complete, saving to database...');

    // Step 3: Check if analysis already exists for this session
    const [existingAnalysis] = await db
      .select()
      .from(sessionAnalysis)
      .where(eq(sessionAnalysis.sessionId, sessionId));

    let savedAnalysis;

    if (existingAnalysis) {
      // Update existing analysis
      [savedAnalysis] = await db
        .update(sessionAnalysis)
        .set({
          summary: structuredAnalysis.summary,
          punchesThrown: structuredAnalysis.stats.punchesThrown,
          defensiveMoves: structuredAnalysis.stats.defensiveMoves,
          footworkScore: structuredAnalysis.stats.footworkScore,
          timing: structuredAnalysis.stats.timing,
          techniques: JSON.stringify(structuredAnalysis.techniques),
          stance: structuredAnalysis.userStyle.stance,
          strengths: JSON.stringify(structuredAnalysis.userStyle.strengths),
          weaknesses: JSON.stringify(structuredAnalysis.userStyle.weaknesses),
          recommendations: JSON.stringify(structuredAnalysis.recommendations),
          overallRating: structuredAnalysis.userStyle.overallRating,
          analyzedAt: new Date(),
        })
        .where(eq(sessionAnalysis.id, existingAnalysis.id))
        .returning();
    } else {
      // Insert new analysis
      [savedAnalysis] = await db
        .insert(sessionAnalysis)
        .values({
          sessionId,
          summary: structuredAnalysis.summary,
          punchesThrown: structuredAnalysis.stats.punchesThrown,
          defensiveMoves: structuredAnalysis.stats.defensiveMoves,
          footworkScore: structuredAnalysis.stats.footworkScore,
          timing: structuredAnalysis.stats.timing,
          techniques: JSON.stringify(structuredAnalysis.techniques),
          stance: structuredAnalysis.userStyle.stance,
          strengths: JSON.stringify(structuredAnalysis.userStyle.strengths),
          weaknesses: JSON.stringify(structuredAnalysis.userStyle.weaknesses),
          recommendations: JSON.stringify(structuredAnalysis.recommendations),
          overallRating: structuredAnalysis.userStyle.overallRating,
        })
        .returning();
    }

    // Step 4: Update session score with overall rating and TwelveLabs video ID
    await db
      .update(sessions)
      .set({
        score: structuredAnalysis.userStyle.overallRating,
        feedback: structuredAnalysis.summary,
        twelveLabsVideoId: twelveLabsResult.videoId, // Save for cleanup on delete
      })
      .where(eq(sessions.id, sessionId));

    console.log(`Analysis saved for session ${sessionId} (TwelveLabs videoId: ${twelveLabsResult.videoId})`);

    // Return the structured analysis
    res.json(structuredAnalysis);
  } catch (error) {
    console.error('Error analyzing session:', error);
    res.status(500).json({
      error: 'Failed to analyze session',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// GET /api/sessions/:id/analysis - Get existing analysis for a session
router.get('/:id/analysis', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'] as string;
    const sessionId = req.params.id;

    if (!userId) {
      return res.status(401).json({ error: 'User ID required' });
    }

    // Verify session ownership
    const [session] = await db
      .select()
      .from(sessions)
      .where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId)));

    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    // Get analysis
    const [analysis] = await db
      .select()
      .from(sessionAnalysis)
      .where(eq(sessionAnalysis.sessionId, sessionId));

    if (!analysis) {
      return res.status(404).json({ error: 'Analysis not found' });
    }

    // Transform to structured format
    const structuredAnalysis: AnalysisResult = {
      summary: analysis.summary || '',
      stats: {
        punchesThrown: analysis.punchesThrown || 0,
        defensiveMoves: analysis.defensiveMoves || 0,
        footworkScore: analysis.footworkScore || 5,
        timing: analysis.timing || 5,
      },
      techniques: analysis.techniques ? JSON.parse(analysis.techniques) : [],
      userStyle: {
        stance: (analysis.stance as 'Orthodox' | 'Southpaw') || 'Orthodox',
        strengths: analysis.strengths ? JSON.parse(analysis.strengths) : [],
        weaknesses: analysis.weaknesses ? JSON.parse(analysis.weaknesses) : [],
        overallRating: analysis.overallRating || 5,
      },
      recommendations: analysis.recommendations
        ? JSON.parse(analysis.recommendations)
        : [],
    };

    res.json(structuredAnalysis);
  } catch (error) {
    console.error('Error fetching analysis:', error);
    res.status(500).json({ error: 'Failed to fetch analysis' });
  }
});

export default router;
