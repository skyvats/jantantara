import { Router } from 'express';
import { aiErrorHandler } from '../middleware/errorHandler.js';
import { aiRateLimiter } from '../middleware/rateLimiter.js';
import { validateChatPayload, validateDocumentPayload } from '../middleware/requestValidation.js';
import { aiController } from '../modules/ai/controllers/aiController.js';

export function createAIRouter(): Router {
  const router = Router();

  router.get('/status', (req, res) => aiController.getStatus(req, res));

  router.post('/chat', aiRateLimiter, validateChatPayload, (req, res, next) =>
    aiController.postChat(req, res, next)
  );

  router.post('/analyze/election', aiRateLimiter, (req, res, next) =>
    aiController.postAnalyzeElection(req, res, next)
  );

  router.post('/summarize/news', aiRateLimiter, (req, res, next) =>
    aiController.postSummarizeNews(req, res, next)
  );

  router.post('/explain/document', aiRateLimiter, validateDocumentPayload, (req, res, next) =>
    aiController.postExplainDocument(req, res, next)
  );

  router.post('/map/query', aiRateLimiter, (req, res, next) =>
    aiController.postMapQuery(req, res, next)
  );

  router.post('/research', aiRateLimiter, (req, res, next) =>
    aiController.postResearch(req, res, next)
  );

  router.use(aiErrorHandler);

  return router;
}
