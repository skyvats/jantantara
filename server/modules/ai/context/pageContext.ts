import { CONSTITUENCIES, STATES_AND_UTS } from '../../../data/indiaData.js';
import { ELECTION_EVENTS } from '../../../data/electionIntelligenceData.js';
import { getAssemblyById } from '../../../data/mlaAndAssembliesData.js';
import { getTrendingTopics } from '../../../services/newsFeedService.js';
import { getRajyaSabhaMemberDetail } from '../../../services/rajyaSabhaService.js';
import { getSansadMemberDetail } from '../../../services/sansadService.js';
import { isSafeEntityId } from '../../../middleware/requestValidation.js';
import type { AIPageContext, AICitation } from '../types/ai.types.js';
import { normalizeStateIdentifier } from '../validators/toolValidator.js';

export interface ResolvedPageContext {
  activeModule: string;
  mode: 'citizen' | 'research';
  label: string;
  verifiedContextData: Record<string, unknown>;
  contextCitations: AICitation[];
}

export async function resolveVerifiedPageContext(rawContext?: AIPageContext): Promise<ResolvedPageContext> {
  const activeModule =
    typeof rawContext?.activeModule === 'string' ? rawContext.activeModule.slice(0, 48) : 'overview';
  const mode = rawContext?.mode === 'research' ? 'research' : 'citizen';

  const verified: Record<string, unknown> = {
    activeModule,
    mode,
  };
  const citations: AICitation[] = [];
  const labelParts: string[] = [];
  const now = new Date().toISOString();

  // Never trust client-supplied facts; validate IDs and resolve authoritative server records
  if (rawContext?.stateId && isSafeEntityId(rawContext.stateId)) {
    const resolvedStateId = normalizeStateIdentifier(rawContext.stateId);
    const state = resolvedStateId ? STATES_AND_UTS.find((s) => s.id === resolvedStateId) : null;
    if (state) {
      verified.state = {
        id: state.id,
        name: state.name,
        type: state.type,
        region: state.region,
        capital: state.capital,
        lokSabhaSeats: state.lokSabhaSeats,
        rajyaSabhaSeats: state.rajyaSabhaSeats,
        assemblySeats: state.assemblySeats,
        districtsCount: state.districtsCount,
        population2011: state.population2011,
        literacyRate2011: state.literacyRate2011,
        sexRatio2011: state.sexRatio2011,
        urbanPercent2011: state.urbanPercent2011,
        sourceYear: state.sourceYear,
      };
      labelParts.push(state.name);
      citations.push({
        title: `${state.name} — Census 2011 & Constitutional Seats Baseline`,
        url: 'https://censusindia.gov.in/',
        publisher: 'JANATANTRA Verified State Registry',
        sourceType: 'official',
        publishedAt: state.sourceYear,
        retrievedAt: now,
      });
    }
  }

  if (rawContext?.assemblyId && isSafeEntityId(rawContext.assemblyId)) {
    const ac = getAssemblyById(rawContext.assemblyId);
    if (ac) {
      verified.assembly = {
        id: ac.id,
        acNo: ac.acNo,
        name: ac.name,
        stateName: ac.stateName,
        districtName: ac.districtName,
        lokSabhaPcName: ac.lokSabhaPcName,
        category: ac.category,
        mla: {
          name: ac.mla.name,
          partyCode: ac.mla.partyCode,
          partyName: ac.mla.partyName,
          status: ac.mla.status,
          electionYear: ac.mla.electionYear,
          lastVerified: ac.mla.lastVerified,
        },
        electoralRoll: ac.electoralRoll,
      };
      labelParts.push(`${ac.name} (AC-${ac.acNo})`);
      citations.push({
        title: `${ac.name} Assembly Constituency — ${ac.stateName}`,
        url: ac.mla.officialProfileUrl || 'https://eci.gov.in/',
        publisher: ac.mla.sourceName,
        sourceType: 'official',
        publishedAt: ac.mla.lastVerified,
        retrievedAt: now,
      });
    }
  }

  if (rawContext?.constituencyId && isSafeEntityId(rawContext.constituencyId)) {
    const pc = CONSTITUENCIES.find((c) => c.id === rawContext.constituencyId);
    if (pc) {
      verified.constituency = {
        id: pc.id,
        name: pc.name,
        eciCode: pc.eciCode,
        stateName: pc.stateName,
        category: pc.category,
        electors2024: pc.electors2024,
        turnout2024: pc.turnout2024,
        assemblySegments: pc.assemblySegments?.map((s) => s.name) ?? [],
      };
      labelParts.push(`${pc.name} PC`);
    }
  }

  if (rawContext?.electionId && isSafeEntityId(rawContext.electionId)) {
    const ev = ELECTION_EVENTS.find((e) => e.id === rawContext.electionId);
    if (ev) {
      verified.election = {
        id: ev.id,
        name: ev.name,
        year: ev.year,
        status: ev.status,
        totalSeats: ev.totalSeats,
        majorityMark: ev.majorityMark,
        turnoutPercent: ev.turnoutPercent,
        authorityName: ev.authorityName,
      };
      labelParts.push(ev.shortTitle);
      citations.push({
        title: ev.name,
        url: ev.authorityUrl,
        publisher: ev.authorityName,
        sourceType: 'official',
        publishedAt: String(ev.year),
        retrievedAt: now,
      });
    }
  }

  if (typeof rawContext?.sansadMpsno === 'number' && Number.isInteger(rawContext.sansadMpsno)) {
    const detail = await getSansadMemberDetail(rawContext.sansadMpsno);
    if (detail) {
      verified.lokSabhaMp = {
        mpsno: detail.profile.mpsno,
        fullName: detail.profile.fullName,
        constituency: detail.profile.constituency,
        stateName: detail.profile.stateName,
        party: detail.profile.partyFname,
        partyCode: detail.profile.partySname,
        ministerialStatus: detail.dashboard.ministerialStatus,
      };
      labelParts.push(`MP: ${detail.profile.fullName}`);
      citations.push({
        title: `${detail.profile.fullName} — Digital Sansad`,
        url: detail.profile.sansadPortalUrl,
        publisher: 'Parliament of India (Digital Sansad)',
        sourceType: 'official',
        publishedAt: null,
        retrievedAt: now,
      });
    }
  }

  if (typeof rawContext?.rajyaSabhaMpsno === 'number' && Number.isInteger(rawContext.rajyaSabhaMpsno)) {
    const rs = await getRajyaSabhaMemberDetail(rawContext.rajyaSabhaMpsno);
    if (rs) {
      verified.rajyaSabhaMp = {
        mpsno: rs.summary.mpsno,
        name: rs.summary.name,
        state: rs.summary.state,
        party: rs.summary.party,
        term: rs.summary.term,
      };
      labelParts.push(`RS MP: ${rs.summary.name}`);
      citations.push({
        title: `${rs.summary.name} — Digital Sansad Rajya Sabha`,
        url: rs.summary.officialProfileUrl,
        publisher: 'Digital Sansad Rajya Sabha',
        sourceType: 'official',
        publishedAt: null,
        retrievedAt: now,
      });
    }
  }

  if (rawContext?.topicId && isSafeEntityId(rawContext.topicId)) {
    const topics = await getTrendingTopics();
    const topic = topics.find((t) => t.id === rawContext.topicId);
    if (topic) {
      verified.topic = {
        id: topic.id,
        title: topic.title,
        category: topic.category,
        neutralSummary: topic.neutralSummary,
      };
      labelParts.push(topic.title);
    }
  }

  return {
    activeModule,
    mode,
    label: labelParts.length > 0 ? labelParts.join(' · ') : `All-India (${activeModule})`,
    verifiedContextData: verified,
    contextCitations: citations,
  };
}
