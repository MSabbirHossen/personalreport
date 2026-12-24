import { Request, Response, NextFunction } from 'express';
import { config } from '../config/index.js';
import { getDb } from '../db/mongo.js';
import { logger } from '../lib/logger.js';

interface RateLimitRecord {
  count: number;
  resetTime: number;
}

export interface RateLimiterOptions {
  /** Keeps this limiter's counters separate from every other limiter's. */
  name?: string;
  windowMs: number;
  max: number;
  message?: string;
  keyGenerator?: (req: Request) => string;
  skipInTest?: boolean;
  /** Count in MongoDB so that serverless functions and replicas share one total. */
  shared?: boolean;
}

const rateLimitStore = new Map<string, RateLimitRecord>();
let anonymousLimiterCount = 0;

export function getRateLimitStoreSize(): number {
  return rateLimitStore.size;
}

export function cleanupExpiredRateLimits(currentTime: number = Date.now()): number {
  let cleaned = 0;
  for (const [key, record] of rateLimitStore.entries()) {
    if (record.resetTime <= currentTime) {
      rateLimitStore.delete(key);
      cleaned += 1;
    }
  }
  return cleaned;
}

const cleanupInterval = setInterval(() => cleanupExpiredRateLimits(), 5 * 60 * 1000);
cleanupInterval.unref?.();

export function clearRateLimits(): void {
  rateLimitStore.clear();
}

function hitMemory(key: string, windowMs: number, now: number): RateLimitRecord {
  let record = rateLimitStore.get(key);
  if (!record || record.resetTime <= now) {
    record = { count: 1, resetTime: now + windowMs };
    rateLimitStore.set(key, record);
  } else {
    record.count += 1;
  }
  return record;
}

async function hitShared(key: string, windowMs: number, now: number): Promise<RateLimitRecord> {
  const windowStart = Math.floor(now / windowMs) * windowMs;
  const resetTime = windowStart + windowMs;
  const db = await getDb();
  const doc = await db.collection<{ _id: string; count: number; expiresAt: Date }>('rateLimits').findOneAndUpdate(
    { _id: `${key}:${windowStart}` },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(resetTime) } },
    { upsert: true, returnDocument: 'after' }
  );
  return { count: doc?.count ?? 1, resetTime };
}

/** Fixed-window rate limiter. Sets RateLimit-* and Retry-After headers. */
export function createRateLimiter(options: RateLimiterOptions) {
  const {
    name = `limiter${++anonymousLimiterCount}`,
    windowMs,
    max,
    message = 'Too many requests, please try again later.',
    skipInTest = true,
    shared = false,
    keyGenerator = (req: Request) => {
      const user = (req as any).user;
      return user
        ? `user:${user.orgId || 'no_org'}:${user.userId}`
        : `ip:${req.ip || req.socket?.remoteAddress || 'unknown'}`;
    },
  } = options;

  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const isTest = process.env.NODE_ENV === 'test' || Boolean(process.env.NODE_TEST_CONTEXT);
    const isDisabled = !config.isProduction && process.env.DISABLE_RATE_LIMITER === 'true';
    if ((skipInTest && isTest) || isDisabled) {
      next();
      return;
    }

    const key = `${name}:${keyGenerator(req)}`;
    const now = Date.now();
    let record: RateLimitRecord;
    if (shared && config.isProduction) {
      try {
        record = await hitShared(key, windowMs, now);
      } catch (err: any) {
        logger.warn('rate_limit_store_unavailable', { error: err?.message });
        record = hitMemory(key, windowMs, now);
      }
    } else {
      record = hitMemory(key, windowMs, now);
    }

    const resetSeconds = Math.max(1, Math.ceil((record.resetTime - now) / 1000));
    res.setHeader('RateLimit-Limit', max);
    res.setHeader('RateLimit-Remaining', Math.max(0, max - record.count));
    res.setHeader('RateLimit-Reset', resetSeconds);

    if (record.count > max) {
      res.setHeader('Retry-After', resetSeconds);
      res.status(429).json({ code: 'TOO_MANY_REQUESTS', message, retryAfter: resetSeconds });
      return;
    }
    next();
  };
}

/** Accepting an invitation: 15 attempts per 15 minutes. */
export const authRateLimiter = createRateLimiter({
  name: 'auth',
  shared: true,
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: 'Too many attempts. Please wait 15 minutes before trying again.',
});

/** Creating invitations: 30 per 15 minutes. */
export const inviteRateLimiter = createRateLimiter({
  name: 'invite',
  shared: true,
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: 'Invitation creation limit reached. Please wait before creating more invitations.',
});

/** Reviews, admin changes, audit log and data export: 60 per minute. */
export const sensitiveOpsLimiter = createRateLimiter({
  name: 'sensitive',
  shared: true,
  windowMs: 60 * 1000,
  max: 60,
  message: 'Operation request limit reached. Please wait a moment before trying again.',
});

/** Everything else: 300 per minute per address, counted per process. */
export const generalApiLimiter = createRateLimiter({
  name: 'general',
  windowMs: 60 * 1000,
  max: 300,
  message: 'API rate limit exceeded. Please slow down your requests.',
});
