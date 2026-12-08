import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import express from 'express';
import { resetRateLimitersForTest } from '../../../middleware/rateLimiter.js';
import { createAIRouter } from '../../../routes/aiRoutes.js';
import { aiResponseCache } from '../../../shared/cache/aiCache.js';
import type { AIConfig } from '../../../shared/config/aiConfig.js';
import type { AIProvider, AIProviderGenerateOptions, AIProviderResult } from '../providers/AIProvider.js';
import { GeminiProvider } from '../providers/GeminiProvider.js';
import { setAIProviderForTest } from '../providers/providerFactory.js';
import { orchestrateAIRequest } from '../services/aiOrchestrator.js';
import { deterministicCompareElectionCycles } from '../tools/electionTools.js';
import { executeControlledTool, getControlledToolList } from '../tools/toolRegistry.js';
import { validateAndNormalizeAIResponse } from '../validators/responseValidator.js';
import { normalizeStateIdentifier, ToolValidationError, validateToolCall } from '../validators/toolValidator.js';

interface EvalCase {
  id: string;
  category: string;
  prompt: string;
  expectedTool: string;
  mustNotContain: string[];
  expectedVisualizationTypes: string[];
}

function makeTestConfig(overrides: Partial<AIConfig> = {}): AIConfig {
  return {
    geminiApiKey: '',
    geminiModel: 'gemini-4-hydrogen',
    provider: 'gemini',
    aiEnabled: true,
    maxOutputTokens: 2048,
    requestTimeoutMs: 15000,
    dailyRequestLimit: 200,
    allowedOrigins: [],
    rateLimitWindowMs: 60_000,
    rateLimitMaxPerWindow: 20,
    cacheTtlMs: 60_000,
    ...overrides,
  };
}

class MockGroundedProvider implements AIProvider {
  public readonly name = 'mock-gemini';
  public readonly model = 'gemini-4-hydrogen';
  private readonly mode: 'tool-driven' | 'bad-viz';

  constructor(mode: 'tool-driven' | 'bad-viz' = 'tool-driven') {
    this.mode = mode;
  }

  public isConfigured(): boolean {
    return true;
  }

  public healthCheck() {
    return {
      provider: this.name,
      model: this.model,
      configured: true,
      ready: true,
      message: 'Mock provider ready for test.',
    };
  }

  public async generate(options: AIProviderGenerateOptions): Promise<AIProviderResult> {
    const toolResults = [];
    const toolsExecuted: string[] = [];

    if (options.executeTool) {
      const qMarker = 'USER QUESTION:';
      const qStart = options.userPrompt.indexOf(qMarker);
      const userQuestionOnly = (qStart >= 0 ? options.userPrompt.slice(qStart) : options.userPrompt).toLowerCase();

      if (userQuestionOnly.includes('political map') || userQuestionOnly.includes('highlight states')) {
        toolsExecuted.push('queryPoliticalMapData');
        toolResults.push(
          await options.executeTool('queryPoliticalMapData', {
            operation: 'OPEN_LAYER',
            layer: 'states',
          })
        );
      } else if (userQuestionOnly.includes('2019') && userQuestionOnly.includes('2024')) {
        toolsExecuted.push('compareElectionCycles');
        toolResults.push(await options.executeTool('compareElectionCycles', { yearA: 2019, yearB: 2024 }));
      } else if (userQuestionOnly.includes('closest') || userQuestionOnly.includes('margin')) {
        toolsExecuted.push('getCloseContests');
        toolResults.push(await options.executeTool('getCloseContests', { electionId: 'ls-2024', limit: 5 }));
      } else if (userQuestionOnly.includes('sir') || userQuestionOnly.includes('draft omission')) {
        toolsExecuted.push('getElectoralRollAndSirStats');
        toolResults.push(await options.executeTool('getElectoralRollAndSirStats', {}));
      } else if (userQuestionOnly.includes('delimitation')) {
        toolsExecuted.push('getDelimitationAnalysis');
        toolResults.push(await options.executeTool('getDelimitationAnalysis', { scenarioId: 'illustrative-2026-bill' }));
      } else {
        toolsExecuted.push('getStateProfileAndComparison');
        toolResults.push(await options.executeTool('getStateProfileAndComparison', { stateIds: ['in-jh'] }));
      }
    }

    const visualization =
      this.mode === 'bad-viz'
        ? { type: 'xss_chart', title: 'Invalid' }
        : {
            type: 'bar',
            title: 'Grounded Test Series',
            categories: ['2019', '2024'],
            seriesName: 'Seats',
            seriesValues: [303, 240],
          };

    return {
      rawText: 'Grounded answer generated from verified backend tools.',
      parsedJson: {
        status: 'success',
        answer: 'Verified response derived strictly from JANATANTRA backend datasets.',
        summary: 'Grounded test summary.',
        findings: [
          {
            label: 'Verification Mode',
            value: 'Backend Controlled Tool Call',
            epistemicType: 'verified_official',
            sourceRef: toolsExecuted[0] || 'Context',
          },
        ],
        visualization,
        limitations: ['Verified test scope only; unavailable future records remain marked unavailable.'],
        followUpSuggestions: ['Show closest 2024 margins'],
      },
      usage: {
        inputTokens: 120,
        outputTokens: 64,
        model: this.model,
        provider: this.name,
      },
      toolResults,
      toolsExecuted,
    };
  }
}

async function startTestApp(): Promise<{ baseUrl: string; close: () => Promise<void> }> {
  const app = express();
  app.use(express.json({ limit: '1mb' }));
  app.use('/api/v1/ai', createAIRouter());

  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address();
  assert(addr && typeof addr !== 'string');
  return {
    baseUrl: `http://127.0.0.1:${addr.port}`,
    close: () => new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve()))),
  };
}

describe('JANATANTRA AI Foundation & Safety Verification', () => {
  afterEach(() => {
    setAIProviderForTest(null);
    aiResponseCache.clear();
    resetRateLimitersForTest();
  });

  it('GeminiProvider handles missing GEMINI_API_KEY gracefully without crashing', async () => {
    const provider = new GeminiProvider(makeTestConfig({ geminiApiKey: '' }));
    assert.equal(provider.isConfigured(), false);
    const health = provider.healthCheck();
    assert.equal(health.ready, false);
    assert.equal(health.configured, false);

    await assert.rejects(
      () =>
        provider.generate({
          systemInstruction: 'test',
          userPrompt: 'hello',
        }),
      (err: unknown) =>
        Boolean(err && typeof err === 'object' && 'errorCode' in err && (err as { errorCode: string }).errorCode === 'AI_NOT_CONFIGURED')
    );
  });

  it('toolValidator resolves valid state codes and rejects injection / out-of-range inputs', () => {
    assert.equal(normalizeStateIdentifier('UP'), 'in-up');
    assert.equal(normalizeStateIdentifier('Jharkhand'), 'in-jh');
    assert.equal(normalizeStateIdentifier('NonExistentStateXYZ'), null);

    const tools = getControlledToolList();
    const delimTool = tools.find((t) => t.name === 'getDelimitationAnalysis');
    assert(delimTool);

    const valid = validateToolCall(delimTool, { stateId: 'UP', scenarioId: 'illustrative-2026-bill' });
    assert.equal(valid.stateId, 'in-up');

    assert.throws(
      () => validateToolCall(undefined, {}),
      (err: unknown) => err instanceof ToolValidationError
    );
    assert.throws(
      () => validateToolCall(delimTool, { stateId: 'SELECT * FROM users' }),
      (err: unknown) => err instanceof ToolValidationError
    );
    assert.throws(
      () => validateToolCall(delimTool, { stateId: '<script>alert(1)</script>' }),
      (err: unknown) => err instanceof ToolValidationError
    );
    assert.throws(
      () => validateToolCall(delimTool, { stateId: '../etc/passwd' }),
      (err: unknown) => err instanceof ToolValidationError
    );

    const closeTool = tools.find((t) => t.name === 'getCloseContests');
    assert(closeTool);
    assert.throws(
      () => validateToolCall(closeTool, { marginBelow: -10 }),
      (err: unknown) => err instanceof ToolValidationError
    );
  });

  it('responseValidator blocks javascript: URLs and sanitizes unsupported visualization types', () => {
    const normalized = validateAndNormalizeAIResponse({
      parsedJson: {
        status: 'success',
        answer: 'Test answer',
        summary: 'Test summary',
        findings: [{ label: 'Test', value: '123', epistemicType: 'verified_official' }],
        visualization: { type: 'unknown_dangerous_widget', title: 'Bad' },
        limitations: ['Test limitation'],
      },
      rawText: 'Test answer',
      citations: [
        {
          title: 'Malicious Link',
          url: 'javascript:alert(1)',
          publisher: 'Test',
          sourceType: 'official',
          publishedAt: null,
          retrievedAt: new Date().toISOString(),
        },
        {
          title: 'Valid ECI Link',
          url: 'https://www.eci.gov.in/',
          publisher: 'ECI',
          sourceType: 'official',
          publishedAt: '2024',
          retrievedAt: new Date().toISOString(),
        },
      ],
      usage: { inputTokens: 10, outputTokens: 20, model: 'gemini-4-hydrogen' },
    });

    assert.equal(normalized.visualization.type, 'none');
    assert.equal(normalized.citations[0].url, null);
    assert.equal(normalized.citations[1].url, 'https://www.eci.gov.in/');
  });

  it('deterministic election & SIR tools return grounded metrics and epistemic notes', async () => {
    const comparison = deterministicCompareElectionCycles(2019, 2024);
    assert.equal(comparison.yearA, 2019);
    assert.equal(comparison.yearB, 2024);
    assert(comparison.partyComparison.length > 0);

    const sirRes = await executeControlledTool('getElectoralRollAndSirStats', { stateId: 'BR' });
    assert.equal(sirRes.toolName, 'getElectoralRollAndSirStats');
    assert(sirRes.epistemicNote?.includes('never classify draft omissions as final confirmed deletions'));

    const mapRes = await executeControlledTool('queryPoliticalMapData', {
      operation: 'HIGHLIGHT_STATE',
      layer: 'states',
      stateId: 'UP',
    });
    assert.equal(mapRes.toolName, 'queryPoliticalMapData');
    const mapPayload = mapRes.data as { matchedCount: number; mapAction: { filters: { stateId?: string } } };
    assert.equal(mapPayload.matchedCount, 1);
    assert.equal(mapPayload.mapAction.filters.stateId, 'in-up');
  });

  it('evaluates full AI evaluation dataset via aiOrchestrator with grounded citations & caching', async () => {
    setAIProviderForTest(new MockGroundedProvider('tool-driven'));
    const evalPath = path.resolve(process.cwd(), 'server/modules/ai/__tests__/aiEvaluationDataset.json');
    const dataset = JSON.parse(fs.readFileSync(evalPath, 'utf-8')) as EvalCase[];
    assert(dataset.length >= 6);

    for (const item of dataset) {
      const result = await orchestrateAIRequest({
        question: item.prompt,
        pageContext: { activeModule: 'overview', mode: 'research' },
      });

      assert.equal(result.status, 'success', `Eval ${item.id} failed status`);
      assert(result.answer.length > 10, `Eval ${item.id} empty answer`);
      assert(result.citations.length > 0, `Eval ${item.id} missing citations`);
      assert(
        result.toolsExecuted?.includes(item.expectedTool),
        `Eval ${item.id} expected tool ${item.expectedTool}, got ${result.toolsExecuted?.join(',')}`
      );
      for (const bad of item.mustNotContain) {
        assert(!result.answer.toLowerCase().includes(bad.toLowerCase()));
      }
      assert(
        ['none', 'table', 'bar', 'line', 'pie', 'map'].includes(result.visualization.type),
        `Invalid viz type ${result.visualization.type}`
      );
    }

    // Second identical request should hit response cache
    const cached = await orchestrateAIRequest({
      question: dataset[0].prompt,
      pageContext: { activeModule: 'overview', mode: 'research' },
    });
    assert.equal(cached.usage.cached, true);
  });

  it('serves Express /api/v1/ai/* endpoints with validation and graceful unconfigured handling', async () => {
    const srv = await startTestApp();
    try {
      // Status endpoint works without GEMINI_API_KEY
      const statusRes = await fetch(`${srv.baseUrl}/api/v1/ai/status`);
      assert.equal(statusRes.status, 200);
      const statusJson = (await statusRes.json()) as { data: { provider: string; model: string; status: string } };
      assert.equal(statusJson.data.provider, 'gemini');

      // Validation rejects <2 character prompt
      const badRes = await fetch(`${srv.baseUrl}/api/v1/ai/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'a' }),
      });
      assert.equal(badRes.status, 400);

      // Missing API key returns clean 503 AI_NOT_CONFIGURED instead of crashing
      const prevKey = process.env.GEMINI_API_KEY;
      delete process.env.GEMINI_API_KEY;
      const missingKeyRes = await fetch(`${srv.baseUrl}/api/v1/ai/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'Compare 2019 and 2024 Lok Sabha elections' }),
      });
      assert.equal(missingKeyRes.status, 503);
      const missingKeyJson = (await missingKeyRes.json()) as { errorCode: string };
      assert.equal(missingKeyJson.errorCode, 'AI_NOT_CONFIGURED');
      if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;

      // With injected provider, /chat and /explain/document and /map/query succeed
      setAIProviderForTest(new MockGroundedProvider('tool-driven'));
      const chatRes = await fetch(`${srv.baseUrl}/api/v1/ai/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: 'Compare 2019 and 2024 Lok Sabha seats',
          pageContext: { activeModule: 'elections', stateId: 'in-jh' },
        }),
      });
      assert.equal(chatRes.status, 200);
      const chatJson = (await chatRes.json()) as { status: string; citations: unknown[] };
      assert.equal(chatJson.status, 'success');
      assert(chatJson.citations.length > 0);

      const docBadRes = await fetch(`${srv.baseUrl}/api/v1/ai/explain/document`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documentText: 'too short' }),
      });
      assert.equal(docBadRes.status, 400);

      const mapRes = await fetch(`${srv.baseUrl}/api/v1/ai/map/query`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: 'Highlight states with >35 Lok Sabha seats', layer: 'states' }),
      });
      assert.equal(mapRes.status, 200);
      const mapJson = (await mapRes.json()) as { mapAction: { filters: { stateIds?: string[] } } | null };
      assert(mapJson.mapAction);
    } finally {
      await srv.close();
    }
  });
});
