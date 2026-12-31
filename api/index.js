// Vercel serverless entry point: serves the same Express API as backend/src/index.js.
// Set GROQ_API_KEY and CORS_ORIGIN in Vercel Project Settings → Environment Variables.
let app;

module.exports = async (req, res) => {
  if (!app) {
    app = (await import('../backend/src/index.js')).default;
  }
  return app(req, res);
};
