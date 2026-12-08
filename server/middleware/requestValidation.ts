import type { NextFunction, Request, Response } from 'express';

const SAFE_ID_REGEX = /^[a-zA-Z0-9._:-]{1,96}$/;

export function sanitizeTextInput(raw: unknown, maxLen = 4000): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/\u0000/g, '')
    .trim()
    .slice(0, maxLen);
}

export function isSafeEntityId(raw: unknown): raw is string {
  return typeof raw === 'string' && SAFE_ID_REGEX.test(raw.trim());
}

export function validateChatPayload(req: Request, res: Response, next: NextFunction): void {
  const body = req.body as Record<string, unknown> | null;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    res.status(400).json({
      status: 'error',
      errorCode: 'INVALID_REQUEST',
      message: 'Request body must be a JSON object.',
    });
    return;
  }

  const message = sanitizeTextInput(body.message, 2500);
  if (message.length < 2) {
    res.status(400).json({
      status: 'error',
      errorCode: 'INVALID_MESSAGE',
      message: 'Please provide a question of at least 2 characters (max 2,500 characters).',
    });
    return;
  }

  if (body.history !== undefined) {
    if (!Array.isArray(body.history) || body.history.length > 20) {
      res.status(400).json({
        status: 'error',
        errorCode: 'INVALID_HISTORY',
        message: 'Conversation history must be an array of at most 20 turns.',
      });
      return;
    }
    for (const turn of body.history) {
      if (
        !turn ||
        typeof turn !== 'object' ||
        ((turn as Record<string, unknown>).role !== 'user' &&
          (turn as Record<string, unknown>).role !== 'assistant') ||
        typeof (turn as Record<string, unknown>).content !== 'string'
      ) {
        res.status(400).json({
          status: 'error',
          errorCode: 'INVALID_HISTORY_TURN',
          message: 'Each conversation history entry must have a valid role and string content.',
        });
        return;
      }
    }
  }

  if (body.pageContext !== undefined && (typeof body.pageContext !== 'object' || body.pageContext === null || Array.isArray(body.pageContext))) {
    res.status(400).json({
      status: 'error',
      errorCode: 'INVALID_CONTEXT',
      message: 'pageContext must be a JSON object when provided.',
    });
    return;
  }

  req.body = {
    ...body,
    message,
  };
  next();
}

export function validateDocumentPayload(req: Request, res: Response, next: NextFunction): void {
  const body = req.body as Record<string, unknown> | null;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    res.status(400).json({ status: 'error', errorCode: 'INVALID_REQUEST', message: 'Invalid JSON body.' });
    return;
  }

  const documentText = sanitizeTextInput(body.documentText, 24000);
  const question = sanitizeTextInput(body.question, 1200);
  if (documentText.length < 20) {
    res.status(400).json({
      status: 'error',
      errorCode: 'INVALID_DOCUMENT',
      message: 'Provide at least 20 characters of document text (max 24,000 characters).',
    });
    return;
  }

  req.body = {
    ...body,
    documentText,
    question: question || 'Summarise key provisions, constitutional context, and implications.',
  };
  next();
}
