import { Response } from 'express';
import { ObjectId } from 'mongodb';
import { logger } from './logger.js';

/**
 * Sends a failure response for an error caught inside a route.
 * Validation problems are explained to the caller; anything unexpected is
 * logged server-side and never echoed back (driver errors can name hosts,
 * collections and indexes).
 */
export function sendRouteError(res: Response, err: any, code: string): void {
  if (err?.name === 'ZodError' && Array.isArray(err.issues)) {
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      message: err.issues[0]?.message || 'Invalid request data',
      errors: err.issues.map((i: any) => ({ path: i.path.join('.'), message: i.message })),
    });
    return;
  }

  logger.error('route_failed', {
    code,
    requestId: res.getHeader('X-Request-Id'),
    error: err?.message,
    stack: err?.stack,
  });
  res.status(500).json({ code, message: 'Something went wrong on our side. Please try again.' });
}

/** The id from a URL, or null after answering 400 when it cannot be one. */
export function parseObjectId(id: string, res: Response): ObjectId | null {
  if (ObjectId.isValid(id)) return new ObjectId(id);
  res.status(400).json({ code: 'INVALID_ID', message: 'Malformed identifier.' });
  return null;
}
