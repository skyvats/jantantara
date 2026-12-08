import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type { GeoFeatureCollection, GeoLayerType, SansadMemberSummary, StateUnit } from '../../src/types/domain.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const STATE_NAME_TO_ID: Record<string, string> = {
  'andaman and nicobar': 'in-an',
  'andaman & nicobar islands': 'in-an',
  'andhra pradesh': 'in-ap',
  'arunachal pradesh': 'in-ar',
  'assam': 'in-as',
  'bihar': 'in-br',
  'chandigarh': 'in-ch',
  'chhattisgarh': 'in-cg',
  'dadra and nagar haveli': 'in-dd',
  'daman and diu': 'in-dd',
  'dadra & nagar haveli': 'in-dd',
  'daman & diu': 'in-dd',
  'delhi': 'in-dl',
  'nct of delhi': 'in-dl',
  'goa': 'in-ga',
  'gujarat': 'in-gj',
  'haryana': 'in-hr',
  'himachal pradesh': 'in-hp',
  'jammu and kashmir': 'in-jk',
  'jammu & kashmir': 'in-jk',
  'ladakh': 'in-la',
  'jharkhand': 'in-jh',
  'karnataka': 'in-ka',
  'kerala': 'in-kl',
  'keralam': 'in-kl',
  'lakshadweep': 'in-ld',
  'madhya pradesh': 'in-mp',
  'maharashtra': 'in-mh',
  'manipur': 'in-mn',
  'meghalaya': 'in-ml',
  'mizoram': 'in-mz',
  'nagaland': 'in-nl',
  'orissa': 'in-od',
  'odisha': 'in-od',
  'puducherry': 'in-py',
  'punjab': 'in-pb',
  'rajasthan': 'in-rj',
  'sikkim': 'in-sk',
  'tamil nadu': 'in-tn',
  'telangana': 'in-tg',
  'tripura': 'in-tr',
  'uttar pradesh': 'in-up',
  'uttaranchal': 'in-uk',
  'uttarakhand': 'in-uk',
  'west bengal': 'in-wb',
};

export function resolveStateId(rawName: string | undefined | null): string {
  if (!rawName) return 'in-up';
  const key = rawName.trim().toLowerCase();
  return STATE_NAME_TO_ID[key] || 'in-up';
}

interface RawGeoFile {
  type: 'FeatureCollection';
  features: Array<{
    type: 'Feature';
    properties: Record<string, unknown>;
    geometry: {
      type: 'Polygon' | 'MultiPolygon';
      coordinates: number[][][] | number[][][][];
    };
  }>;
}

let cachedStatesGeo: RawGeoFile | null = null;
let cachedPcGeo: RawGeoFile | null = null;
let cachedDistrictGeo: RawGeoFile | null = null;
let cachedAssemblyGeo: RawGeoFile | null = null;

function loadGeoJson(fileName: string): RawGeoFile {
  const fullPath = path.resolve(__dirname, 'geo', fileName);
  return JSON.parse(fs.readFileSync(fullPath, 'utf8')) as RawGeoFile;
}

export function getRealStatesGeo(states: StateUnit[]): GeoFeatureCollection {
  if (!cachedStatesGeo) cachedStatesGeo = loadGeoJson('states.json');
  const byId = new Map(states.map((s) => [s.id, s]));

  return {
    type: 'FeatureCollection',
    layer: 'states',
    methodology: 'Official India State & UT boundary geometry simplified for fast Leaflet vector rendering',
    features: cachedStatesGeo.features.map((f, idx) => {
      const rawName = String(f.properties.name || '');
      const stateId = resolveStateId(rawName);
      const st = byId.get(stateId);
      return {
        type: 'Feature',
        id: stateId + '-' + idx,
        properties: {
          id: stateId,
          name: st?.name || rawName,
          code: st?.isoCode || `IN-${idx + 1}`,
          layer: 'states',
          stateId,
          stateName: st?.name || rawName,
          lokSabhaSeats: st?.lokSabhaSeats,
          rajyaSabhaSeats: st?.rajyaSabhaSeats,
          assemblySeats: st?.assemblySeats,
          population2011: st?.population2011,
          literacyRate2011: st?.literacyRate2011,
          category: st?.type || 'STATE',
        },
        geometry: f.geometry,
      };
    }),
  };
}

export function getRealLokSabhaGeo(
  states: StateUnit[],
  sansadMembers: SansadMemberSummary[]
): GeoFeatureCollection {
  if (!cachedPcGeo) cachedPcGeo = loadGeoJson('lok_sabha_pc.json');
  const byStateId = new Map(states.map((s) => [s.id, s]));

  // Index Digital Sansad MPs by normalized pc_name + stateId
  const mpByPc = new Map<string, SansadMemberSummary>();
  for (const m of sansadMembers) {
    const stId = resolveStateId(m.stateName);
    const pcKey = `${stId}:${(m.constName || '').toLowerCase().replace(/[^a-z0-9]/g, '')}`;
    if (!mpByPc.has(pcKey)) mpByPc.set(pcKey, m);
  }

  return {
    type: 'FeatureCollection',
    layer: 'lok_sabha',
    methodology: 'All 543 Parliamentary Constituency polygons (DataMeet/ECI) paired with live Digital Sansad 18th Lok Sabha MP records',
    features: cachedPcGeo.features.map((f) => {
      const pcName = String(f.properties.pc_name || '');
      const stNameRaw = String(f.properties.st_name || '');
      const stateId = resolveStateId(stNameRaw);
      const st = byStateId.get(stateId);
      const pcNo = Number(f.properties.pc_no || 0);
      const pcId = `pc-raw-${f.properties.pc_id || `${stateId}-${pcNo}`}`;
      const lookupKey = `${stateId}:${pcName.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
      const mp = mpByPc.get(lookupKey);

      return {
        type: 'Feature',
        id: pcId,
        properties: {
          id: pcId,
          name: `${pcName} (PC-${pcNo})`,
          code: `${st?.isoCode || 'IN'}-PC-${String(pcNo).padStart(2, '0')}`,
          layer: 'lok_sabha',
          stateId,
          stateName: st?.name || stNameRaw,
          pcNo,
          pcName,
          category: String(f.properties.pc_category || 'GEN'),
          winningParty: mp?.partySname || 'Not Available',
          mpName: mp?.mpFirstLastName || 'Not Available',
          mpsno: mp?.mpsno,
          lokSabhaSeats: st?.lokSabhaSeats,
        },
        geometry: f.geometry,
      };
    }),
  };
}

export function getRealDistrictsGeo(states: StateUnit[]): GeoFeatureCollection {
  if (!cachedDistrictGeo) cachedDistrictGeo = loadGeoJson('districts.json');
  const byStateId = new Map(states.map((s) => [s.id, s]));

  return {
    type: 'FeatureCollection',
    layer: 'districts',
    methodology: 'All 760 Administrative District polygons (Census / LGD) independent of Parliamentary boundaries',
    features: cachedDistrictGeo.features
      .filter((f) => Boolean(f.properties.district))
      .map((f, idx) => {
        const distName = String(f.properties.district || `District ${idx + 1}`);
        const stNameRaw = String(f.properties.st_nm || '');
        const stateId = resolveStateId(stNameRaw);
        const st = byStateId.get(stateId);
        const dtCode = String(f.properties.dt_code || idx + 1);
        const id = `dist-raw-${dtCode}`;
        return {
          type: 'Feature',
          id,
          properties: {
            id,
            name: distName,
            code: `LGD-DT-${dtCode}`,
            layer: 'districts',
            stateId,
            stateName: st?.name || stNameRaw,
            districtName: distName,
            category: 'Administrative District',
          },
          geometry: f.geometry,
        };
      }),
  };
}

export function getRealAssemblyGeo(
  states: StateUnit[],
  assemblies: { id: string; stateId: string; acNo: number; mla: { name: string | null; partyCode: string | null } }[],
  stateFilter?: string
): GeoFeatureCollection {
  if (!cachedAssemblyGeo) cachedAssemblyGeo = loadGeoJson('assembly_ac.json');
  const byStateId = new Map(states.map((s) => [s.id, s]));
  const acByKey = new Map(assemblies.map((a) => [`${a.stateId}:${a.acNo}`, a]));

  // Scope assembly polygons to selected state (defaults to Jharkhand in-jh when ALL to keep payload responsive & fast)
  const effectiveState = stateFilter && stateFilter !== 'ALL' ? stateFilter : 'in-jh';
  const seen = new Set<string>();

  const filtered = cachedAssemblyGeo.features
    .map((f, idx) => {
      const p = f.properties;
      const rawSt = String(p.ST_NAME || '');
      const stateId = resolveStateId(rawSt);
      if (stateId !== effectiveState) return null;
      const acNo = Number(p.AC_NO || 0);
      if (!acNo) return null;
      let id = `ac-${stateId}-${String(acNo).padStart(3, '0')}`;
      if (seen.has(id)) id = `${id}-${idx}`;
      seen.add(id);

      const st = byStateId.get(stateId);
      const acMeta = acByKey.get(`${stateId}:${acNo}`);
      const acName = String(p.AC_NAME || `AC ${acNo}`);
      const distName = String(p.DIST_NAME || '');
      const pcName = String(p.PC_NAME || '');
      const pcNo = typeof p.PC_NO === 'number' ? p.PC_NO : undefined;

      return {
        type: 'Feature' as const,
        id,
        properties: {
          id,
          name: `${acName} (AC-${String(acNo).padStart(2, '0')})`,
          code: `${st?.isoCode || 'IN'}-AC-${String(acNo).padStart(3, '0')}`,
          layer: 'assembly' as const,
          stateId,
          stateName: st?.name || rawSt,
          districtName: distName,
          acNo,
          pcNo,
          pcName,
          category: /\(ST\)/i.test(acName) ? 'ST' : /\(SC\)/i.test(acName) ? 'SC' : 'GEN',
          winningParty: acMeta?.mla.partyCode || 'Verification Pending',
          mlaName: acMeta?.mla.name || 'Verification Pending',
        },
        geometry: f.geometry,
      };
    })
    .filter((f): f is NonNullable<typeof f> => f !== null);

  const stName = byStateId.get(effectiveState)?.name || effectiveState;
  return {
    type: 'FeatureCollection',
    layer: 'assembly',
    methodology: `Assembly Constituency polygons for ${stName} (DataMeet ECI Delimitation 2008 · Scoped per State from 4,182 all-India ACs)`,
    features: filtered,
  };
}

export function buildGeoCollection(
  layer: GeoLayerType,
  states: StateUnit[],
  sansadMembers: SansadMemberSummary[],
  assemblies: { id: string; stateId: string; acNo: number; mla: { name: string | null; partyCode: string | null } }[] = [],
  stateFilter?: string
): GeoFeatureCollection {
  if (layer === 'lok_sabha') return getRealLokSabhaGeo(states, sansadMembers);
  if (layer === 'districts') return getRealDistrictsGeo(states);
  if (layer === 'assembly') return getRealAssemblyGeo(states, assemblies, stateFilter);
  return getRealStatesGeo(states);
}
