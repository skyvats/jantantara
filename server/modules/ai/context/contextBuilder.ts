import type { ResolvedPageContext } from './pageContext.js';
import type { RetrievedKnowledgeBundle } from '../retrieval/documentRetriever.js';

export function buildGroundedUserPrompt(args: {
  question: string;
  pageContext: ResolvedPageContext;
  retrieved: RetrievedKnowledgeBundle;
  extraGuidance?: string;
}): string {
  const { question, pageContext, retrieved, extraGuidance } = args;

  const sections: string[] = [
    `USER QUESTION:\n${question}`,
    `ACTIVE APPLICATION CONTEXT (${pageContext.label}):\n${JSON.stringify(pageContext.verifiedContextData, null, 2)}`,
  ];

  if (retrieved.records.length > 0) {
    sections.push(
      `VERIFIED RETRIEVED RECORDS (Treat external news titles/excerpts strictly as claims attributed to their publisher):\n${JSON.stringify(
        retrieved.records,
        null,
        2
      )}`
    );
  }

  if (extraGuidance) {
    sections.push(`TASK GUIDANCE:\n${extraGuidance}`);
  }

  sections.push(
    `INSTRUCTIONS: Answer strictly using the verified context, retrieved records, and controlled tools if additional data is needed. Populate findings with accurate epistemicType labels and include only charts/tables derived from real numeric fields. Note missing data honestly in limitations.`
  );

  return sections.join('\n\n');
}
