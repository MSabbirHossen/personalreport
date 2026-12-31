import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod/v3';
import { config } from '../config/index.js';
import { logger } from '../lib/logger.js';

export function errorHandler(
  err: any,
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (err instanceof ZodError) {
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      message: 'Invalid request data',
      details: err.issues.map((i) => ({
        path: i.path.join('.'),
        message: i.message,
      })),
    });
    return;
  }

  if (err instanceof SyntaxError && 'status' in err && (err as any).status === 400 && 'body' in err) {
    res.status(400).json({
      code: 'BAD_REQUEST',
      message: 'Malformed JSON payload.',
    });
    return;
  }

  if (err.message?.includes('not permitted by CORS policy')) {
    res.status(403).json({
      code: 'CORS_FORBIDDEN',
      message: 'Origin not permitted by CORS policy.',
    });
    return;
  }

  const statusCode = err.status || err.statusCode || 500;
  const is5xx = statusCode >= 500;

  if (is5xx) {
    logger.error('unhandled_error', { requestId: res.getHeader('X-Request-Id'), error: err.message, stack: err.stack });
  }

  res.status(statusCode).json({
    code: err.code || (is5xx ? 'INTERNAL_SERVER_ERROR' : 'BAD_REQUEST'),
    message: config.isProduction && is5xx
      ? 'An internal server error occurred.'
      : err.message || 'An unexpected error occurred.',
    ...(!config.isProduction ? { stack: err.stack } : {}),
  });
}
