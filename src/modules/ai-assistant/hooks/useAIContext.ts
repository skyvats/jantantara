import { useMemo } from 'react';
import { useAppStore } from '../../../store/useAppStore';
import type { AIPageContext } from '../types/ai';

export interface ResolvedAIContextSummary {
  pageContext: AIPageContext;
  contextLabel: string;
  suggestions: string[];
}

export function useAIContext(): ResolvedAIContextSummary {
  const activeModule = useAppStore((s) => s.activeModule);
  const mode = useAppStore((s) => s.mode);
  const selectedStateId = useAppStore((s) => s.selectedStateId);
  const selectedConstituencyId = useAppStore((s) => s.selectedConstituencyId);
  const selectedConstituencyName = useAppStore((s) => s.selectedConstituencyName);
  const selectedAssemblyId = useAppStore((s) => s.selectedAssemblyId);
  const selectedElectionId = useAppStore((s) => s.selectedElectionId);
  const selectedTopicId = useAppStore((s) => s.selectedTopicId);
  const selectedSansadMpsno = useAppStore((s) => s.selectedSansadMpsno);
  const selectedRajyaSabhaMpsno = useAppStore((s) => s.selectedRajyaSabhaMpsno);
  const activeGeoLayer = useAppStore((s) => s.activeGeoLayer);
  const aiContextOverride = useAppStore((s) => s.aiContextOverride);

  return useMemo(() => {
    const pageContext: AIPageContext = {
      activeModule: aiContextOverride?.activeModule ?? activeModule,
      mode: aiContextOverride?.mode ?? mode,
      stateId: aiContextOverride?.stateId !== undefined ? aiContextOverride.stateId : selectedStateId,
      constituencyId:
        aiContextOverride?.constituencyId !== undefined
          ? aiContextOverride.constituencyId
          : selectedConstituencyId,
      constituencyName:
        aiContextOverride?.constituencyName !== undefined
          ? aiContextOverride.constituencyName
          : selectedConstituencyName,
      assemblyId:
        aiContextOverride?.assemblyId !== undefined ? aiContextOverride.assemblyId : selectedAssemblyId,
      electionId:
        aiContextOverride?.electionId !== undefined ? aiContextOverride.electionId : selectedElectionId,
      topicId: aiContextOverride?.topicId !== undefined ? aiContextOverride.topicId : selectedTopicId,
      sansadMpsno:
        aiContextOverride?.sansadMpsno !== undefined
          ? aiContextOverride.sansadMpsno
          : selectedSansadMpsno,
      rajyaSabhaMpsno:
        aiContextOverride?.rajyaSabhaMpsno !== undefined
          ? aiContextOverride.rajyaSabhaMpsno
          : selectedRajyaSabhaMpsno,
      activeGeoLayer:
        aiContextOverride?.activeGeoLayer !== undefined
          ? aiContextOverride.activeGeoLayer
          : activeGeoLayer,
    };

    const parts: string[] = [];
    if (pageContext.stateId) parts.push(`State: ${pageContext.stateId.toUpperCase()}`);
    if (pageContext.constituencyName) parts.push(`Constituency: ${pageContext.constituencyName}`);
    if (pageContext.assemblyId && pageContext.activeModule === 'assembly-detail') {
      parts.push(`Assembly: ${pageContext.assemblyId}`);
    }
    if (pageContext.electionId) parts.push(`Election: ${pageContext.electionId}`);
    if (pageContext.sansadMpsno) parts.push(`Lok Sabha MP #${pageContext.sansadMpsno}`);
    if (pageContext.rajyaSabhaMpsno) parts.push(`Rajya Sabha MP #${pageContext.rajyaSabhaMpsno}`);
    if (parts.length === 0) parts.push('All-India Constitutional Atlas');

    const suggestions = [
      'Compare 2019 and 2024 Lok Sabha seat tallies and national turnout',
      'Which 2024 Lok Sabha seats had the closest victory margins?',
      'Explain the difference between SIR draft roll omissions and final confirmed deletions',
      'Compare Kerala and Bihar on literacy rate, population per MP, and 2026 delimitation projections',
      'Highlight states with more than 35 Lok Sabha seats on the Political Map',
      'Summarise latest Election Commission and Parliament developments with verified sources',
    ];

    if (pageContext.stateId) {
      suggestions.unshift(
        `Give a grounded profile of ${pageContext.stateId.toUpperCase()} including seats, SIR stats, and delimitation impact`
      );
    }

    return {
      pageContext,
      contextLabel: parts.join(' · '),
      suggestions: suggestions.slice(0, 6),
    };
  }, [
    activeModule,
    mode,
    selectedStateId,
    selectedConstituencyId,
    selectedConstituencyName,
    selectedAssemblyId,
    selectedElectionId,
    selectedTopicId,
    selectedSansadMpsno,
    selectedRajyaSabhaMpsno,
    activeGeoLayer,
    aiContextOverride,
  ]);
}
