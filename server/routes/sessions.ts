import { Router } from 'express';
import { eq, desc, and } from 'drizzle-orm';
import { db, sessions, insertSessionSchema } from '../db';
import { z } from 'zod';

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
    const sessionId = parseInt(req.params.id);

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

// DELETE /api/sessions/:id - Delete a session
router.delete('/:id', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'] as string;
    const sessionId = parseInt(req.params.id);

    if (!userId) {
      return res.status(401).json({ error: 'User ID required' });
    }

    const [deleted] = await db
      .delete(sessions)
      .where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId)))
      .returning();

    if (!deleted) {
      return res.status(404).json({ error: 'Session not found' });
    }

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
    const sessionId = parseInt(req.params.id);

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

export default router;
