import { Router } from 'express';
import { eq, sql } from 'drizzle-orm';
import { db, sessions } from '../db';

const router = Router();

// GET /api/stats - Get user statistics
router.get('/', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'] as string;

    if (!userId) {
      return res.status(401).json({ error: 'User ID required' });
    }

    // Get aggregated stats
    const [stats] = await db
      .select({
        totalSessions: sql<number>`count(*)::int`,
        totalMinutes: sql<number>`coalesce(sum(${sessions.duration}), 0)::int / 60`,
        avgScore: sql<number>`round(coalesce(avg(${sessions.score}), 0))::int`,
      })
      .from(sessions)
      .where(eq(sessions.userId, userId));

    // Get stats by session type
    const byType = await db
      .select({
        type: sessions.type,
        count: sql<number>`count(*)::int`,
        totalMinutes: sql<number>`coalesce(sum(${sessions.duration}), 0)::int / 60`,
        avgScore: sql<number>`round(coalesce(avg(${sessions.score}), 0))::int`,
      })
      .from(sessions)
      .where(eq(sessions.userId, userId))
      .groupBy(sessions.type);

    res.json({
      totalSessions: stats?.totalSessions ?? 0,
      totalMinutes: stats?.totalMinutes ?? 0,
      avgScore: stats?.avgScore ?? 0,
      byType,
    });
  } catch (error) {
    console.error('Error fetching stats:', error);
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

export default router;
