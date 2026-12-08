import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type {
  SansadMemberDetail,
  SansadMemberSummary,
  SansadPartySummary,
} from '../../src/types/domain.js';
import { computeDelimitationComparison } from '../data/indiaData.js';
import { resolveStateId } from '../data/indiaGeo.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let cachedMembers: SansadMemberSummary[] | null = null;
let lastMembersFetchAt = 0;
const CACHE_TTL_MS = 1000 * 60 * 30; // 30 mins

const detailCache = new Map<number, { data: Record<string, unknown>; fetchedAt: number }>();

import { buildProxiedPhotoUrl } from './photoProxy.js';

function withProxiedPhoto(m: SansadMemberSummary): SansadMemberSummary {
  const original = m.originalImageUrl || m.imageUrl || null;
  return {
    ...m,
    originalImageUrl: original,
    imageUrl: buildProxiedPhotoUrl(original),
    photoAttribution: 'Digital Sansad (sansad.in)',
  };
}

function loadSnapshotMembers(): SansadMemberSummary[] {
  const snapPath = path.resolve(__dirname, '../data/sansad_ls18_snapshot.json');
  const raw = JSON.parse(fs.readFileSync(snapPath, 'utf8')) as {
    membersDtoList?: SansadMemberSummary[];
  };
  return (raw.membersDtoList ?? []).map(withProxiedPhoto);
}

export async function getSansadMembers(): Promise<{
  members: SansadMemberSummary[];
  source: 'live-sansad-api' | 'cached-snapshot';
}> {
  const now = Date.now();
  if (cachedMembers && now - lastMembersFetchAt < CACHE_TTL_MS) {
    return { members: cachedMembers, source: 'live-sansad-api' };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const resp = await fetch('https://sansad.in/api_ls/member?loksabha=18&page=1&size=600', {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    clearTimeout(timer);
    if (resp.ok) {
      const json = (await resp.json()) as { membersDtoList?: SansadMemberSummary[] };
      if (Array.isArray(json.membersDtoList) && json.membersDtoList.length > 100) {
        cachedMembers = json.membersDtoList.map(withProxiedPhoto);
        lastMembersFetchAt = now;
        return { members: cachedMembers, source: 'live-sansad-api' };
      }
    }
  } catch {
    // Graceful fallback to verified bundled snapshot
  }

  if (!cachedMembers) {
    cachedMembers = loadSnapshotMembers();
  }
  return { members: cachedMembers, source: 'cached-snapshot' };
}

export async function getSansadParties(): Promise<SansadPartySummary[]> {
  const { members } = await getSansadMembers();
  const map = new Map<string, SansadPartySummary>();
  for (const m of members) {
    const code = (m.partySname || 'IND').trim();
    const existing = map.get(code);
    if (existing) {
      existing.count += 1;
    } else {
      map.set(code, {
        partySname: code,
        partyFname: (m.partyFname || code).trim(),
        count: 1,
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => b.count - a.count);
}

function cleanStr(val: unknown): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.replace(/<\/?body>/gi, '').replace(/<br\s*\/?>/gi, ', ').trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parseEmails(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.filter((x): x is string => typeof x === 'string' && x.includes('@'));
  if (typeof raw === 'string') {
    const matches = raw.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g);
    return matches ? Array.from(new Set(matches)) : [];
  }
  return [];
}

export async function getSansadMemberDetail(mpsno: number): Promise<SansadMemberDetail | null> {
  const { members } = await getSansadMembers();
  const summary = members.find((m) => m.mpsno === mpsno);

  let liveRaw: Record<string, unknown> | null = null;
  const cached = detailCache.get(mpsno);
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    liveRaw = cached.data;
  } else {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      const resp = await fetch(`https://sansad.in/api_ls/member/${mpsno}`, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      clearTimeout(timer);
      if (resp.ok) {
        const json = (await resp.json()) as Record<string, unknown>;
        if (json && typeof json.mpsno === 'number') {
          liveRaw = json;
          detailCache.set(mpsno, { data: json, fetchedAt: Date.now() });
        }
      }
    } catch {
      // Fallback to summary data
    }
  }

  if (!liveRaw && !summary) return null;

  const stateName = cleanStr(liveRaw?.stateName) ?? summary?.stateName ?? 'India';
  const constituency = cleanStr(liveRaw?.constituency) ?? summary?.constName ?? 'Not Available';
  const partyFname = cleanStr(liveRaw?.partyFname) ?? summary?.partyFname ?? 'Independent';
  const partySname = cleanStr(liveRaw?.partySname) ?? summary?.partySname ?? 'IND';
  const stateId = resolveStateId(stateName);
  const { rows: delimRows } = computeDelimitationComparison('illustrative-2026-bill');
  const stateDelim = delimRows.find((r) => r.stateId === stateId);

  return {
    profile: {
      mpsno,
      fullName:
        cleanStr(liveRaw?.fullName) ??
        cleanStr(liveRaw?.firstLastName) ??
        summary?.mpFirstLastName ??
        `Member #${mpsno}`,
      initial: cleanStr(liveRaw?.initial) ?? summary?.initial ?? '',
      constituency,
      stateName,
      stateCode: cleanStr(liveRaw?.stateCode) ?? '',
      partyFname,
      partySname,
      originalPhotoUrl: cleanStr(liveRaw?.photoUrl) ?? summary?.originalImageUrl ?? null,
      photoUrl: buildProxiedPhotoUrl(cleanStr(liveRaw?.photoUrl) ?? summary?.originalImageUrl ?? null),
      photoAttribution: 'Digital Sansad (sansad.in)',
      email: parseEmails(liveRaw?.email ?? summary?.email),
      presentAddress: cleanStr(liveRaw?.presentFaddr) ?? cleanStr(summary?.presentFaddr),
      presentPin: cleanStr(liveRaw?.presentLaddr) ?? cleanStr(summary?.presentLaddr),
      permanentAddress: cleanStr(liveRaw?.permanentFaddr) ?? cleanStr(summary?.permanentFaddr),
      permanentPin: cleanStr(liveRaw?.permanentLaddr) ?? cleanStr(summary?.permanentLaddr),
      delhiPhone: cleanStr(liveRaw?.delhiPhone) ?? cleanStr(summary?.delhiPhone),
      personalPhone: cleanStr(liveRaw?.personalPhone) ?? cleanStr(summary?.personalPhone),
      dateOfBirth: cleanStr(liveRaw?.dateOfBirth) ?? cleanStr(summary?.dob),
      maritalStatus: cleanStr(liveRaw?.maritalStatus) ?? cleanStr(summary?.maritalStatus),
      councilMinSts: cleanStr(liveRaw?.councilMinSts),
      loksabhaExpr: cleanStr(liveRaw?.loksabhaExpr) ?? cleanStr(summary?.lsExpr),
      categoryCode: cleanStr(liveRaw?.categoryCode) ?? cleanStr(summary?.categoryCode),
      socials: {
        facebook: cleanStr(liveRaw?.facebook),
        twitter: cleanStr(liveRaw?.twitter),
        instagram: cleanStr(liveRaw?.instagram),
        linkedIn: cleanStr(liveRaw?.linkedIn),
      },
      sansadPortalUrl: `https://sansad.in/ls/members/biography/${mpsno}`,
    },
    otherDetails: {
      qualificationName: cleanStr(liveRaw?.qualificationName) ?? cleanStr(summary?.qualification),
      education: cleanStr(liveRaw?.education),
      mainProfession: cleanStr(liveRaw?.mainProfessionName) ?? cleanStr(summary?.profession),
      otherProfession: cleanStr(liveRaw?.otherProfessionName) ?? cleanStr(summary?.profession2),
      fatherName: cleanStr(liveRaw?.fatherName),
      motherName: cleanStr(liveRaw?.motherName),
      spouseName: cleanStr(liveRaw?.spouseName),
      birthPlace: cleanStr(liveRaw?.birthPlace),
      marriageDate: cleanStr(liveRaw?.marriageDate),
      sons: cleanStr(liveRaw?.sons),
      daughters: cleanStr(liveRaw?.daughters),
      booksPublished: cleanStr(liveRaw?.booksPublished),
      literary: cleanStr(liveRaw?.literary),
      socialActivities: cleanStr(liveRaw?.social),
      interests: cleanStr(liveRaw?.interest),
      hobbies: cleanStr(liveRaw?.hobbies),
      sports: cleanStr(liveRaw?.sports),
      countriesVisited: cleanStr(liveRaw?.countriesVisited),
      otherInfo: cleanStr(liveRaw?.otherInfo),
      freedomFighter: cleanStr(liveRaw?.freedom),
    },
    attendance: {
      loksabha: 18,
      sittingStatus: summary?.status || 'Sitting',
      termsServed: cleanStr(liveRaw?.loksabhaExpr) ?? cleanStr(summary?.lsExpr),
      note: 'Digital Sansad restricts automated session-wise attendance & debate XHR endpoints behind NIC browser session tokens. Open the official Digital Sansad biography tab below for live session attendance.',
      officialAttendanceUrl: `https://sansad.in/ls/members/biography/${mpsno}`,
    },
    dashboard: {
      loksabha: 18,
      partyCode: partySname,
      partyName: partyFname,
      stateName,
      constituency,
      ministerialStatus: cleanStr(liveRaw?.councilMinSts) ? 'Council of Ministers' : 'Private Member (MP)',
      delimitationContext: {
        stateCurrentSeats: stateDelim?.currentSeats ?? null,
        stateProposedSeats: stateDelim?.proposedSeats ?? null,
        statePopPerRep: stateDelim?.popPerCurrentRep ?? null,
        note: stateDelim
          ? `${stateName} currently elects ${stateDelim.currentSeats} Lok Sabha MPs (1 MP per ${stateDelim.popPerCurrentRep.toLocaleString('en-IN')} residents based on Census 2011). Under the illustrative expansion model, ${stateName} would project ${stateDelim.proposedSeats} seats (+${stateDelim.absoluteIncrease}).`
          : 'State delimitation projection not available.',
      },
    },
    debates: {
      loksabha: 18,
      note: 'Session-wise floor speeches and Starred/Unstarred Question PDFs are hosted on Digital Sansad eLibrary.',
      officialDebatesUrl: `https://sansad.in/ls/debates`,
      officialQuestionsUrl: `https://sansad.in/ls/questions`,
    },
  };
}
