import cors from 'cors';
import helmet from 'helmet';
import { env } from '../config/env.js';

export function securityMiddleware() {
  const allowed = env.corsOrigin.split(',').map((s) => s.trim()).filter(Boolean);
  return [
    helmet({ contentSecurityPolicy: false }),
    cors({
      origin(origin, callback) {
        if (!origin || allowed.includes('*') || allowed.includes(origin)) return callback(null, true);
        return callback(new Error(`CORS blocked for origin: ${origin}`));
      },
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'x-vapi-secret'],
    }),
  ];
}
