import { REPRESENTATIVES, STATES_AND_UTS } from '../../../data/indiaData.js';
import { resolveStateId } from '../../../data/indiaGeo.js';
import { getAllAssemblyRecords, getAssemblyById } from '../../../data/mlaAndAssembliesData.js';
import { getRajyaSabhaMemberDetail, getRajyaSabhaMembers } from '../../../services/rajyaSabhaService.js';
import { getSansadMemberDetail, getSansadMembers } from '../../../services/sansadService.js';
import type { AICitation, AIToolDefinition } from '../types/ai.types.js';
import { normalizeStateIdentifier } from '../validators/toolValidator.js';

function nowIso() {
  return new Date().toISOString();
}

export const representativeTools: AIToolDefinition[] = [
  {
    name: 'searchRepresentatives',
    description:
      'Search 18th Lok Sabha MPs (Digital Sansad), sitting Rajya Sabha MPs, Constitutional/State Executives (PM, President, CMs, Governors), and State Assembly MLAs.',
    parameters: {
      type: 'OBJECT',
      properties: {
        query: { type: 'STRING', description: 'Person name, office (e.g., Chief Minister), party code, or constituency.' },
        stateId: { type: 'STRING', description: 'Optional State/UT ID filter (e.g., in-tn, in-jh).' },
        chamber: {
          type: 'STRING',
          description: 'Optional filter: ALL, lok_sabha, rajya_sabha, executive, assembly.',
          enum: ['ALL', 'lok_sabha', 'rajya_sabha', 'executive', 'assembly'],
        },
      },
    },
    execute: async (args) => {
      const q = typeof args.query === 'string' ? args.query.trim().toLowerCase() : '';
      const stateId = typeof args.stateId === 'string' ? normalizeStateIdentifier(args.stateId) ?? undefined : undefined;
      const chamber = typeof args.chamber === 'string' ? args.chamber : 'ALL';

      const [{ members: lsMembers, source: lsSource }, { members: rsMembers, source: rsSource }] =
        await Promise.all([getSansadMembers(), getRajyaSabhaMembers()]);

      const executives =
        chamber === 'ALL' || chamber === 'executive'
          ? REPRESENTATIVES.filter((r) => {
              if (stateId && r.stateId !== stateId) return false;
              if (!q) return true;
              return (
                r.fullName.toLowerCase().includes(q) ||
                r.officeTitle.toLowerCase().includes(q) ||
                r.stateName.toLowerCase().includes(q) ||
                r.partyCode.toLowerCase().includes(q)
              );
            }).slice(0, 10)
          : [];

      const lokSabha =
        chamber === 'ALL' || chamber === 'lok_sabha'
          ? lsMembers
              .filter((m) => {
                if (stateId && resolveStateId(m.stateName) !== stateId) return false;
                if (!q) return true;
                return (
                  (m.mpFirstLastName || '').toLowerCase().includes(q) ||
                  (m.constName || '').toLowerCase().includes(q) ||
                  (m.partySname || '').toLowerCase().includes(q) ||
                  (m.partyFname || '').toLowerCase().includes(q) ||
                  (m.stateName || '').toLowerCase().includes(q)
                );
              })
              .slice(0, 10)
              .map((m) => ({
                mpsno: m.mpsno,
                name: m.mpFirstLastName,
                constituency: m.constName,
                state: m.stateName,
                partyCode: m.partySname,
                partyName: m.partyFname,
                terms: m.noOfTerms,
                qualification: m.qualification,
                status: m.status,
              }))
          : [];

      const rajyaSabha =
        chamber === 'ALL' || chamber === 'rajya_sabha'
          ? rsMembers
              .filter((m) => {
                if (stateId && resolveStateId(m.state) !== stateId) return false;
                if (!q) return true;
                return (
                  m.name.toLowerCase().includes(q) ||
                  m.partyCode.toLowerCase().includes(q) ||
                  m.party.toLowerCase().includes(q) ||
                  m.state.toLowerCase().includes(q)
                );
              })
              .slice(0, 8)
              .map((m) => ({
                mpsno: m.mpsno,
                name: m.name,
                state: m.state,
                partyCode: m.partyCode,
                partyName: m.party,
                term: m.term,
                currentMinister: m.currentMinister,
                profileUrl: m.officialProfileUrl,
              }))
          : [];

      const assemblies =
        chamber === 'ALL' || chamber === 'assembly'
          ? getAllAssemblyRecords()
              .filter((a) => {
                if (stateId && a.stateId !== stateId) return false;
                if (!q) return Boolean(a.mla.name);
                return (
                  a.name.toLowerCase().includes(q) ||
                  (a.mla.name || '').toLowerCase().includes(q) ||
                  a.districtName.toLowerCase().includes(q) ||
                  (a.mla.partyCode || '').toLowerCase().includes(q)
                );
              })
              .slice(0, 8)
              .map((a) => ({
                id: a.id,
                acNo: a.acNo,
                name: a.name,
                stateName: a.stateName,
                districtName: a.districtName,
                lokSabhaPcName: a.lokSabhaPcName,
                mlaName: a.mla.name,
                mlaParty: a.mla.partyCode,
                mlaStatus: a.mla.status,
                lastVerified: a.mla.lastVerified,
              }))
          : [];

      const citations: AICitation[] = [
        {
          title: 'Digital Sansad — 18th Lok Sabha & Rajya Sabha Member Directories',
          url: 'https://sansad.in/ls/members',
          publisher: 'Parliament of India (Digital Sansad)',
          sourceType: 'official',
          publishedAt: '2026',
          retrievedAt: nowIso(),
        },
      ];

      if (executives.length > 0 && executives[0].officialProfileUrl) {
        citations.push({
          title: `${executives[0].fullName} — ${executives[0].officeTitle}`,
          url: executives[0].officialProfileUrl,
          publisher: executives[0].sourceName,
          sourceType: 'official',
          publishedAt: executives[0].lastVerified,
          retrievedAt: nowIso(),
        });
      }

      return {
        toolName: 'searchRepresentatives',
        summary: `Matched ${executives.length} executive/curated profiles, ${lokSabha.length} Lok Sabha MPs (${lsSource}), ${rajyaSabha.length} Rajya Sabha MPs (${rsSource}), and ${assemblies.length} assembly records.`,
        data: {
          executives,
          lokSabha,
          rajyaSabha,
          assemblies,
        },
        citations,
      };
    },
  },
  {
    name: 'getParliamentarianProfile',
    description:
      'Fetch complete parliamentary profile details for a specific Lok Sabha or Rajya Sabha MP using their mpsno identifier.',
    parameters: {
      type: 'OBJECT',
      properties: {
        house: { type: 'STRING', description: 'lok_sabha or rajya_sabha', enum: ['lok_sabha', 'rajya_sabha'] },
        mpsno: { type: 'INTEGER', description: 'Official Digital Sansad member ID (mpsno).' },
      },
      required: ['house', 'mpsno'],
    },
    execute: async (args) => {
      const mpsno = Number(args.mpsno);
      const house = args.house === 'rajya_sabha' ? 'rajya_sabha' : 'lok_sabha';

      if (house === 'lok_sabha') {
        const detail = await getSansadMemberDetail(mpsno);
        if (!detail) {
          return {
            toolName: 'getParliamentarianProfile',
            summary: `No Lok Sabha MP found for mpsno ${mpsno}.`,
            data: null,
            citations: [],
          };
        }
        return {
          toolName: 'getParliamentarianProfile',
          summary: `Loaded Lok Sabha profile for ${detail.profile.fullName} (${detail.profile.constituency}, ${detail.profile.stateName}).`,
          data: detail,
          citations: [
            {
              title: `${detail.profile.fullName} — Digital Sansad Lok Sabha Profile`,
              url: detail.profile.sansadPortalUrl,
              publisher: 'Digital Sansad (sansad.in)',
              sourceType: 'official',
              publishedAt: null,
              retrievedAt: nowIso(),
            },
          ],
        };
      }

      const detail = await getRajyaSabhaMemberDetail(mpsno);
      if (!detail) {
        return {
          toolName: 'getParliamentarianProfile',
          summary: `No Rajya Sabha MP found for mpsno ${mpsno}.`,
          data: null,
          citations: [],
        };
      }
      return {
        toolName: 'getParliamentarianProfile',
        summary: `Loaded Rajya Sabha profile for ${detail.summary.name} (${detail.summary.state}).`,
        data: detail,
        citations: [
          {
            title: `${detail.summary.name} — Digital Sansad Rajya Sabha Profile`,
            url: detail.summary.officialProfileUrl,
            publisher: 'Digital Sansad Rajya Sabha',
            sourceType: 'official',
            publishedAt: null,
            retrievedAt: nowIso(),
          },
        ],
      };
    },
  },
  {
    name: 'getAssemblyConstituencyDetail',
    description:
      'Retrieve Assembly Constituency (Vidhan Sabha) details including sitting MLA status, Census demographics, local bodies, and electoral roll.',
    parameters: {
      type: 'OBJECT',
      properties: {
        assemblyId: { type: 'STRING', description: 'Assembly constituency ID (e.g., ac-in-jh-036) or name.' },
        stateId: { type: 'STRING', description: 'Optional State ID when searching by name.' },
      },
      required: ['assemblyId'],
    },
    execute: async (args) => {
      const rawId = String(args.assemblyId || '').trim();
      const stateId = typeof args.stateId === 'string' ? normalizeStateIdentifier(args.stateId) ?? undefined : undefined;
      let ac = getAssemblyById(rawId);
      if (!ac) {
        const lower = rawId.toLowerCase();
        ac =
          getAllAssemblyRecords().find(
            (a) =>
              a.name.toLowerCase() === lower && (!stateId || a.stateId === stateId)
          ) ??
          getAllAssemblyRecords().find(
            (a) => a.name.toLowerCase().includes(lower) && (!stateId || a.stateId === stateId)
          ) ??
          null;
      }

      if (!ac) {
        return {
          toolName: 'getAssemblyConstituencyDetail',
          summary: `Assembly constituency "${rawId}" was not found.`,
          data: null,
          citations: [],
        };
      }

      const st = STATES_AND_UTS.find((s) => s.id === ac.stateId);
      return {
        toolName: 'getAssemblyConstituencyDetail',
        summary: `Loaded AC-${ac.acNo} ${ac.name} (${ac.stateName}), MLA: ${ac.mla.name ?? 'Verification Pending'}.`,
        data: {
          assembly: ac,
          state: st ? { id: st.id, name: st.name, assemblySeats: st.assemblySeats, lokSabhaSeats: st.lokSabhaSeats } : null,
        },
        citations: [
          {
            title: `${ac.name} (${ac.stateName}) — Official MLA & Electoral Roll Record`,
            url: ac.mla.officialProfileUrl || 'https://eci.gov.in/',
            publisher: ac.mla.sourceName,
            sourceType: 'official',
            publishedAt: ac.mla.lastVerified,
            retrievedAt: nowIso(),
          },
        ],
      };
    },
  },
];
