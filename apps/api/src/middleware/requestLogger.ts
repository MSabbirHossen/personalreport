import { randomUUID } from 'node:crypto';
import { Request, Response, NextFunction } from 'express';
import { logger } from '../lib/logger.js';

/** Tags each request with an id and logs its outcome. Never logs bodies, tokens or query strings. */
export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const requestId = randomUUID();
  const startedAt = Date.now();
  res.setHeader('X-Request-Id', requestId);

  if (process.env.NODE_ENV !== 'test' && !process.env.NODE_TEST_CONTEXT) {
    // Invitation tokens are secrets carried in the path
    const path = req.path.replace(/(\/invitations\/)[^/]+/, '$1[token]');
    res.on('finish', () => {
      const fields = { requestId, method: req.method, path, status: res.statusCode, ms: Date.now() - startedAt };
      if (res.statusCode >= 500) logger.error('request', fields);
      else logger.info('request', fields);
    });
  }
  next();
}
