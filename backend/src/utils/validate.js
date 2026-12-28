import { AppError } from './errors.js';

export function parseBody(schema, body) {
  const result = schema.safeParse(body);
  if (!result.success) {
    throw new AppError('Invalid request data', 400, 'VALIDATION_ERROR', result.error.flatten());
  }
  return result.data;
}

export function parseQuery(schema, query) {
  const result = schema.safeParse(query);
  if (!result.success) {
    throw new AppError('Invalid query parameters', 400, 'VALIDATION_ERROR', result.error.flatten());
  }
  return result.data;
}
