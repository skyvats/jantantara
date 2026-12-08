import {
  SIR_ASSEMBLY_RECORDS,
  SIR_DISTRICT_RECORDS,
  STATE_ELECTORAL_STATISTICS,
  getSirStateRecords,
} from '../../../data/electionCommissionData.js';
import type { AICitation, AIToolDefinition } from '../types/ai.types.js';
import { normalizeStateIdentifier } from '../validators/toolValidator.js';

function nowIso() {
  return new Date().toISOString();
}

export const sirTools: AIToolDefinition[] = [
  {
    name: 'getElectoralRollAndSirStats',
    description:
      'Retrieve official ECI aggregate voter statistics (male/female/third-gender electors, turnout, polling booths) and Special Intensive Revision (SIR 2025-2026) aggregate roll changes. Aggregate data only; never contains individual voter records.',
    parameters: {
      type: 'OBJECT',
      properties: {
        stateId: { type: 'STRING', description: 'Optional State/UT ID filter (e.g., in-br, in-up, in-wb, in-jh).' },
      },
    },
    execute: async (args) => {
      const stateId = typeof args.stateId === 'string' ? normalizeStateIdentifier(args.stateId) ?? undefined : undefined;
      const allSir = getSirStateRecords();
      const filteredSir = stateId ? allSir.filter((s) => s.stateId === stateId) : allSir;
      const filteredEc = stateId
        ? STATE_ELECTORAL_STATISTICS.filter((e) => e.stateId === stateId)
        : STATE_ELECTORAL_STATISTICS;

      const totalElectors = filteredEc.reduce((s, r) => s + r.totalElectors, 0);
      const totalVotesCast = filteredEc.reduce((s, r) => s + (r.votesCast ?? 0), 0);
      const totalBooths = filteredEc.reduce((s, r) => s + (r.pollingBooths ?? 0), 0);

      const districtSir = stateId ? SIR_DISTRICT_RECORDS.filter((d) => d.stateId === stateId).slice(0, 12) : [];
      const assemblySir = stateId ? SIR_ASSEMBLY_RECORDS.filter((a) => a.stateId === stateId).slice(0, 12) : [];

      const citations: AICitation[] = [
        {
          title: 'Election Commission of India — Statistical Report No. 12 & SIR Roll Revision',
          url: 'https://www.eci.gov.in/',
          publisher: 'Election Commission of India (ECI)',
          sourceType: 'official',
          publishedAt: '2026',
          retrievedAt: nowIso(),
        },
      ];

      if (filteredSir[0]?.officialPortalUrl) {
        citations.push({
          title: `${filteredSir[0].stateName} Chief Electoral Officer (SIR Revision)`,
          url: filteredSir[0].officialPortalUrl,
          publisher: filteredSir[0].sourceName,
          sourceType: 'official',
          publishedAt: filteredSir[0].referenceDate,
          retrievedAt: nowIso(),
        });
      }

      return {
        toolName: 'getElectoralRollAndSirStats',
        summary: `Retrieved aggregate ECI roll metrics (${totalElectors.toLocaleString('en-IN')} electors across ${filteredEc.length} jurisdictions) and ${filteredSir.length} SIR records.`,
        data: {
          aggregateElectoralSummary: {
            jurisdictionsCount: filteredEc.length,
            totalRegisteredElectors: totalElectors,
            totalVotesCast,
            computedTurnoutPercent: totalElectors ? Number(((totalVotesCast / totalElectors) * 100).toFixed(2)) : null,
            totalPollingBooths: totalBooths,
          },
          stateElectoralStatistics: filteredEc.slice(0, 15),
          sirFormula:
            'Net Roll Change = (Additions & Restorations via Form 6 / Claims) − (Draft Omissions & Post-Adjudication Deletions)',
          sirStateRecords: filteredSir.slice(0, 15),
          sirDistrictSamples: districtSir,
          sirAssemblySamples: assemblySir,
        },
        citations,
        epistemicNote:
          'SIR analysis strictly uses aggregate published counts. Draft omissions are provisional roll scrutiny entries subject to claims/objections and Form 6 restorations—never classify draft omissions as final confirmed deletions unless marked "Final Roll Published" with explicit post-adjudication figures.',
      };
    },
  },
];
