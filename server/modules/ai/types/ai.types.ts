export type SourceClassification =
  | 'official'
  | 'historical'
  | 'news'
  | 'estimate'
  | 'analysis';

export interface AICitation {
  title: string;
  url: string | null;
  publisher: string;
  sourceType: SourceClassification;
  publishedAt: string | null;
  retrievedAt: string;
}

export type AIVisualizationType = 'none' | 'table' | 'bar' | 'line' | 'pie' | 'map';

export interface AITableVisualizationData {
  title?: string;
  columns: string[];
  rows: Array<Array<string | number | null>>;
}

export interface AIChartSeries {
  name: string;
  data: number[];
  color?: string;
}

export interface AIChartVisualizationData {
  title?: string;
  xLabel?: string;
  yLabel?: string;
  categories: string[];
  series: AIChartSeries[];
}

export interface AIPieVisualizationData {
  title?: string;
  slices: Array<{ name: string; value: number; color?: string }>;
}

export interface AIVisualization {
  type: AIVisualizationType;
  data:
    | AITableVisualizationData
    | AIChartVisualizationData
    | AIPieVisualizationData
    | Record<string, unknown>
    | null;
}

export type AIMapOperation =
  | 'FILTER_CONSTITUENCIES'
  | 'HIGHLIGHT_STATE'
  | 'OPEN_LAYER'
  | 'COMPARE_STATES';

export interface AIMapAction {
  operation: AIMapOperation;
  layer: 'states' | 'lok_sabha' | 'districts' | 'assembly';
  title: string;
  filters: {
    stateId?: string;
    stateIds?: string[];
    partyCode?: string;
    marginBelow?: number;
    turnoutAbove?: number;
    category?: 'GEN' | 'SC' | 'ST';
    metric?: 'lokSabhaSeats' | 'literacyRate2011' | 'population2011';
    matchedIds?: string[];
    matchedCount?: number;
  };
}

export interface AIUsage {
  inputTokens: number | null;
  outputTokens: number | null;
  model?: string;
  provider?: string;
  cached?: boolean;
}

export interface AIFindingItem {
  label: string;
  value: string;
  epistemicType: 'verified_official' | 'historical_record' | 'news_reported' | 'estimate' | 'ai_interpretation' | 'unavailable';
  sourceRef?: string;
}

export interface AIResponse {
  status: 'success' | 'partial' | 'error';
  answer: string;
  summary: string;
  findings: AIFindingItem[];
  citations: AICitation[];
  visualization: AIVisualization;
  mapAction: AIMapAction | null;
  limitations: string[];
  usage: AIUsage;
  followUpSuggestions?: string[];
  toolsExecuted?: string[];
  errorCode?: string;
}

export interface AIPageContext {
  activeModule?: string;
  mode?: 'citizen' | 'research';
  stateId?: string | null;
  constituencyId?: string | null;
  constituencyName?: string | null;
  assemblyId?: string | null;
  electionId?: string | null;
  topicId?: string | null;
  sansadMpsno?: number | null;
  rajyaSabhaMpsno?: number | null;
  activeGeoLayer?: string | null;
}

export interface AIChatHistoryTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface AIChatRequestBody {
  message: string;
  history?: AIChatHistoryTurn[];
  pageContext?: AIPageContext;
}

export interface AIStatusPayload {
  aiEnabled: boolean;
  provider: string;
  model: string;
  configured: boolean;
  status: 'ready' | 'unconfigured' | 'disabled';
  dailyLimit: number;
  dailyUsed: number;
  dailyRemaining: number;
  message: string;
}

export interface AIToolParameterProperty {
  type: 'STRING' | 'NUMBER' | 'INTEGER' | 'BOOLEAN' | 'ARRAY';
  description: string;
  enum?: string[];
  itemsType?: 'STRING' | 'NUMBER';
}

export interface AIToolSchema {
  type: 'OBJECT';
  properties: Record<string, AIToolParameterProperty>;
  required?: string[];
}

export interface AIToolResult {
  toolName: string;
  summary: string;
  data: unknown;
  citations: AICitation[];
  epistemicNote?: string;
}

export interface AIToolDefinition {
  name: string;
  description: string;
  parameters: AIToolSchema;
  execute: (args: Record<string, unknown>) => Promise<AIToolResult>;
}
