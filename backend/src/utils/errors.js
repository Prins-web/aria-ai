export class AppError extends Error {
  constructor(message, status = 400, code = 'BAD_REQUEST', details = null) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

export function errorHandler(err, _req, res, _next) {
  const status = err.status || 500;
  const code = err.code || 'INTERNAL_ERROR';
  // AppError messages are intentional, safe to surface (e.g. GROQ_NOT_CONFIGURED).
  const message = err instanceof AppError ? err.message : status >= 500 ? 'Internal server error' : err.message;
  if (status >= 500) console.error('[error]', err);
  res.status(status).json({
    ok: false,
    error: { code, message, details: err.details || null },
  });
}
