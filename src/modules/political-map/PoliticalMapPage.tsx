import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { AskAIButton } from '../../components/common/AskAIButton';
import { OfficialPhoto } from '../../components/common/OfficialPhoto';
import { api } from '../../services/api';
import { useAppStore } from '../../store/useAppStore';
import type {
  AssemblyConstituencyRecord,
  Constituency,
  ConstituencyElectionResult,
  DelimitationStateRow,
  DistrictUnit,
  GeoFeatureCollection,
  GeoLayerType,
  LocalBodyRecord,
  RajyaSabhaMemberSummary,
  RepresentativeProfile,
  SansadMemberSummary,
  StateElectoralStatistics,
  StateUnit,
} from '../../types/domain';

type ChoroplethMetric = 'lokSabhaSeats' | 'literacyRate2011' | 'population2011' | 'none';

const OSM_TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTRIBUTION = '&copy; OpenStreetMap contributors';

function normalizeBoundaryName(name: string): string {
  return name
    .replace(/\s*\((?:PC|AC)-\d+\)\s*$/i, '')
    .replace(/\s*\((?:SC|ST)\)\s*$/i, '')
    .trim()
    .toLowerCase();
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function PoliticalMapPage() {
  const {
    theme,
    mode,
    activeGeoLayer,
    setActiveGeoLayer,
    selectedStateId,
    setSelectedStateId,
    selectedConstituencyId,
    setSelectedConstituencyId,
    selectedConstituencyName,
    setSelectedConstituencyName,
    setSelectedSansadMpsno,
    setSelectedRajyaSabhaMpsno,
    navigateToAssembly,
    setActiveModule,
    aiMapFilter,
    setAIMapFilter,
  } = useAppStore();

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const geoLayerRef = useRef<L.GeoJSON | null>(null);

  const [geoData, setGeoData] = useState<GeoFeatureCollection | null>(null);
  const [states, setStates] = useState<StateUnit[]>([]);
  const [loadingGeo, setLoadingGeo] = useState(true);
  const [tileFallbackActive, setTileFallbackActive] = useState(false);
  const [choropleth, setChoropleth] = useState<ChoroplethMetric>('lokSabhaSeats');
  const [regionFilter, setRegionFilter] = useState<string>('ALL');
  const [stateFilter, setStateFilter] = useState<string>(selectedStateId || 'ALL');
  const [selectedFeatureId, setSelectedFeatureId] = useState<string | null>(
    selectedConstituencyId || selectedStateId || 'in-jh'
  );
  const [selectedDistrictFeature, setSelectedDistrictFeature] = useState<{
    name: string;
    code: string;
    stateId: string;
    stateName: string;
  } | null>(null);

  const [stateDetail, setStateDetail] = useState<{
    state: StateUnit;
    districts: DistrictUnit[];
    constituencies: Constituency[];
    assembliesCount: number;
    representatives: RepresentativeProfile[];
    localBodies: LocalBodyRecord[];
    sansadMps: SansadMemberSummary[];
    rajyaSabhaMps: RajyaSabhaMemberSummary[];
    delimitation: DelimitationStateRow | null;
    electoralStats: StateElectoralStatistics | null;
  } | null>(null);

  const [pcLookup, setPcLookup] = useState<{
    name: string;
    state: StateUnit | null;
    curated: Constituency | null;
    sansadMp: SansadMemberSummary | null;
    electionResult: ConstituencyElectionResult | null;
    delimitation: DelimitationStateRow | null;
  } | null>(null);

  const [acLookup, setAcLookup] = useState<{
    assembly: AssemblyConstituencyRecord;
    state: StateUnit | null;
    delimitation: DelimitationStateRow | null;
  } | null>(null);

  const [loadingInspector, setLoadingInspector] = useState(false);
  const [compareStateId, setCompareStateId] = useState<string>('in-mh');
  const [stateInspectorTab, setStateInspectorTab] = useState<
    'summary' | 'lok-sabha' | 'rajya-sabha' | 'districts'
  >('summary');
  const [pcInspectorTab, setPcInspectorTab] = useState<'overview' | 'segments'>('overview');
  const [inspectorSearch, setInspectorSearch] = useState('');
  const [inspectorPage, setInspectorPage] = useState(0);

  useEffect(() => {
    setStateInspectorTab('summary');
    setPcInspectorTab('overview');
    setInspectorSearch('');
    setInspectorPage(0);
  }, [selectedFeatureId, activeGeoLayer]);

  useEffect(() => {
    api
      .getStates()
      .then((res) => setStates(res.data))
      .catch(() => setStates([]));
  }, []);

  // Effective state when viewing the 4,182 Assembly layer
  const assemblyScopeStateId = useMemo(() => {
    if (stateFilter !== 'ALL') return stateFilter;
    if (selectedStateId) return selectedStateId;
    return 'in-jh';
  }, [stateFilter, selectedStateId]);

  // Sync stateFilter when switching to Assembly layer
  useEffect(() => {
    if (activeGeoLayer === 'assembly' && stateFilter === 'ALL') {
      setStateFilter(selectedStateId || 'in-jh');
    }
  }, [activeGeoLayer, stateFilter, selectedStateId]);

  // Load GeoJSON for active layer
  useEffect(() => {
    setLoadingGeo(true);
    const reqState = activeGeoLayer === 'assembly' ? assemblyScopeStateId : undefined;
    api
      .getGeoBoundaries(activeGeoLayer, reqState)
      .then((data) => setGeoData(data))
      .catch(() => setGeoData(null))
      .finally(() => setLoadingGeo(false));
  }, [activeGeoLayer, assemblyScopeStateId]);

  // Resolve incoming navigation from Search / Overview / Assembly Detail
  useEffect(() => {
    if (!geoData) return;

    if (activeGeoLayer === 'assembly' && (selectedConstituencyId || selectedConstituencyName)) {
      const targetName = normalizeBoundaryName(selectedConstituencyName || '');
      const match =
        geoData.features.find((f) => f.properties.id === selectedConstituencyId) ??
        geoData.features.find(
          (f) =>
            normalizeBoundaryName(f.properties.name) === targetName &&
            (!selectedStateId || f.properties.stateId === selectedStateId)
        ) ??
        geoData.features.find((f) => targetName && normalizeBoundaryName(f.properties.name).includes(targetName));

      if (match) {
        setSelectedFeatureId(match.properties.id);
        setSelectedDistrictFeature(null);
        setPcLookup(null);
        setStateDetail(null);
        setLoadingInspector(true);
        api
          .getAssemblyDetail(match.properties.id)
          .then((res) =>
            setAcLookup({
              assembly: res.data.assembly,
              state: res.data.state,
              delimitation: res.data.delimitation,
            })
          )
          .catch(() => setAcLookup(null))
          .finally(() => setLoadingInspector(false));
        return;
      }
    }

    if (activeGeoLayer === 'lok_sabha' && (selectedConstituencyName || selectedConstituencyId)) {
      const targetName = normalizeBoundaryName(
        selectedConstituencyName ||
          selectedConstituencyId?.replace(/^pc-/, '').replace(/-/g, ' ') ||
          ''
      );
      const match =
        geoData.features.find((f) => f.properties.id === selectedConstituencyId) ??
        geoData.features.find(
          (f) =>
            normalizeBoundaryName(f.properties.pcName || f.properties.name) === targetName &&
            (!selectedStateId || f.properties.stateId === selectedStateId)
        ) ??
        geoData.features.find((f) => targetName && normalizeBoundaryName(f.properties.name).includes(targetName));

      if (match) {
        setSelectedFeatureId(match.properties.id);
        setSelectedDistrictFeature(null);
        setAcLookup(null);
        setStateDetail(null);
        setLoadingInspector(true);
        api
          .lookupConstituency({
            name: match.properties.pcName || match.properties.name,
            stateId: match.properties.stateId,
            mpsno: match.properties.mpsno,
          })
          .then((res) => setPcLookup(res.data))
          .catch(() => setPcLookup(null))
          .finally(() => setLoadingInspector(false));
        return;
      }
    }

    if (activeGeoLayer === 'districts' && (selectedConstituencyId || selectedConstituencyName)) {
      const targetName = normalizeBoundaryName(selectedConstituencyName || '');
      const match =
        geoData.features.find((f) => f.properties.id === selectedConstituencyId) ??
        geoData.features.find(
          (f) =>
            normalizeBoundaryName(f.properties.districtName || f.properties.name) === targetName &&
            (!selectedStateId || f.properties.stateId === selectedStateId)
        );
      if (match) {
        setSelectedFeatureId(match.properties.id);
        setPcLookup(null);
        setAcLookup(null);
        setSelectedDistrictFeature({
          name: match.properties.districtName || match.properties.name,
          code: match.properties.code,
          stateId: match.properties.stateId,
          stateName: match.properties.stateName,
        });
        setLoadingInspector(true);
        api
          .getStateDetail(match.properties.stateId)
          .then((res) => setStateDetail(res.data))
          .catch(() => setStateDetail(null))
          .finally(() => setLoadingInspector(false));
        return;
      }
    }

    if (activeGeoLayer === 'states' && selectedStateId) {
      setSelectedFeatureId(selectedStateId);
      setPcLookup(null);
      setAcLookup(null);
      setSelectedDistrictFeature(null);
      setLoadingInspector(true);
      api
        .getStateDetail(selectedStateId)
        .then((res) => setStateDetail(res.data))
        .catch(() => setStateDetail(null))
        .finally(() => setLoadingInspector(false));
    }
  }, [geoData, activeGeoLayer, selectedConstituencyId, selectedConstituencyName, selectedStateId]);

  // Default load Jharkhand if nothing selected yet
  useEffect(() => {
    if (!stateDetail && !pcLookup && !acLookup && !loadingInspector) {
      const initState = selectedStateId || 'in-jh';
      api
        .getStateDetail(initState)
        .then((res) => setStateDetail(res.data))
        .catch(() => {});
    }
  }, [stateDetail, pcLookup, acLookup, loadingInspector, selectedStateId]);

  // Initialize Leaflet Map once
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [22.8, 79.2],
      zoom: 5,
      minZoom: 4,
      maxZoom: 15,
      zoomControl: true,
    });
    mapInstanceRef.current = map;

    const tl = L.tileLayer(OSM_TILE_URL, {
      attribution: OSM_ATTRIBUTION,
      maxZoom: 19,
    });
    tl.on('tileerror', () => {
      setTileFallbackActive(true);
    });
    tl.addTo(map);
    tileLayerRef.current = tl;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      tileLayerRef.current = null;
      geoLayerRef.current = null;
    };
  }, []);

  const aiMatchedIdSet = useMemo(
    () => new Set(aiMapFilter?.filters.matchedIds ?? []),
    [aiMapFilter]
  );
  const aiStateIdSet = useMemo(
    () => new Set(aiMapFilter?.filters.stateIds ?? (aiMapFilter?.filters.stateId ? [aiMapFilter.filters.stateId] : [])),
    [aiMapFilter]
  );

  const getFeatureFillColor = useMemo(() => {
    return (props: GeoFeatureCollection['features'][number]['properties']) => {
      const isSelected = props.id === selectedFeatureId;
      if (isSelected) {
        return theme === 'dark' ? '#FB923C' : '#EA580C';
      }
      const isAiMatched =
        (aiMatchedIdSet.size > 0 && aiMatchedIdSet.has(props.id)) ||
        (aiStateIdSet.size > 0 && aiStateIdSet.has(props.stateId));
      if (isAiMatched) {
        return theme === 'dark' ? '#FBBF24' : '#D9531E';
      }
      if (activeGeoLayer === 'assembly') {
        if (props.category === 'SC') return theme === 'dark' ? '#2DD4BF' : '#0D9488';
        if (props.category === 'ST') return theme === 'dark' ? '#FBBF24' : '#D97706';
        return theme === 'dark' ? '#38BDF8' : '#0284C7';
      }
      if (activeGeoLayer === 'lok_sabha') {
        const party = (props.winningParty || '').toUpperCase();
        if (party.includes('BJP')) return theme === 'dark' ? '#F59E0B' : '#EA580C';
        if (party.includes('INC')) return theme === 'dark' ? '#38BDF8' : '#0284C7';
        if (party.includes('AITC') || party.includes('TMC')) return theme === 'dark' ? '#34D399' : '#059669';
        if (party.includes('SP') || party.includes('DMK')) return theme === 'dark' ? '#F87171' : '#DC2626';
        return theme === 'dark' ? '#60A5FA' : '#0F4C5C';
      }
      if (activeGeoLayer === 'districts') {
        return theme === 'dark' ? '#A78BFA' : '#4F46E5';
      }
      if (choropleth === 'lokSabhaSeats') {
        const seats = props.lokSabhaSeats ?? 0;
        if (seats >= 40) return theme === 'dark' ? '#0284C7' : '#0F4C5C';
        if (seats >= 20) return theme === 'dark' ? '#0EA5E9' : '#0E7490';
        if (seats >= 10) return theme === 'dark' ? '#38BDF8' : '#0284C7';
        return theme === 'dark' ? '#7DD3FC' : '#38BDF8';
      }
      if (choropleth === 'literacyRate2011') {
        const lit = props.literacyRate2011 ?? 0;
        if (lit >= 85) return '#059669';
        if (lit >= 75) return '#10B981';
        if (lit >= 68) return '#34D399';
        return '#A7F3D0';
      }
      if (choropleth === 'population2011') {
        const pop = props.population2011 ?? 0;
        if (pop >= 80000000) return '#EA580C';
        if (pop >= 40000000) return '#F97316';
        if (pop >= 15000000) return '#FB923C';
        return '#FED7AA';
      }
      return theme === 'dark' ? '#38BDF8' : '#0F4C5C';
    };
  }, [theme, activeGeoLayer, choropleth, selectedFeatureId, aiMatchedIdSet, aiStateIdSet]);

  // Render GeoJSON layer on Leaflet with distinct Default / Hovered / Selected styling
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !geoData) return;

    if (geoLayerRef.current) {
      map.removeLayer(geoLayerRef.current);
      geoLayerRef.current = null;
    }

    const stateRegionMap = new Map(states.map((s) => [s.id, s.region]));

    const filteredFeatures = geoData.features.filter((f) => {
      if (activeGeoLayer !== 'assembly' && stateFilter !== 'ALL' && f.properties.stateId !== stateFilter) {
        return false;
      }
      if (regionFilter !== 'ALL' && stateRegionMap.get(f.properties.stateId) !== regionFilter) {
        return false;
      }
      return true;
    });

    const filteredCollection = {
      ...geoData,
      features: filteredFeatures,
    };

    const layer = L.geoJSON(filteredCollection as unknown as GeoJSON.GeoJsonObject, {
      style: (feature) => {
        const props = feature?.properties as GeoFeatureCollection['features'][number]['properties'];
        const isSelected = props?.id === selectedFeatureId;
        const isAiMatched =
          (aiMatchedIdSet.size > 0 && props?.id && aiMatchedIdSet.has(props.id)) ||
          (aiStateIdSet.size > 0 && props?.stateId && aiStateIdSet.has(props.stateId));
        return {
          color: isSelected
            ? theme === 'dark'
              ? '#FFEDD5'
              : '#7C2D12'
            : isAiMatched
            ? theme === 'dark'
              ? '#FDE68A'
              : '#9A3412'
            : theme === 'dark'
            ? '#1E293B'
            : '#FFFFFF',
          weight: isSelected ? 3 : isAiMatched ? 2.4 : activeGeoLayer === 'states' ? 1.4 : 0.9,
          fillColor: getFeatureFillColor(props),
          fillOpacity: isSelected ? 0.72 : isAiMatched ? 0.65 : 0.42,
        };
      },
      onEachFeature: (feature, leafletLayer) => {
        const props = feature.properties as GeoFeatureCollection['features'][number]['properties'];
        const subText =
          activeGeoLayer === 'assembly'
            ? `AC-${props.acNo ?? '?'} · ${props.category ?? 'GEN'} · ${props.mlaName ?? 'MLA Roster'} · ${props.districtName ?? props.stateName}`
            : activeGeoLayer === 'lok_sabha'
            ? `${props.mpName ?? 'MP'} (${props.winningParty ?? 'N/A'}) · ${props.stateName}`
            : activeGeoLayer === 'districts'
            ? `${props.stateName} · ${props.code}`
            : `${props.lokSabhaSeats ?? 0} LS Seats · ${props.code}`;

        leafletLayer.bindTooltip(
          `<div style="font-family: Instrument Sans, sans-serif; font-size: 12px;">
            <strong>${escapeHtml(props.name)}</strong><br/>
            <span style="font-family: Space Mono, monospace; font-size: 11px;">${escapeHtml(subText)}</span>
          </div>`,
          { sticky: true }
        );

        leafletLayer.on('mouseover', () => {
          if (leafletLayer instanceof L.Path) {
            leafletLayer.setStyle({ weight: 2.6, fillOpacity: 0.68 });
            leafletLayer.bringToFront();
          }
        });

        leafletLayer.on('mouseout', () => {
          layer.resetStyle(leafletLayer);
          if (props.id === selectedFeatureId && leafletLayer instanceof L.Path) {
            leafletLayer.bringToFront();
          }
        });

        leafletLayer.on('click', () => {
          setSelectedFeatureId(props.id);

          if (props.layer === 'assembly') {
            setSelectedStateId(props.stateId);
            setSelectedConstituencyId(props.id);
            setSelectedConstituencyName(props.name);
            setSelectedDistrictFeature(null);
            setPcLookup(null);
            setStateDetail(null);
            setLoadingInspector(true);
            api
              .getAssemblyDetail(props.id)
              .then((res) =>
                setAcLookup({
                  assembly: res.data.assembly,
                  state: res.data.state,
                  delimitation: res.data.delimitation,
                })
              )
              .catch(() => setAcLookup(null))
              .finally(() => setLoadingInspector(false));
          } else if (props.layer === 'lok_sabha') {
            setSelectedStateId(props.stateId);
            setSelectedConstituencyId(props.id);
            setSelectedConstituencyName(normalizeBoundaryName(props.pcName || props.name));
            setSelectedDistrictFeature(null);
            setAcLookup(null);
            setStateDetail(null);
            setLoadingInspector(true);
            api
              .lookupConstituency({
                name: props.pcName || props.name,
                stateId: props.stateId,
                mpsno: props.mpsno,
              })
              .then((res) => setPcLookup(res.data))
              .catch(() => setPcLookup(null))
              .finally(() => setLoadingInspector(false));
          } else if (props.layer === 'districts') {
            setSelectedStateId(props.stateId);
            setSelectedConstituencyId(props.id);
            setSelectedConstituencyName(props.districtName || props.name);
            setPcLookup(null);
            setAcLookup(null);
            setSelectedDistrictFeature({
              name: props.districtName || props.name,
              code: props.code,
              stateId: props.stateId,
              stateName: props.stateName,
            });
            setLoadingInspector(true);
            api
              .getStateDetail(props.stateId)
              .then((res) => setStateDetail(res.data))
              .catch(() => setStateDetail(null))
              .finally(() => setLoadingInspector(false));
          } else {
            setSelectedStateId(props.stateId);
            setSelectedConstituencyId(null);
            setSelectedConstituencyName(null);
            setSelectedDistrictFeature(null);
            setPcLookup(null);
            setAcLookup(null);
            setLoadingInspector(true);
            api
              .getStateDetail(props.stateId)
              .then((res) => setStateDetail(res.data))
              .catch(() => setStateDetail(null))
              .finally(() => setLoadingInspector(false));
          }
        });
      },
    });

    layer.addTo(map);
    geoLayerRef.current = layer;

    if (selectedFeatureId) {
      const targetFeature = filteredFeatures.find((f) => f.properties.id === selectedFeatureId);
      if (targetFeature) {
        const bounds = L.geoJSON(targetFeature as unknown as GeoJSON.GeoJsonObject).getBounds();
        if (bounds.isValid()) {
          map.fitBounds(bounds, {
            maxZoom: activeGeoLayer === 'states' ? 7 : activeGeoLayer === 'assembly' ? 11 : 9,
            padding: [40, 40],
          });
        }
      }
    } else if ((stateFilter !== 'ALL' || activeGeoLayer === 'assembly') && filteredFeatures.length > 0) {
      const bounds = layer.getBounds();
      if (bounds.isValid()) {
        map.fitBounds(bounds, { maxZoom: 8, padding: [32, 32] });
      }
    }
  }, [
    geoData,
    states,
    regionFilter,
    stateFilter,
    theme,
    getFeatureFillColor,
    selectedFeatureId,
    activeGeoLayer,
    setSelectedConstituencyId,
    setSelectedConstituencyName,
    setSelectedStateId,
  ]);

  const handleClearSelection = () => {
    setSelectedFeatureId(null);
    setSelectedConstituencyId(null);
    setSelectedConstituencyName(null);
    setSelectedDistrictFeature(null);
    setPcLookup(null);
    setAcLookup(null);
  };

  const handleResetMap = () => {
    setAIMapFilter(null);
    setRegionFilter('ALL');
    setStateFilter(activeGeoLayer === 'assembly' ? 'in-jh' : 'ALL');
    setSelectedFeatureId(null);
    setSelectedStateId(null);
    setSelectedConstituencyId(null);
    setSelectedConstituencyName(null);
    setSelectedDistrictFeature(null);
    setPcLookup(null);
    setAcLookup(null);
    mapInstanceRef.current?.setView([22.8, 79.2], 5);
  };

  const compareState = states.find((s) => s.id === compareStateId) ?? null;

  const matchedCuratedDistrict = useMemo(() => {
    if (!selectedDistrictFeature || !stateDetail) return null;
    const target = selectedDistrictFeature.name.toLowerCase();
    return (
      stateDetail.districts.find(
        (d) => d.name.toLowerCase() === target || target.includes(d.name.toLowerCase())
      ) ?? null
    );
  }, [selectedDistrictFeature, stateDetail]);

  const legislatureStates = useMemo(
    () => states.filter((s) => s.assemblySeats !== null && s.assemblySeats > 0),
    [states]
  );

  return (
    <div className="flex flex-col gap-5">
      {/* Module Header & Controls */}
      <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="font-mono text-mono-sm text-light-secondary dark:text-dark-secondary font-semibold">
              OPENSTREETMAP LEAFLET GIS · 36 STATES · 543 PCs · 4,182 ACs · 760 DISTRICTS
            </div>
            <h1 className="font-display font-bold text-headline-lg text-light-on-surface dark:text-dark-on-surface mt-0.5">
              Political &amp; Administrative GIS Explorer
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Switch between States, Lok Sabha Constituencies, Assembly Constituencies (MLAs), and Districts over OpenStreetMap with persistent boundary highlighting.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <AskAIButton
              label="Ask AI about Map"
              prompt={`Analyse the current ${activeGeoLayer} map view${stateFilter !== 'ALL' ? ` for state ${stateFilter}` : ''} and suggest notable boundaries or electoral patterns.`}
              context={{
                activeModule: 'political-map',
                activeGeoLayer,
                stateId: stateFilter !== 'ALL' ? stateFilter : selectedStateId,
              }}
            />
            {(activeGeoLayer !== 'states' || stateFilter !== 'ALL') && (
              <button
                type="button"
                onClick={handleResetMap}
                className="neu-btn inline-flex items-center gap-1.5 px-3 py-2 text-light-primary dark:text-dark-primary font-label text-label-sm whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  arrow_back
                </span>
                <span>All States Layer</span>
              </button>
            )}
            {selectedFeatureId && (
              <button
                type="button"
                onClick={handleClearSelection}
                className="neu-btn inline-flex items-center gap-1.5 px-3 py-2 text-light-on-surface dark:text-dark-on-surface font-label text-label-sm whitespace-nowrap"
              >
                Clear Selection
              </button>
            )}
            <button
              type="button"
              onClick={handleResetMap}
              className="neu-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-light-on-surface dark:text-dark-on-surface font-label text-label-md whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                restart_alt
              </span>
              <span>Reset India View</span>
            </button>
          </div>
        </div>

        {aiMapFilter && (
          <div className="neu-inset px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="font-mono text-mono-sm text-light-primary dark:text-dark-primary">
              AI Map Filter Active: {aiMapFilter.title}
              {typeof aiMapFilter.filters.matchedCount === 'number'
                ? ` · ${aiMapFilter.filters.matchedCount} matched`
                : ''}
            </div>
            <button
              type="button"
              onClick={() => setAIMapFilter(null)}
              className="neu-btn px-2.5 py-1 font-label text-label-sm text-light-on-surface dark:text-dark-on-surface whitespace-nowrap shrink-0"
            >
              Clear AI Filter
            </button>
          </div>
        )}

        {/* Layer Switcher + Filters + OSM Badge */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Layer:
            </span>
            <div className="inline-flex flex-wrap items-center bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-0.5 gap-0.5">
              {(
                [
                  { id: 'states', label: 'States (36)' },
                  { id: 'lok_sabha', label: 'Lok Sabha (543)' },
                  { id: 'assembly', label: 'Assembly ACs (4,182)' },
                  { id: 'districts', label: 'Districts (760)' },
                ] as { id: GeoLayerType; label: string }[]
              ).map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => {
                    setActiveGeoLayer(l.id);
                    setSelectedFeatureId(null);
                    setSelectedConstituencyId(null);
                    setSelectedConstituencyName(null);
                    if (l.id === 'assembly' && stateFilter === 'ALL') {
                      setStateFilter(selectedStateId || 'in-jh');
                    }
                  }}
                  className={`px-3 py-1.5 rounded-md font-label text-label-sm transition-colors whitespace-nowrap ${
                    activeGeoLayer === l.id
                      ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeGeoLayer === 'states' && (
              <label className="inline-flex items-center gap-1.5 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <span>Choropleth:</span>
                <select
                  value={choropleth}
                  onChange={(e) => setChoropleth(e.target.value as ChoroplethMetric)}
                  className="bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg px-2.5 py-1.5 font-body text-body-sm"
                >
                  <option value="lokSabhaSeats">Lok Sabha Seats</option>
                  <option value="literacyRate2011">Literacy Rate (2011)</option>
                  <option value="population2011">Population (2011)</option>
                  <option value="none">Uniform Layer</option>
                </select>
              </label>
            )}

            <label className="inline-flex items-center gap-1.5 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <span>State:</span>
              <select
                value={activeGeoLayer === 'assembly' ? assemblyScopeStateId : stateFilter}
                onChange={(e) => {
                  const val = e.target.value;
                  setStateFilter(val);
                  setSelectedFeatureId(null);
                  if (val !== 'ALL') {
                    setSelectedStateId(val);
                    api.getStateDetail(val).then((r) => {
                      setPcLookup(null);
                      setAcLookup(null);
                      setSelectedDistrictFeature(null);
                      setStateDetail(r.data);
                    });
                  }
                }}
                className="bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg px-2.5 py-1.5 font-body text-body-sm max-w-[180px]"
              >
                {activeGeoLayer !== 'assembly' && <option value="ALL">All 36 States &amp; UTs</option>}
                {(activeGeoLayer === 'assembly' ? legislatureStates : states).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>

            {activeGeoLayer !== 'assembly' && (
              <label className="inline-flex items-center gap-1.5 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <span>Region:</span>
                <select
                  value={regionFilter}
                  onChange={(e) => setRegionFilter(e.target.value)}
                  className="bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg px-2.5 py-1.5 font-body text-body-sm"
                >
                  <option value="ALL">All India</option>
                  <option value="North">North</option>
                  <option value="South">South</option>
                  <option value="East">East</option>
                  <option value="West">West</option>
                  <option value="Central">Central</option>
                  <option value="Northeast">Northeast</option>
                  <option value="Islands">Islands</option>
                </select>
              </label>
            )}

            <span className="px-2.5 py-1.5 rounded-lg bg-light-primary/10 dark:bg-dark-primary/15 text-light-primary dark:text-dark-primary font-mono text-mono-sm border border-light-primary/25 dark:border-dark-primary/25 whitespace-nowrap">
              OSM Tiles Only
            </span>
          </div>
        </div>
      </section>

      {/* Main Map + Inspector Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Interactive Leaflet Map Canvas (7 cols) */}
        <div className="lg:col-span-7 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-2.5 border-b border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-2 bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container">
            <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {loadingGeo
                ? 'LOADING GEOJSON POLYGONS...'
                : `${geoData?.features.length ?? 0} POLYGONS LOADED · ${activeGeoLayer.toUpperCase()} · OPENSTREETMAP`}
            </span>
            {tileFallbackActive && (
              <span className="font-mono text-mono-sm text-warning dark:text-dark-secondary">
                OSM tiles restricted — GeoJSON polygons active
              </span>
            )}
          </div>

          <div className="relative w-full h-[480px] lg:h-[600px]">
            <div ref={mapContainerRef} className="w-full h-full z-0" />
          </div>

          {/* Layer Legend */}
          <div className="px-4 py-2.5 border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-3 bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container">
            <div className="flex flex-wrap items-center gap-3 font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-[#EA580C] inline-block" />
                Selected Polygon
              </span>
              {activeGeoLayer === 'assembly' && (
                <>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-sm bg-[#0284C7] inline-block" />
                    GEN AC
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-sm bg-[#0D9488] inline-block" />
                    SC AC
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-sm bg-[#D97706] inline-block" />
                    ST AC
                  </span>
                </>
              )}
              {activeGeoLayer === 'lok_sabha' && (
                <>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-sm bg-[#EA580C] inline-block" />
                    BJP
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-sm bg-[#0284C7] inline-block" />
                    INC
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-sm bg-[#059669] inline-block" />
                    AITC
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-sm bg-[#DC2626] inline-block" />
                    SP / DMK
                  </span>
                </>
              )}
              {activeGeoLayer === 'states' && choropleth === 'lokSabhaSeats' && (
                <>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-sm bg-[#0F4C5C] inline-block" />
                    40+ Seats
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-sm bg-[#0284C7] inline-block" />
                    10–39 Seats
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-sm bg-[#38BDF8] inline-block" />
                    1–9 Seats
                  </span>
                </>
              )}
            </div>
            <span className="font-mono text-mono-sm text-light-outline dark:text-dark-outline">
              EPSG:4326 · © OpenStreetMap
            </span>
          </div>
        </div>

        {/* Context Inspector Panel (5 cols — clean tabbed layout, zero nested scrollbars) */}
        <aside className="lg:col-span-5 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-5 flex flex-col gap-4">
          {loadingInspector ? (
            <div className="flex-1 flex items-center justify-center py-12 font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Resolving boundary &amp; official records...
            </div>
          ) : acLookup ? (
            <>
              <header className="flex items-start justify-between gap-3 pb-3 border-b border-light-outline-variant dark:border-dark-outline-variant">
                <div>
                  <span className="font-mono text-mono-sm text-light-secondary dark:text-dark-secondary font-semibold">
                    ASSEMBLY CONSTITUENCY AC-{acLookup.assembly.acNo} · {acLookup.assembly.category}
                  </span>
                  <h2 className="font-headline text-headline-md mt-0.5">
                    {acLookup.assembly.name}
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {acLookup.assembly.districtName} District · {acLookup.assembly.stateName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigateToAssembly(acLookup.assembly.id, acLookup.assembly.stateId)}
                  className="px-3 py-1.5 rounded-lg bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm whitespace-nowrap shrink-0"
                >
                  Full AC Page →
                </button>
              </header>

              {/* Current MLA Card */}
              <div className="p-4 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-primary/30 dark:border-dark-primary/30 flex items-start gap-3.5">
                <OfficialPhoto
                  src={acLookup.assembly.mla.photoUrl}
                  alt={acLookup.assembly.mla.name ?? acLookup.assembly.name}
                  name={acLookup.assembly.mla.name ?? acLookup.assembly.name}
                  attribution={acLookup.assembly.mla.sourceName}
                  sizeClass="w-14 h-16"
                  roundedClass="rounded-lg"
                />
                <div className="min-w-0 flex-1">
                  <div className="font-mono text-[11px] text-light-primary dark:text-dark-primary font-semibold">
                    CURRENT MLA · {acLookup.assembly.mla.status.toUpperCase()}
                  </div>
                  <div className="font-headline text-title-md mt-0.5">
                    {acLookup.assembly.mla.name ?? 'Roster Verification Pending'}
                  </div>
                  <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {acLookup.assembly.mla.partyName
                      ? `${acLookup.assembly.mla.partyName} (${acLookup.assembly.mla.partyCode})`
                      : 'Official State Portal Linked'}
                  </div>
                  {acLookup.assembly.mla.winningMargin && (
                    <div className="font-mono text-[11px] text-light-secondary dark:text-dark-secondary mt-1 tabular-nums">
                      Election {acLookup.assembly.mla.electionYear} · Margin: {acLookup.assembly.mla.winningMargin.toLocaleString('en-IN')}
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-body-sm">
                <div className="p-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                  <div className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Lok Sabha Segment</div>
                  <div className="font-semibold mt-0.5">{acLookup.assembly.lokSabhaPcName || 'Not Mapped'}</div>
                </div>
                <div className="p-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                  <div className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Polygon Area</div>
                  <div className="font-mono tabular-nums mt-0.5">
                    {acLookup.assembly.areaSqKm ? `${acLookup.assembly.areaSqKm.toLocaleString('en-IN')} km²` : 'N/A'}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                  <div className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Census Est. Pop</div>
                  <div className="font-mono tabular-nums mt-0.5">
                    {acLookup.assembly.demographics.populationTotal?.toLocaleString('en-IN') ?? 'Not Available'}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                  <div className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Registered Electors</div>
                  <div className="font-mono tabular-nums mt-0.5">
                    {acLookup.assembly.electoralRoll.totalElectors?.toLocaleString('en-IN') ?? 'Not Available'}
                  </div>
                </div>
              </div>

              {acLookup.delimitation && (
                <div className="p-3.5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-2 text-body-sm">
                  <span>
                    <strong>2026 Bill (+50%):</strong> {acLookup.delimitation.currentAssemblySeats} →{' '}
                    <strong className="text-light-secondary dark:text-dark-secondary">
                      {acLookup.delimitation.proposedAssemblySeats} Assembly seats
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveModule('delimitation')}
                    className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline whitespace-nowrap"
                  >
                    Bill 2026 →
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => navigateToAssembly(acLookup.assembly.id, acLookup.assembly.stateId)}
                className="w-full py-2.5 rounded-lg bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md hover:opacity-90"
              >
                Open {acLookup.assembly.name} AC Page (Demographics, Election &amp; LGD) →
              </button>
            </>
          ) : pcLookup ? (
            <>
              <header className="flex items-start justify-between gap-3 pb-3 border-b border-light-outline-variant dark:border-dark-outline-variant">
                <div>
                  <span className="font-mono text-mono-sm text-light-secondary dark:text-dark-secondary font-semibold">
                    {pcLookup.curated?.eciCode ?? 'PARLIAMENTARY CONSTITUENCY'} · {pcLookup.curated?.category ?? 'LOK SABHA'}
                  </span>
                  <h2 className="font-headline text-headline-md mt-0.5">{pcLookup.name}</h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {pcLookup.state?.name ?? 'India'} · 18th Lok Sabha Constituency
                  </p>
                </div>
                {pcLookup.state && (
                  <button
                    type="button"
                    onClick={() => {
                      const stId = pcLookup.state!.id;
                      setActiveGeoLayer('assembly');
                      setStateFilter(stId);
                      setSelectedFeatureId(null);
                      setPcLookup(null);
                      api.getStateDetail(stId).then((r) => setStateDetail(r.data));
                    }}
                    className="px-2.5 py-1 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-primary dark:text-dark-primary whitespace-nowrap shrink-0"
                  >
                    Assembly ACs →
                  </button>
                )}
              </header>

              {/* Clean PC Inspector Switcher */}
              <div className="inline-flex items-center p-1 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant gap-1 self-start">
                <button
                  type="button"
                  onClick={() => setPcInspectorTab('overview')}
                  className={`px-3 py-1 rounded-md font-label text-label-sm whitespace-nowrap ${
                    pcInspectorTab === 'overview'
                      ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  Sitting MP &amp; 2026 Bill
                </button>
                <button
                  type="button"
                  onClick={() => setPcInspectorTab('segments')}
                  className={`px-3 py-1 rounded-md font-label text-label-sm whitespace-nowrap ${
                    pcInspectorTab === 'segments'
                      ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  Segments &amp; 2024 Tally
                </button>
              </div>

              {pcInspectorTab === 'overview' ? (
                <>
                  {pcLookup.sansadMp && (
                    <div className="p-4 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container border border-light-primary/30 dark:border-dark-primary/30 flex flex-col gap-3">
                      <div className="flex items-start gap-3">
                        <OfficialPhoto
                          src={pcLookup.sansadMp.imageUrl}
                          alt={pcLookup.sansadMp.mpFirstLastName}
                          name={pcLookup.sansadMp.mpFirstLastName}
                          attribution={pcLookup.sansadMp.photoAttribution}
                          sizeClass="w-12 h-14"
                          roundedClass="rounded-lg"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                            <span className="text-light-primary dark:text-dark-primary font-semibold">
                              SITTING MP · DIGITAL SANSAD
                            </span>
                            <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              MP #{pcLookup.sansadMp.mpsno}
                            </span>
                          </div>
                          <div className="font-headline text-title-md mt-0.5">
                            {pcLookup.sansadMp.initial ? `${pcLookup.sansadMp.initial} ` : ''}
                            {pcLookup.sansadMp.mpFirstLastName}
                          </div>
                          <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {pcLookup.sansadMp.partyFname} ({pcLookup.sansadMp.partySname})
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedSansadMpsno(pcLookup.sansadMp!.mpsno)}
                        className="self-start inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm hover:opacity-90"
                      >
                        <span>Inspect MP Profile (Attendance / Debates)</span>
                        <span className="material-symbols-outlined text-[15px]">open_in_new</span>
                      </button>
                    </div>
                  )}

                  {pcLookup.delimitation && (
                    <div className="p-3.5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-label text-label-sm text-light-secondary dark:text-dark-secondary">
                          DELIMITATION BILL 2026 ({pcLookup.delimitation.stateName.toUpperCase()})
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveModule('delimitation')}
                          className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
                        >
                          Simulator →
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-2 pt-1">
                        <div>
                          <div className="font-mono text-title-md text-light-primary dark:text-dark-primary tabular-nums">
                            {pcLookup.delimitation.currentSeats}
                          </div>
                          <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            Current (543)
                          </div>
                        </div>
                        <div>
                          <div className="font-mono text-title-md text-light-secondary dark:text-dark-secondary tabular-nums">
                            {pcLookup.delimitation.proposedSeats}
                          </div>
                          <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            Bill 2026 (824)
                          </div>
                        </div>
                        <div>
                          <div className="font-mono text-title-md tabular-nums">
                            {pcLookup.delimitation.womenReservedLokSabha33}
                          </div>
                          <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            33% Women
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {pcLookup.curated && (
                    <div className="p-3.5 bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg">
                      <div className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        M:N SPATIAL INTERSECTION (DISTRICTS)
                      </div>
                      <div className="mt-1.5 flex flex-col gap-1">
                        {pcLookup.curated.intersectingDistricts.map((d) => (
                          <div key={d.districtId} className="font-body text-body-sm">
                            <span className="font-semibold">{d.districtName}:</span> {d.overlapNote}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="flex flex-col gap-4">
                  {pcLookup.curated?.assemblySegments && (
                    <div>
                      <h3 className="font-headline text-title-md mb-2">
                        Assembly Segments ({pcLookup.curated.assemblySegments.length})
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {pcLookup.curated.assemblySegments.map((ac) => (
                          <div
                            key={ac.id}
                            className="px-3 py-2 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
                          >
                            <div className="font-body text-body-sm font-medium">{ac.name}</div>
                            <div className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              {ac.eciCode} · {ac.category}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {pcLookup.electionResult ? (
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="font-headline text-title-md">2024 General Election Tally</h3>
                        <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                          Margin: {pcLookup.electionResult.margin?.toLocaleString('en-IN') ?? 'N/A'}
                        </span>
                      </div>
                      <div className="border border-light-outline-variant dark:border-dark-outline-variant rounded-lg divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                        {pcLookup.electionResult.candidates.map((c) => (
                          <div key={c.rank} className="px-3 py-2 flex items-center justify-between gap-2 text-body-sm">
                            <div className="min-w-0">
                              <span className="font-medium">{c.candidateName}</span>{' '}
                              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                ({c.partyCode})
                              </span>
                            </div>
                            <div className="font-mono text-mono-sm text-light-primary dark:text-dark-primary tabular-nums shrink-0">
                              {c.votes.toLocaleString('en-IN')} ({c.voteSharePercent}%)
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    !pcLookup.curated?.assemblySegments && (
                      <div className="p-4 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Switch to the Assembly ACs layer for this State to inspect individual MLA segments.
                      </div>
                    )
                  )}
                </div>
              )}
            </>
          ) : stateDetail ? (
            <>
              {selectedDistrictFeature && (
                <div className="p-3.5 rounded-lg bg-light-primary/10 dark:bg-dark-primary/15 border border-light-primary/30 dark:border-dark-primary/30">
                  <div className="font-mono text-mono-sm text-light-primary dark:text-dark-primary font-semibold">
                    SELECTED DISTRICT · {selectedDistrictFeature.code}
                  </div>
                  <div className="font-headline text-title-md mt-0.5">
                    {selectedDistrictFeature.name} District ({selectedDistrictFeature.stateName})
                  </div>
                  {matchedCuratedDistrict ? (
                    <div className="mt-1.5 font-body text-body-sm">
                      HQ: {matchedCuratedDistrict.headquarters} · Blocks: {matchedCuratedDistrict.blocksCount ?? 'N/A'} ·{' '}
                      Pop: {matchedCuratedDistrict.population2011.toLocaleString('en-IN')}
                      <div className="mt-1 font-mono text-mono-sm text-light-secondary dark:text-dark-secondary">
                        Overlapping PCs: {matchedCuratedDistrict.intersectingLokSabhaIds.join(', ')}
                      </div>
                    </div>
                  ) : (
                    <div className="mt-1 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Switch to Lok Sabha or Assembly ACs layer to inspect legislative boundaries inside {selectedDistrictFeature.name}.
                    </div>
                  )}
                </div>
              )}

              <header className="flex items-start justify-between gap-3 pb-3 border-b border-light-outline-variant dark:border-dark-outline-variant">
                <div>
                  <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary">
                    {stateDetail.state.lgdCode} · {stateDetail.state.isoCode} ·{' '}
                    {stateDetail.state.type === 'STATE' ? 'STATE' : 'UNION TERRITORY'}
                  </span>
                  <h2 className="font-headline text-headline-md mt-0.5">{stateDetail.state.name}</h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Capital: {stateDetail.state.capital} · Region: {stateDetail.state.region}
                  </p>
                </div>
                {stateDetail.assembliesCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setStateFilter(stateDetail.state.id);
                      setActiveGeoLayer('assembly');
                      setSelectedFeatureId(null);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-light-primary/10 dark:bg-dark-primary/15 text-light-primary dark:text-dark-primary font-label text-label-sm whitespace-nowrap hover:bg-light-primary/20"
                  >
                    Map {stateDetail.assembliesCount} ACs →
                  </button>
                )}
              </header>

              {/* State Inspector Tabs — eliminates stacked Lok Sabha + Rajya Sabha scrollbars */}
              <div className="flex items-center gap-1 p-1 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'summary', label: 'Summary' },
                    { id: 'lok-sabha', label: `Lok Sabha (${stateDetail.sansadMps.length})` },
                    { id: 'rajya-sabha', label: `Rajya Sabha (${stateDetail.rajyaSabhaMps.length})` },
                    { id: 'districts', label: `Districts (${stateDetail.state.districtsCount})` },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setStateInspectorTab(t.id);
                      setInspectorSearch('');
                      setInspectorPage(0);
                    }}
                    className={`px-2.5 py-1.5 rounded-md font-label text-label-sm whitespace-nowrap shrink-0 transition-colors ${
                      stateInspectorTab === t.id
                        ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {stateInspectorTab === 'summary' && (
                <>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setStateInspectorTab('lok-sabha')}
                      className="text-left p-3 bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary rounded-lg transition-colors"
                    >
                      <div className="font-mono text-headline-sm text-light-primary dark:text-dark-primary tabular-nums">
                        {stateDetail.state.lokSabhaSeats}
                      </div>
                      <div className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Lok Sabha Seats →
                      </div>
                    </button>
                    <div className="p-3 bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg">
                      <div className="font-mono text-headline-sm text-light-primary dark:text-dark-primary tabular-nums">
                        {stateDetail.state.assemblySeats ?? 'No Legislature'}
                      </div>
                      <div className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Vidhan Sabha Seats
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStateInspectorTab('rajya-sabha')}
                      className="text-left p-3 bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-secondary rounded-lg transition-colors"
                    >
                      <div className="font-mono text-headline-sm text-light-primary dark:text-dark-primary tabular-nums">
                        {stateDetail.state.rajyaSabhaSeats}
                      </div>
                      <div className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Rajya Sabha Seats →
                      </div>
                    </button>
                    <div className="p-3 bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg">
                      <div className="font-mono text-headline-sm text-light-primary dark:text-dark-primary tabular-nums">
                        {stateDetail.electoralStats
                          ? `${(stateDetail.electoralStats.totalElectors / 10000000).toFixed(2)} Cr`
                          : stateDetail.state.districtsCount}
                      </div>
                      <div className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {stateDetail.electoralStats ? 'Registered Electors' : 'Districts (LGD)'}
                      </div>
                    </div>
                  </div>

                  {stateDetail.delimitation && (
                    <div className="p-3.5 bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg">
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="font-label text-label-sm text-light-secondary dark:text-dark-secondary">
                          DELIMITATION BILL 2026 (+50%)
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveModule('delimitation')}
                          className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
                        >
                          Simulator →
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-2 font-mono text-mono-sm">
                        <div>
                          <div className="text-title-md text-light-primary dark:text-dark-primary tabular-nums">
                            {stateDetail.delimitation.currentSeats}
                          </div>
                          <div className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Current</div>
                        </div>
                        <div>
                          <div className="text-title-md text-light-secondary dark:text-dark-secondary tabular-nums">
                            {stateDetail.delimitation.proposedSeats}
                          </div>
                          <div className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Bill 2026 (824)</div>
                        </div>
                        <div>
                          <div className="text-title-md tabular-nums">
                            {stateDetail.delimitation.proposedAssemblySeats ?? 'N/A'}
                          </div>
                          <div className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Assembly (+50%)</div>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setActiveModule('representatives')}
                      className="px-3 py-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-primary dark:text-dark-primary hover:border-light-primary text-center"
                    >
                      All MPs &amp; MLAs →
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveModule('election-commission')}
                      className="px-3 py-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-secondary dark:text-dark-secondary hover:border-light-secondary text-center"
                    >
                      ECI &amp; SIR Rolls →
                    </button>
                  </div>

                  {mode === 'research' && compareState && (
                    <div className="p-3 bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="font-label text-label-sm text-light-primary dark:text-dark-primary">
                          RESEARCH STATE COMPARISON
                        </span>
                        <select
                          aria-label="Compare against state"
                          value={compareStateId}
                          onChange={(e) => setCompareStateId(e.target.value)}
                          className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded px-2 py-0.5 font-body text-body-sm"
                        >
                          {states.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="grid grid-cols-3 gap-2 font-mono text-mono-sm border-t border-light-outline-variant dark:border-dark-outline-variant pt-2">
                        <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Metric</span>
                        <span className="text-right font-semibold">{stateDetail.state.isoCode}</span>
                        <span className="text-right font-semibold">{compareState.isoCode}</span>
                        <span>LS Seats</span>
                        <span className="text-right tabular-nums">{stateDetail.state.lokSabhaSeats}</span>
                        <span className="text-right tabular-nums">{compareState.lokSabhaSeats}</span>
                        <span>Pop / LS Seat</span>
                        <span className="text-right tabular-nums">
                          {Math.round(stateDetail.state.population2011 / stateDetail.state.lokSabhaSeats / 100000)}L
                        </span>
                        <span className="text-right tabular-nums">
                          {Math.round(compareState.population2011 / compareState.lokSabhaSeats / 100000)}L
                        </span>
                      </div>
                    </div>
                  )}
                </>
              )}

              {stateInspectorTab === 'lok-sabha' && (() => {
                const q = inspectorSearch.trim().toLowerCase();
                const list = q
                  ? stateDetail.sansadMps.filter(
                      (mp) =>
                        mp.mpFirstLastName.toLowerCase().includes(q) ||
                        mp.constName.toLowerCase().includes(q) ||
                        mp.partySname.toLowerCase().includes(q)
                    )
                  : stateDetail.sansadMps;
                const pageSize = 6;
                const totalPages = Math.max(1, Math.ceil(list.length / pageSize));
                const safePage = Math.min(inspectorPage, totalPages - 1);
                const pageItems = list.slice(safePage * pageSize, safePage * pageSize + pageSize);
                return (
                  <div className="flex flex-col gap-2.5">
                    {stateDetail.sansadMps.length > 6 && (
                      <input
                        type="search"
                        value={inspectorSearch}
                        onChange={(e) => {
                          setInspectorSearch(e.target.value);
                          setInspectorPage(0);
                        }}
                        placeholder="Filter by MP, constituency, or party..."
                        className="w-full px-3 py-1.5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-sm"
                      />
                    )}
                    {pageItems.length === 0 ? (
                      <div className="p-4 text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        No matching Lok Sabha MPs found.
                      </div>
                    ) : (
                      <div className="flex flex-col gap-1.5">
                        {pageItems.map((mp) => (
                          <button
                            key={mp.mpsno}
                            type="button"
                            onClick={() => setSelectedSansadMpsno(mp.mpsno)}
                            className="w-full text-left px-3 py-2 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="font-body text-body-sm font-medium truncate">{mp.mpFirstLastName}</div>
                              <div className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                                {mp.constName} · {mp.partySname}
                              </div>
                            </div>
                            <span className="font-label text-label-sm text-light-primary dark:text-dark-primary shrink-0">
                              Profile →
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                    {totalPages > 1 && (
                      <div className="flex items-center justify-between pt-1 font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        <button
                          type="button"
                          disabled={safePage === 0}
                          onClick={() => setInspectorPage((p) => Math.max(0, p - 1))}
                          className="px-2.5 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant disabled:opacity-40"
                        >
                          ← Prev
                        </button>
                        <span className="tabular-nums">
                          Page {safePage + 1} / {totalPages}
                        </span>
                        <button
                          type="button"
                          disabled={safePage >= totalPages - 1}
                          onClick={() => setInspectorPage((p) => Math.min(totalPages - 1, p + 1))}
                          className="px-2.5 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant disabled:opacity-40"
                        >
                          Next →
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}

              {stateInspectorTab === 'rajya-sabha' && (() => {
                const q = inspectorSearch.trim().toLowerCase();
                const list = q
                  ? stateDetail.rajyaSabhaMps.filter(
                      (mp) =>
                        mp.name.toLowerCase().includes(q) || mp.partyCode.toLowerCase().includes(q)
                    )
                  : stateDetail.rajyaSabhaMps;
                const pageSize = 6;
                const totalPages = Math.max(1, Math.ceil(list.length / pageSize));
                const safePage = Math.min(inspectorPage, totalPages - 1);
                const pageItems = list.slice(safePage * pageSize, safePage * pageSize + pageSize);
                return (
                  <div className="flex flex-col gap-2.5">
                    {stateDetail.rajyaSabhaMps.length > 6 && (
                      <input
                        type="search"
                        value={inspectorSearch}
                        onChange={(e) => {
                          setInspectorSearch(e.target.value);
                          setInspectorPage(0);
                        }}
                        placeholder="Filter Rajya Sabha MPs by name or party..."
                        className="w-full px-3 py-1.5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-sm"
                      />
                    )}
                    {pageItems.length === 0 ? (
                      <div className="p-4 text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        No Rajya Sabha members listed for this unit.
                      </div>
                    ) : (
                      <div className="flex flex-col gap-1.5">
                        {pageItems.map((mp) => (
                          <button
                            key={mp.mpsno}
                            type="button"
                            onClick={() => setSelectedRajyaSabhaMpsno(mp.mpsno)}
                            className="w-full text-left px-3 py-2 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="font-body text-body-sm font-medium truncate">{mp.name}</div>
                              <div className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                                {mp.partyCode} · Retires {mp.expirationDate || 'Active'}
                              </div>
                            </div>
                            <span className="font-label text-label-sm text-light-secondary dark:text-dark-secondary shrink-0">
                              RS Profile →
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                    {totalPages > 1 && (
                      <div className="flex items-center justify-between pt-1 font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        <button
                          type="button"
                          disabled={safePage === 0}
                          onClick={() => setInspectorPage((p) => Math.max(0, p - 1))}
                          className="px-2.5 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant disabled:opacity-40"
                        >
                          ← Prev
                        </button>
                        <span className="tabular-nums">
                          Page {safePage + 1} / {totalPages}
                        </span>
                        <button
                          type="button"
                          disabled={safePage >= totalPages - 1}
                          onClick={() => setInspectorPage((p) => Math.min(totalPages - 1, p + 1))}
                          className="px-2.5 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant disabled:opacity-40"
                        >
                          Next →
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}

              {stateInspectorTab === 'districts' && (() => {
                const pageSize = 6;
                const totalPages = Math.max(1, Math.ceil(stateDetail.districts.length / pageSize));
                const safePage = Math.min(inspectorPage, totalPages - 1);
                const pageItems = stateDetail.districts.slice(
                  safePage * pageSize,
                  safePage * pageSize + pageSize
                );
                return (
                  <div className="flex flex-col gap-2.5">
                    {pageItems.length === 0 ? (
                      <div className="p-4 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Switch the map layer to <strong>Districts (760)</strong> to click any district boundary directly on OpenStreetMap.
                      </div>
                    ) : (
                      <div className="flex flex-col gap-1.5">
                        {pageItems.map((dist) => (
                          <div
                            key={dist.id}
                            className="px-3 py-2 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="font-body text-body-sm font-medium truncate">
                                {dist.name} ({dist.lgdCode})
                              </div>
                              <div className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                                HQ: {dist.headquarters} · Blocks: {dist.blocksCount ?? 'N/A'}
                              </div>
                            </div>
                            <span className="font-mono text-[11px] text-light-primary dark:text-dark-primary tabular-nums shrink-0">
                              {(dist.population2011 / 100000).toFixed(1)}L
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                    {totalPages > 1 && (
                      <div className="flex items-center justify-between pt-1 font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        <button
                          type="button"
                          disabled={safePage === 0}
                          onClick={() => setInspectorPage((p) => Math.max(0, p - 1))}
                          className="px-2.5 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant disabled:opacity-40"
                        >
                          ← Prev
                        </button>
                        <span className="tabular-nums">
                          Page {safePage + 1} / {totalPages}
                        </span>
                        <button
                          type="button"
                          disabled={safePage >= totalPages - 1}
                          onClick={() => setInspectorPage((p) => Math.min(totalPages - 1, p + 1))}
                          className="px-2.5 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant disabled:opacity-40"
                        >
                          Next →
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => setActiveModule('local-governance')}
                      className="w-full py-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-primary dark:text-dark-primary hover:border-light-primary"
                    >
                      Open PRI &amp; ULB Local Governance Directory →
                    </button>
                  </div>
                );
              })()}
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-6 gap-2">
              <span className="material-symbols-outlined text-[32px] text-light-outline dark:text-dark-outline">map</span>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Click any State, Lok Sabha Constituency, Assembly Constituency, or District polygon on the OpenStreetMap canvas to inspect live records.
              </p>
            </div>
          )}
        </aside>
      </section>
    </div>
  );
}
