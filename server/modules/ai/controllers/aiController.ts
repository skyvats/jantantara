import type { NextFunction, Request, Response } from 'express';
import { getDailyUsageSnapshot } from '../../../middleware/rateLimiter.js';
import { sanitizeTextInput } from '../../../middleware/requestValidation.js';
import { loadAIConfig } from '../../../shared/config/aiConfig.js';
import { createAIProvider } from '../providers/providerFactory.js';
import { handleChatRequest } from '../services/chatService.js';
import { explainDocumentWithAI } from '../services/documentAnalysisService.js';
import { analyzeElectionWithAI } from '../services/electionAnalysisService.js';
import { runMapAssistantQuery } from '../services/mapAssistantService.js';
import { summarizeNewsWithAI } from '../services/newsIntelligenceService.js';
import { runAIResearchWorkflow } from '../services/researchService.js';
import type { AIStatusPayload } from '../types/ai.types.js';

export const aiController = {
  getStatus(_req: Request, res: Response): void {
    const config = loadAIConfig();
    const provider = createAIProvider(config);
    const health = provider.healthCheck();
    const usage = getDailyUsageSnapshot();

    const payload: AIStatusPayload = {
      aiEnabled: config.aiEnabled,
      provider: health.provider,
      model: health.model,
      configured: health.configured,
      status: !config.aiEnabled ? 'disabled' : health.configured ? 'ready' : 'unconfigured',
      dailyLimit: usage.limit,
      dailyUsed: usage.used,
      dailyRemaining: usage.remaining,
      message: health.message,
    };

    res.json({ data: payload });
  },

  async postChat(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const response = await handleChatRequest({
        message: req.body.message,
        history: req.body.history,
        pageContext: req.body.pageContext,
      });
      res.json(response);
    } catch (err) {
      next(err);
    }
  },

  async postAnalyzeElection(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const response = await analyzeElectionWithAI({
        electionId: typeof body.electionId === 'string' ? sanitizeTextInput(body.electionId, 80) : undefined,
        compareYearA: typeof body.compareYearA === 'number' ? body.compareYearA : undefined,
        compareYearB: typeof body.compareYearB === 'number' ? body.compareYearB : undefined,
        stateId: typeof body.stateId === 'string' ? sanitizeTextInput(body.stateId, 40) : undefined,
        question: typeof body.question === 'string' ? sanitizeTextInput(body.question, 1000) : undefined,
      });
      res.json(response);
    } catch (err) {
      next(err);
    }
  },

  async postSummarizeNews(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const response = await summarizeNewsWithAI({
        topicId: typeof body.topicId === 'string' ? sanitizeTextInput(body.topicId, 80) : undefined,
        category: typeof body.category === 'string' ? sanitizeTextInput(body.category, 40) : undefined,
        stateId: typeof body.stateId === 'string' ? sanitizeTextInput(body.stateId, 40) : undefined,
        query: typeof body.query === 'string' ? sanitizeTextInput(body.query, 200) : undefined,
      });
      res.json(response);
    } catch (err) {
      next(err);
    }
  },

  async postExplainDocument(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const response = await explainDocumentWithAI({
        title:
          typeof (body.title ?? body.documentTitle) === 'string'
            ? sanitizeTextInput(body.title ?? body.documentTitle, 160)
            : undefined,
        documentType: typeof body.documentType === 'string' ? sanitizeTextInput(body.documentType, 80) : undefined,
        documentText: String(body.documentText ?? ''),
        question: String(body.question ?? ''),
      });
      res.json(response);
    } catch (err) {
      next(err);
    }
  },

  async postMapQuery(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const question = sanitizeTextInput(body.question ?? body.query ?? body.message, 800);
      if (question.length < 3) {
        res.status(400).json({
          status: 'error',
          errorCode: 'INVALID_MAP_QUERY',
          message: 'Please provide a map question (at least 3 characters).',
        });
        return;
      }
      const response = await runMapAssistantQuery({
        question,
        layer:
          body.layer === 'states' ||
          body.layer === 'lok_sabha' ||
          body.layer === 'districts' ||
          body.layer === 'assembly'
            ? body.layer
            : undefined,
        stateId: typeof body.stateId === 'string' ? sanitizeTextInput(body.stateId, 40) : undefined,
        partyCode: typeof body.partyCode === 'string' ? sanitizeTextInput(body.partyCode, 20) : undefined,
        marginBelow: typeof body.marginBelow === 'number' ? body.marginBelow : undefined,
        category:
          body.category === 'GEN' || body.category === 'SC' || body.category === 'ST'
            ? body.category
            : undefined,
      });
      res.json(response);
    } catch (err) {
      next(err);
    }
  },

  async postResearch(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const topic = sanitizeTextInput(body.topic ?? body.question, 1000);
      if (topic.length < 3) {
        res.status(400).json({
          status: 'error',
          errorCode: 'INVALID_RESEARCH_TOPIC',
          message: 'Provide a research topic or comparative question.',
        });
        return;
      }
      const response = await runAIResearchWorkflow({
        topic,
        stateIds: Array.isArray(body.stateIds) ? body.stateIds.map(String).slice(0, 6) : undefined,
        includeDelimitation: Boolean(body.includeDelimitation ?? body.scenario ?? true),
      });
      res.json(response);
    } catch (err) {
      next(err);
    }
  },
};
