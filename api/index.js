// Vercel serverless entry point: serves the same Express API as backend/src/index.js.
// Set GROQ_API_KEY and CORS_ORIGIN in Vercel Project Settings → Environment Variables.
import { createApp } from '../backend/src/index.js';

const app = createApp();

export default function handler(req, res) {
  return app(req, res);
}
