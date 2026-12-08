import { Type, type FunctionDeclaration, type Schema } from '@google/genai';
import type { AIToolDefinition } from '../types/ai.types.js';

export const AI_RESPONSE_GEMINI_SCHEMA: Schema = {
  type: Type.OBJECT,
  description: 'Structured grounded response from JANATANTRA Indian Democracy Intelligence.',
  properties: {
    status: {
      type: Type.STRING,
      description: 'Response completeness status: success, partial, or error.',
    },
    summary: {
      type: Type.STRING,
      description: 'Concise 1-2 sentence executive takeaway.',
    },
    answer: {
      type: Type.STRING,
      description:
        'Clear, neutral, well-structured explanation distinguishing official verified facts, historical records, news claims, estimates, and unavailable information.',
    },
    findings: {
      type: Type.ARRAY,
      description: 'Key structured factual points extracted from verified tool outputs.',
      items: {
        type: Type.OBJECT,
        properties: {
          label: { type: Type.STRING, description: 'Short label for the finding or metric.' },
          value: { type: Type.STRING, description: 'Verified figure or factual statement.' },
          epistemicType: {
            type: Type.STRING,
            description:
              'One of: verified_official, historical_record, news_reported, estimate, ai_interpretation, unavailable.',
          },
          sourceRef: { type: Type.STRING, description: 'Source publisher or portal name.' },
        },
        required: ['label', 'value', 'epistemicType'],
      },
    },
    visualization: {
      type: Type.OBJECT,
      description: 'Optional data visualization payload strictly derived from retrieved backend data.',
      properties: {
        type: {
          type: Type.STRING,
          description: 'Allowed types: none, table, bar, line, pie, map.',
        },
        title: { type: Type.STRING, description: 'Short descriptive chart or table title.' },
        columns: {
          type: Type.ARRAY,
          description: 'Column headers when type is table.',
          items: { type: Type.STRING },
        },
        rows: {
          type: Type.ARRAY,
          description: 'Rows of string values when type is table.',
          items: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        categories: {
          type: Type.ARRAY,
          description: 'Category labels when type is bar or line.',
          items: { type: Type.STRING },
        },
        seriesName: { type: Type.STRING, description: 'Series name for bar/line chart.' },
        seriesValues: {
          type: Type.ARRAY,
          description: 'Numeric values matching categories for bar/line chart.',
          items: { type: Type.NUMBER },
        },
        slices: {
          type: Type.ARRAY,
          description: 'Pie slices when type is pie.',
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              value: { type: Type.NUMBER },
            },
            required: ['name', 'value'],
          },
        },
      },
      required: ['type'],
    },
    limitations: {
      type: Type.ARRAY,
      description: 'Explicit dataset coverage gaps, missing fields, or scope caveats.',
      items: { type: Type.STRING },
    },
    followUpSuggestions: {
      type: Type.ARRAY,
      description: '2-3 helpful next questions grounded in JANATANTRA capabilities.',
      items: { type: Type.STRING },
    },
  },
  required: ['status', 'summary', 'answer', 'findings', 'limitations'],
};

function mapToolParamType(type: 'STRING' | 'NUMBER' | 'INTEGER' | 'BOOLEAN' | 'ARRAY'): Type {
  switch (type) {
    case 'NUMBER':
      return Type.NUMBER;
    case 'INTEGER':
      return Type.INTEGER;
    case 'BOOLEAN':
      return Type.BOOLEAN;
    case 'ARRAY':
      return Type.ARRAY;
    default:
      return Type.STRING;
  }
}

export function toGeminiFunctionDeclarations(tools: AIToolDefinition[]): FunctionDeclaration[] {
  return tools.map((tool) => {
    const properties: Record<string, Schema> = {};
    for (const [key, prop] of Object.entries(tool.parameters.properties)) {
      const schema: Schema = {
        type: mapToolParamType(prop.type),
        description: prop.description,
      };
      if (prop.enum && prop.enum.length > 0) {
        schema.enum = prop.enum;
      }
      if (prop.type === 'ARRAY') {
        schema.items = {
          type: prop.itemsType === 'NUMBER' ? Type.NUMBER : Type.STRING,
        };
      }
      properties[key] = schema;
    }

    return {
      name: tool.name,
      description: tool.description,
      parameters: {
        type: Type.OBJECT,
        properties,
        required: tool.parameters.required ?? [],
      },
    };
  });
}
