import type { NextFunction, Request, Response } from 'express';
import { aiLogger } from '../shared/logger/aiLogger.js';

export class AIModuleError extends Error {
  public readonly statusCode: number;
  public readonly errorCode: string;
  public readonly publicMessage: string;

  constructor(statusCode: number, errorCode: string, publicMessage: string, internalMessage?: string) {
    super(internalMessage || publicMessage);
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.publicMessage = publicMessage;
  }
}

export function aiErrorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof AIModuleError) {
    aiLogger.warn('ai_handled_error', {
      statusCode: err.statusCode,
      errorCode: err.errorCode,
      message: err.message,
    });
    res.status(err.statusCode).json({
      status: 'error',
      answer: err.publicMessage,
      summary: err.publicMessage,
      findings: [],
      citations: [],
      visualization: { type: 'none', data: null },
      mapAction: null,
      limitations: [err.publicMessage],
      usage: { inputTokens: null, outputTokens: null },
      errorCode: err.errorCode,
    });
    return;
  }

  const message = err instanceof Error ? err.message : 'Unexpected AI processing error';
  aiLogger.error('ai_unhandled_error', { message });

  res.status(500).json({
    status: 'error',
    answer: 'The AI service encountered an unexpected processing error. Standard JANATANTRA datasets remain available.',
    summary: 'AI processing error',
    findings: [],
    citations: [],
    visualization: { type: 'none', data: null },
    mapAction: null,
    limitations: ['Internal processing failure; no official figures were altered.'],
    usage: { inputTokens: null, outputTokens: null },
    errorCode: 'AI_INTERNAL_ERROR',
  });
}
