import { STATES_AND_UTS } from '../../../data/indiaData.js';
import type { AIToolDefinition } from '../types/ai.types.js';

const FORBIDDEN_PATTERNS = [
  /\b(select|insert|update|delete|drop|alter|union)\b\s+\b(from|into|table|where)\b/i,
  /;\s*--/,
  /<script/i,
  /javascript:/i,
  /\.\.[/\\]/,
  /__proto__|constructor|prototype/i,
];

const VALID_STATE_IDS = new Set(STATES_AND_UTS.map((s) => s.id));
const VALID_ISO_CODES = new Set(STATES_AND_UTS.map((s) => s.isoCode.toLowerCase()));

export class ToolValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ToolValidationError';
  }
}

export function assertSafeString(val: string, fieldName: string, maxLen = 200): string {
  const cleaned = val.replace(/\u0000/g, '').trim();
  if (cleaned.length > maxLen) {
    throw new ToolValidationError(`Argument "${fieldName}" exceeds max length of ${maxLen}.`);
  }
  for (const pat of FORBIDDEN_PATTERNS) {
    if (pat.test(cleaned)) {
      throw new ToolValidationError(`Argument "${fieldName}" contains disallowed query or script syntax.`);
    }
  }
  return cleaned;
}

export function normalizeStateIdentifier(raw: string): string | null {
  const trimmed = raw.trim();
  const lower = trimmed.toLowerCase();
  if (VALID_STATE_IDS.has(lower)) return lower;
  if (VALID_ISO_CODES.has(lower)) {
    const match = STATES_AND_UTS.find((s) => s.isoCode.toLowerCase() === lower);
    return match?.id ?? null;
  }
  // Allow 2-letter shorthand like UP, JH, TN
  if (/^[a-z]{2}$/i.test(lower)) {
    const candidate = `in-${lower}`;
    if (VALID_STATE_IDS.has(candidate)) return candidate;
  }
  // Allow state name match
  const byName = STATES_AND_UTS.find(
    (s) => s.name.toLowerCase() === lower || s.name.toLowerCase().includes(lower)
  );
  return byName?.id ?? null;
}

export function validateToolCall(
  tool: AIToolDefinition | undefined,
  rawArgs: unknown
): Record<string, unknown> {
  if (!tool) {
    throw new ToolValidationError('Requested tool is not in the controlled JANATANTRA tool registry.');
  }

  if (rawArgs !== undefined && (typeof rawArgs !== 'object' || rawArgs === null || Array.isArray(rawArgs))) {
    throw new ToolValidationError('Tool arguments must be an object.');
  }

  const input = (rawArgs ?? {}) as Record<string, unknown>;
  const schema = tool.parameters;
  const validated: Record<string, unknown> = {};

  for (const reqField of schema.required ?? []) {
    const v = input[reqField];
    if (v === undefined || v === null || (typeof v === 'string' && !v.trim())) {
      throw new ToolValidationError(`Missing required tool argument "${reqField}" for ${tool.name}.`);
    }
  }

  for (const [key, prop] of Object.entries(schema.properties)) {
    const val = input[key];
    if (val === undefined || val === null) continue;

    if (prop.type === 'STRING') {
      if (typeof val !== 'string') {
        throw new ToolValidationError(`Argument "${key}" must be a string.`);
      }
      const clean = assertSafeString(val, key, 200);
      if (prop.enum && prop.enum.length > 0 && !prop.enum.includes(clean)) {
        throw new ToolValidationError(`Argument "${key}" must be one of: ${prop.enum.join(', ')}.`);
      }
      if (key === 'stateId' && clean && clean !== 'ALL') {
        const resolved = normalizeStateIdentifier(clean);
        if (!resolved) {
          throw new ToolValidationError(`Unknown state identifier "${clean}".`);
        }
        validated[key] = resolved;
      } else {
        validated[key] = clean;
      }
    } else if (prop.type === 'NUMBER' || prop.type === 'INTEGER') {
      const num = typeof val === 'number' ? val : Number(val);
      if (!Number.isFinite(num)) {
        throw new ToolValidationError(`Argument "${key}" must be a finite number.`);
      }
      if (prop.type === 'INTEGER' && !Number.isInteger(num)) {
        throw new ToolValidationError(`Argument "${key}" must be an integer.`);
      }
      if (key === 'limit' && (num < 1 || num > 100)) {
        throw new ToolValidationError('Argument "limit" must be between 1 and 100.');
      }
      if (key === 'year' && (num < 1947 || num > 2035)) {
        throw new ToolValidationError('Argument "year" must be between 1947 and 2035.');
      }
      if ((key === 'marginBelow' || key === 'turnoutAbove') && num < 0) {
        throw new ToolValidationError(`Argument "${key}" cannot be negative.`);
      }
      validated[key] = num;
    } else if (prop.type === 'BOOLEAN') {
      if (typeof val !== 'boolean') {
        throw new ToolValidationError(`Argument "${key}" must be a boolean.`);
      }
      validated[key] = val;
    } else if (prop.type === 'ARRAY') {
      if (!Array.isArray(val) || val.length > 20) {
        throw new ToolValidationError(`Argument "${key}" must be an array with at most 20 items.`);
      }
      validated[key] = val.map((item) => {
        if (prop.itemsType === 'NUMBER') {
          const n = Number(item);
          if (!Number.isFinite(n)) {
            throw new ToolValidationError(`Array item in "${key}" must be numeric.`);
          }
          return n;
        }
        return assertSafeString(String(item), `${key}[]`, 120);
      });
    }
  }

  return validated;
}
