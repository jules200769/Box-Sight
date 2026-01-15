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
  id: serial('id').primaryKey(),
  userId: uuid('user_id').notNull(), // Links to Supabase auth.users
  type: text('type', { enum: sessionTypes }).notNull(),
  duration: integer('duration').notNull().default(0), // Duration in seconds
  score: integer('score'), // 0-100, nullable until AI analysis
  videoUri: text('video_uri'), // Local device path or cloud URL
  feedback: text('feedback'), // AI feedback text, nullable
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Zod schemas for validation
export const insertSessionSchema = createInsertSchema(sessions, {
  type: z.enum(sessionTypes),
  duration: z.number().min(0),
  score: z.number().min(0).max(100).optional(),
});

export const selectSessionSchema = createSelectSchema(sessions);

// TypeScript types
export type Session = typeof sessions.$inferSelect;
export type NewSession = typeof sessions.$inferInsert;
