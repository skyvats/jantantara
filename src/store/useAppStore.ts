import { create } from 'zustand';
import type {
  ElectionCommissionSubView,
  ExperienceMode,
  GeoLayerType,
  LiveDemocracyTab,
  ModuleId,
} from '../types/domain';
import type { AIMapAction, AIPageContext } from '../modules/ai-assistant/types/ai';

export type DrilldownKind = 'lok-sabha' | 'rajya-sabha' | 'assembly' | 'states' | null;

export interface NavigationSnapshot {
  label: string;
  activeModule: ModuleId;
  selectedStateId: string | null;
  selectedConstituencyId: string | null;
  selectedConstituencyName: string | null;
  selectedAssemblyId: string | null;
  selectedElectionId: string | null;
  selectedTopicId: string | null;
  liveDemocracyTab: LiveDemocracyTab;
  activeGeoLayer: GeoLayerType;
  ecSubView: ElectionCommissionSubView;
  drilldownModal: DrilldownKind;
}

const MODULE_LABELS: Record<ModuleId, string> = {
  overview: 'Overview',
  'live-democracy': 'Live Democracy',
  'election-detail': 'Election Tracker',
  'topic-detail': 'Trending Topic',
  'political-map': 'Political Map',
  representatives: 'Representatives',
  'assembly-detail': 'Assembly Constituency',
  government: 'Gov Structure',
  elections: 'Elections',
  'election-commission': 'Election Commission & SIR',
  demographics: 'Demographics',
  delimitation: 'Delimitation 2026',
  'local-governance': 'Local Governance',
  observatory: 'Data Observatory',
  'ai-assistant': 'Ask Janatantra',
};

const DRILLDOWN_LABELS: Record<Exclude<DrilldownKind, null>, string> = {
  'lok-sabha': '543 Lok Sabha Drilldown',
  'rajya-sabha': '245 Rajya Sabha Drilldown',
  assembly: '4,182 Assembly Drilldown',
  states: 'States & UTs Drilldown',
};

function makeSnapshot(s: AppState): NavigationSnapshot {
  const label = s.drilldownModal
    ? DRILLDOWN_LABELS[s.drilldownModal]
    : s.activeModule === 'assembly-detail' && s.selectedConstituencyName
    ? s.selectedConstituencyName
    : MODULE_LABELS[s.activeModule] ?? 'Previous View';

  return {
    label,
    activeModule: s.activeModule,
    selectedStateId: s.selectedStateId,
    selectedConstituencyId: s.selectedConstituencyId,
    selectedConstituencyName: s.selectedConstituencyName,
    selectedAssemblyId: s.selectedAssemblyId,
    selectedElectionId: s.selectedElectionId,
    selectedTopicId: s.selectedTopicId,
    liveDemocracyTab: s.liveDemocracyTab,
    activeGeoLayer: s.activeGeoLayer,
    ecSubView: s.ecSubView,
    drilldownModal: s.drilldownModal,
  };
}

function appendHistory(history: NavigationSnapshot[], snap: NavigationSnapshot): NavigationSnapshot[] {
  const top = history[history.length - 1];
  if (
    top &&
    top.activeModule === snap.activeModule &&
    top.selectedStateId === snap.selectedStateId &&
    top.selectedAssemblyId === snap.selectedAssemblyId &&
    top.selectedElectionId === snap.selectedElectionId &&
    top.selectedTopicId === snap.selectedTopicId &&
    top.liveDemocracyTab === snap.liveDemocracyTab &&
    top.activeGeoLayer === snap.activeGeoLayer &&
    top.ecSubView === snap.ecSubView &&
    top.drilldownModal === snap.drilldownModal
  ) {
    return history;
  }
  return [...history.slice(-19), snap];
}

interface AppState {
  activeModule: ModuleId;
  mode: ExperienceMode;
  theme: 'light' | 'dark';
  railExpanded: boolean;
  selectedStateId: string | null;
  selectedConstituencyId: string | null;
  selectedConstituencyName: string | null;
  selectedAssemblyId: string | null;
  selectedElectionId: string | null;
  selectedTopicId: string | null;
  liveDemocracyTab: LiveDemocracyTab;
  selectedSansadMpsno: number | null;
  selectedRajyaSabhaMpsno: number | null;
  activeGeoLayer: GeoLayerType;
  ecSubView: ElectionCommissionSubView;
  drilldownModal: DrilldownKind;
  navigationHistory: NavigationSnapshot[];
  mobileMoreOpen: boolean;
  apiDocsOpen: boolean;
  exportModalOpen: boolean;
  researchCompareOpen: boolean;
  aiDraftPrompt: string | null;
  aiContextOverride: Partial<AIPageContext> | null;
  aiPreferredTab: 'chat' | 'research' | 'document';
  aiMapFilter: AIMapAction | null;

  setActiveModule: (module: ModuleId) => void;
  setMode: (mode: ExperienceMode) => void;
  toggleMode: () => void;
  toggleTheme: () => void;
  setRailExpanded: (expanded: boolean) => void;
  toggleRail: () => void;
  setSelectedStateId: (stateId: string | null) => void;
  setSelectedConstituencyId: (constituencyId: string | null) => void;
  setSelectedConstituencyName: (name: string | null) => void;
  setSelectedAssemblyId: (acId: string | null) => void;
  setLiveDemocracyTab: (tab: LiveDemocracyTab) => void;
  setSelectedSansadMpsno: (mpsno: number | null) => void;
  setSelectedRajyaSabhaMpsno: (mpsno: number | null) => void;
  setActiveGeoLayer: (layer: GeoLayerType) => void;
  setEcSubView: (view: ElectionCommissionSubView) => void;
  setDrilldownModal: (kind: DrilldownKind) => void;
  setMobileMoreOpen: (open: boolean) => void;
  setApiDocsOpen: (open: boolean) => void;
  setExportModalOpen: (open: boolean) => void;
  setResearchCompareOpen: (open: boolean) => void;
  navigateToMapEntity: (opts: {
    stateId?: string | null;
    constituencyId?: string | null;
    constituencyName?: string | null;
    layer?: GeoLayerType;
  }) => void;
  navigateToAssembly: (acId: string, stateId?: string | null) => void;
  navigateToElection: (electionId: string) => void;
  navigateToTopic: (topicId: string) => void;
  openLiveDemocracy: (tab?: LiveDemocracyTab) => void;
  openSansadMember: (mpsno: number) => void;
  openRajyaSabhaMember: (mpsno: number) => void;
  openElectionCommission: (subView?: ElectionCommissionSubView) => void;
  openAIAssistant: (opts?: {
    prompt?: string;
    context?: Partial<AIPageContext>;
    tab?: 'chat' | 'research' | 'document';
  }) => void;
  clearAIDraft: () => void;
  setAIMapFilter: (action: AIMapAction | null) => void;
  applyAIMapAction: (action: AIMapAction) => void;
  goBack: () => void;
  clearHistory: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  activeModule: 'overview',
  mode: 'citizen',
  theme: 'light',
  railExpanded: false,
  selectedStateId: null,
  selectedConstituencyId: null,
  selectedConstituencyName: null,
  selectedAssemblyId: 'ac-in-jh-036',
  selectedElectionId: 'ls-2024',
  selectedTopicId: 'topic-winter-session-2026',
  liveDemocracyTab: 'live-results',
  selectedSansadMpsno: null,
  selectedRajyaSabhaMpsno: null,
  activeGeoLayer: 'states',
  ecSubView: 'overview',
  drilldownModal: null,
  navigationHistory: [],
  mobileMoreOpen: false,
  apiDocsOpen: false,
  exportModalOpen: false,
  researchCompareOpen: false,
  aiDraftPrompt: null,
  aiContextOverride: null,
  aiPreferredTab: 'chat',
  aiMapFilter: null,

  setActiveModule: (activeModule) =>
    set((s) => {
      if (s.activeModule === activeModule && !s.drilldownModal) {
        return { mobileMoreOpen: false };
      }
      return {
        navigationHistory:
          activeModule === 'overview' ? [] : appendHistory(s.navigationHistory, makeSnapshot(s)),
        activeModule,
        drilldownModal: null,
        mobileMoreOpen: false,
      };
    }),
  setMode: (mode) => set({ mode }),
  toggleMode: () => set((s) => ({ mode: s.mode === 'citizen' ? 'research' : 'citizen' })),
  toggleTheme: () =>
    set((s) => {
      const next = s.theme === 'light' ? 'dark' : 'light';
      if (typeof document !== 'undefined') {
        document.documentElement.classList.toggle('dark', next === 'dark');
      }
      return { theme: next };
    }),
  setRailExpanded: (railExpanded) => set({ railExpanded }),
  toggleRail: () => set((s) => ({ railExpanded: !s.railExpanded })),
  setSelectedStateId: (selectedStateId) => set({ selectedStateId }),
  setSelectedConstituencyId: (selectedConstituencyId) => set({ selectedConstituencyId }),
  setSelectedConstituencyName: (selectedConstituencyName) => set({ selectedConstituencyName }),
  setSelectedAssemblyId: (selectedAssemblyId) => set({ selectedAssemblyId }),
  setLiveDemocracyTab: (liveDemocracyTab) => set({ liveDemocracyTab }),
  setSelectedSansadMpsno: (selectedSansadMpsno) => set({ selectedSansadMpsno }),
  setSelectedRajyaSabhaMpsno: (selectedRajyaSabhaMpsno) => set({ selectedRajyaSabhaMpsno }),
  setActiveGeoLayer: (activeGeoLayer) => set({ activeGeoLayer }),
  setEcSubView: (ecSubView) => set({ ecSubView }),
  setDrilldownModal: (drilldownModal) => set({ drilldownModal }),
  setMobileMoreOpen: (mobileMoreOpen) => set({ mobileMoreOpen }),
  setApiDocsOpen: (apiDocsOpen) => set({ apiDocsOpen }),
  setExportModalOpen: (exportModalOpen) => set({ exportModalOpen }),
  setResearchCompareOpen: (researchCompareOpen) => set({ researchCompareOpen }),
  navigateToMapEntity: ({
    stateId = null,
    constituencyId = null,
    constituencyName = null,
    layer = 'states',
  }) =>
    set((s) => ({
      navigationHistory: appendHistory(s.navigationHistory, makeSnapshot(s)),
      activeModule: 'political-map',
      selectedStateId: stateId,
      selectedConstituencyId: constituencyId,
      selectedConstituencyName: constituencyName,
      activeGeoLayer: layer,
      drilldownModal: null,
      mobileMoreOpen: false,
    })),
  navigateToAssembly: (acId, stateId = null) =>
    set((s) => ({
      navigationHistory: appendHistory(s.navigationHistory, makeSnapshot(s)),
      activeModule: 'assembly-detail',
      selectedAssemblyId: acId,
      selectedStateId: stateId ?? s.selectedStateId,
      drilldownModal: null,
      mobileMoreOpen: false,
    })),
  navigateToElection: (electionId) =>
    set((s) => ({
      navigationHistory: appendHistory(s.navigationHistory, makeSnapshot(s)),
      activeModule: 'election-detail',
      selectedElectionId: electionId,
      drilldownModal: null,
      mobileMoreOpen: false,
    })),
  navigateToTopic: (topicId) =>
    set((s) => ({
      navigationHistory: appendHistory(s.navigationHistory, makeSnapshot(s)),
      activeModule: 'topic-detail',
      selectedTopicId: topicId,
      drilldownModal: null,
      mobileMoreOpen: false,
    })),
  openLiveDemocracy: (tab = 'live-results') =>
    set((s) => ({
      navigationHistory: appendHistory(s.navigationHistory, makeSnapshot(s)),
      activeModule: 'live-democracy',
      liveDemocracyTab: tab,
      drilldownModal: null,
      mobileMoreOpen: false,
    })),
  openSansadMember: (mpsno) =>
    set((s) => ({
      navigationHistory: appendHistory(s.navigationHistory, makeSnapshot(s)),
      activeModule: 'representatives',
      selectedSansadMpsno: mpsno,
      drilldownModal: null,
      mobileMoreOpen: false,
    })),
  openRajyaSabhaMember: (mpsno) =>
    set((s) => ({
      navigationHistory: appendHistory(s.navigationHistory, makeSnapshot(s)),
      activeModule: 'representatives',
      selectedRajyaSabhaMpsno: mpsno,
      drilldownModal: null,
      mobileMoreOpen: false,
    })),
  openElectionCommission: (subView = 'overview') =>
    set((s) => ({
      navigationHistory: appendHistory(s.navigationHistory, makeSnapshot(s)),
      activeModule: 'election-commission',
      ecSubView: subView,
      drilldownModal: null,
      mobileMoreOpen: false,
    })),
  openAIAssistant: (opts) =>
    set((s) => ({
      navigationHistory:
        s.activeModule === 'ai-assistant'
          ? s.navigationHistory
          : appendHistory(s.navigationHistory, makeSnapshot(s)),
      activeModule: 'ai-assistant',
      aiDraftPrompt: opts?.prompt ?? null,
      aiContextOverride: opts?.context ?? null,
      aiPreferredTab: opts?.tab ?? 'chat',
      drilldownModal: null,
      selectedSansadMpsno: null,
      selectedRajyaSabhaMpsno: null,
      mobileMoreOpen: false,
    })),
  clearAIDraft: () => set({ aiDraftPrompt: null }),
  setAIMapFilter: (aiMapFilter) => set({ aiMapFilter }),
  applyAIMapAction: (action) =>
    set((s) => ({
      navigationHistory: appendHistory(s.navigationHistory, makeSnapshot(s)),
      activeModule: 'political-map',
      activeGeoLayer: action.layer ?? 'states',
      selectedStateId: action.filters.stateId ?? s.selectedStateId,
      aiMapFilter: action,
      drilldownModal: null,
      mobileMoreOpen: false,
    })),
  goBack: () =>
    set((s) => {
      if (s.navigationHistory.length === 0) {
        return {
          activeModule: 'overview',
          drilldownModal: null,
          selectedSansadMpsno: null,
          selectedRajyaSabhaMpsno: null,
        };
      }
      const prev = s.navigationHistory[s.navigationHistory.length - 1];
      return {
        navigationHistory: s.navigationHistory.slice(0, -1),
        activeModule: prev.activeModule,
        selectedStateId: prev.selectedStateId,
        selectedConstituencyId: prev.selectedConstituencyId,
        selectedConstituencyName: prev.selectedConstituencyName,
        selectedAssemblyId: prev.selectedAssemblyId,
        selectedElectionId: prev.selectedElectionId,
        selectedTopicId: prev.selectedTopicId,
        liveDemocracyTab: prev.liveDemocracyTab,
        activeGeoLayer: prev.activeGeoLayer,
        ecSubView: prev.ecSubView,
        drilldownModal: prev.drilldownModal,
        selectedSansadMpsno: null,
        selectedRajyaSabhaMpsno: null,
        mobileMoreOpen: false,
      };
    }),
  clearHistory: () => set({ navigationHistory: [] }),
}));
