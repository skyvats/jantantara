import type { AIToolDefinition, AIToolResult } from '../types/ai.types.js';
import { validateToolCall } from '../validators/toolValidator.js';
import { demographicTools } from './demographicTools.js';
import { electionTools } from './electionTools.js';
import { geoTools } from './geoTools.js';
import { newsTools } from './newsTools.js';
import { parliamentTools } from './parliamentTools.js';
import { representativeTools } from './representativeTools.js';
import { sirTools } from './sirTools.js';

export const AI_TOOLS: AIToolDefinition[] = [
  ...electionTools,
  ...representativeTools,
  ...demographicTools,
  ...newsTools,
  ...parliamentTools,
  ...sirTools,
  ...geoTools,
];

const TOOL_MAP = new Map<string, AIToolDefinition>(AI_TOOLS.map((t) => [t.name, t]));

export function getControlledToolList(): AIToolDefinition[] {
  return AI_TOOLS;
}

export async function executeControlledTool(
  toolName: string,
  rawArgs: unknown
): Promise<AIToolResult> {
  const tool = TOOL_MAP.get(toolName);
  const validatedArgs = validateToolCall(tool, rawArgs);
  // tool is guaranteed defined because validateToolCall throws ToolValidationError if missing
  return tool!.execute(validatedArgs);
}
