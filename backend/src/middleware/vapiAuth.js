import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';

/** Optional webhook secret check for Vapi server-tool calls. */
export function vapiWebhookAuth(req, _res, next) {
  if (!env.vapiWebhookSecret) return next();
  const secret = req.get('x-vapi-secret');
  if (secret !== env.vapiWebhookSecret) {
    return next(new AppError('Invalid Vapi webhook secret', 401, 'UNAUTHORIZED'));
  }
  return next();
}
