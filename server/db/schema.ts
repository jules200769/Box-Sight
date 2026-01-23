import {
  pgTable,
  serial,
  text,
  integer,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { createInsertSchema, createSelectSchema } from 'drizzle-zod';
import { z } from 'zod';

// Session types enum
export const sessionTypes = ['training', 'sparring', 'shadow'] as const;
export type SessionType = (typeof sessionTypes)[number];

// Sessions table
export const sessions = pgTable('sessions', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull(), // Links to Supabase auth.users
  type: text('type', { enum: sessionTypes }).notNull(),
  duration: integer('duration').notNull().default(0), // Duration in seconds
  score: integer('score'), // 0-100, nullable until AI analysis
  videoUri: text('video_uri'), // Local device path or cloud URL
  feedback: text('feedback'), // AI feedback text, nullable
  twelveLabsVideoId: text('twelvelabs_video_id'), // TwelveLabs video ID for cleanup
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Zod schemas for validation
export const insertSessionSchema = createInsertSchema(sessions, {
  type: z.enum(sessionTypes),
  duration: z.number().min(0),
  score: z.number().min(0).max(100).optional(),
});

export const selectSessionSchema = createSelectSchema(sessions);

// Session Analysis table - stores AI analysis results
export const sessionAnalysis = pgTable('session_analysis', {
  id: uuid('id').defaultRandom().primaryKey(),
  sessionId: uuid('session_id')
    .notNull()
    .references(() => sessions.id, { onDelete: 'cascade' }),
  summary: text('summary'),
  punchesThrown: integer('punches_thrown'),
  defensiveMoves: integer('defensive_moves'),
  footworkScore: integer('footwork_score'),
  timing: integer('timing'),
  techniques: text('techniques'), // JSON string array
  stance: text('stance'),
  strengths: text('strengths'), // JSON string array
  weaknesses: text('weaknesses'), // JSON string array
  recommendations: text('recommendations'), // JSON string array
  overallRating: integer('overall_rating'),
  analyzedAt: timestamp('analyzed_at').defaultNow().notNull(),
});

// Zod schemas for session analysis
export const insertSessionAnalysisSchema = createInsertSchema(sessionAnalysis, {
  punchesThrown: z.number().min(0).optional(),
  defensiveMoves: z.number().min(0).optional(),
  footworkScore: z.number().min(0).max(10).optional(),
  timing: z.number().min(0).max(10).optional(),
  overallRating: z.number().min(0).max(10).optional(),
});

export const selectSessionAnalysisSchema = createSelectSchema(sessionAnalysis);

// TypeScript types
export type Session = typeof sessions.$inferSelect;
export type NewSession = typeof sessions.$inferInsert;
export type SessionAnalysis = typeof sessionAnalysis.$inferSelect;
export type NewSessionAnalysis = typeof sessionAnalysis.$inferInsert;
