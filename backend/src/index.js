import express from 'express';
import morgan from 'morgan';
import { env } from './config/env.js';
import { securityMiddleware } from './middleware/security.js';
import { errorHandler } from './utils/errors.js';
import router from './routes/index.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  securityMiddleware().forEach((m) => app.use(m));
  app.use(express.json({ limit: '8mb' })); // base64 audio clips for Groq Whisper
  if (env.nodeEnv !== 'test') app.use(morgan('dev'));
  app.use('/api', router);
  app.use((_req, res) => res.status(404).json({ ok: false, error: { code: 'NOT_FOUND', message: 'Route not found' } }));
  app.use(errorHandler);
  return app;
}

if (process.argv[1]?.endsWith('index.js')) {
  const app = createApp();
  app.listen(env.port, () => {
    console.log(`ARIA backend running on http://localhost:${env.port}`);
  });
}
