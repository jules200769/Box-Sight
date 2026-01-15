import type { Express } from 'express';
import sessionsRouter from './routes/sessions';
import statsRouter from './routes/stats';

export function registerRoutes(app: Express) {
  app.use('/api/sessions', sessionsRouter);
  app.use('/api/stats', statsRouter);
}
