import type { NextFunction, Request, Response } from 'express';
import { loadAIConfig } from '../shared/config/aiConfig.js';

interface WindowCounter {
  count: number;
  resetAt: number;
}

const ipWindowBuckets = new Map<string, WindowCounter>();

let dailyCount = 0;
let dailyBucketDate = new Date().toISOString().slice(0, 10);

function resetDailyIfNeeded() {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== dailyBucketDate) {
    dailyBucketDate = today;
    dailyCount = 0;
  }
}

export function getDailyUsageSnapshot() {
  resetDailyIfNeeded();
  const cfg = loadAIConfig();
  return {
    date: dailyBucketDate,
    used: dailyCount,
    limit: cfg.dailyRequestLimit,
    remaining: Math.max(0, cfg.dailyRequestLimit - dailyCount),
  };
}

export function incrementDailyUsage(): void {
  resetDailyIfNeeded();
  dailyCount += 1;
}

export function resetRateLimitersForTest(): void {
  ipWindowBuckets.clear();
  dailyCount = 0;
  dailyBucketDate = new Date().toISOString().slice(0, 10);
}

export function aiRateLimiter(req: Request, res: Response, next: NextFunction): void {
  const cfg = loadAIConfig();
  resetDailyIfNeeded();

  if (dailyCount >= cfg.dailyRequestLimit) {
    res.status(429).json({
      status: 'error',
      errorCode: 'DAILY_QUOTA_EXCEEDED',
      message: `Daily AI request limit (${cfg.dailyRequestLimit}) reached for this server. Standard JANATANTRA data views remain fully available.`,
    });
    return;
  }

  const clientIp = (req.ip || req.socket.remoteAddress || 'unknown').slice(0, 64);
  const now = Date.now();
  const existing = ipWindowBuckets.get(clientIp);

  if (!existing || now > existing.resetAt) {
    ipWindowBuckets.set(clientIp, {
      count: 1,
      resetAt: now + cfg.rateLimitWindowMs,
    });
    next();
    return;
  }

  if (existing.count >= cfg.rateLimitMaxPerWindow) {
    const retrySec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    res.setHeader('Retry-After', String(retrySec));
    res.status(429).json({
      status: 'error',
      errorCode: 'RATE_LIMIT_EXCEEDED',
      message: `Too many AI requests. Please wait ${retrySec} seconds before retrying.`,
    });
    return;
  }

  existing.count += 1;
  next();
}
