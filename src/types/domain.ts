export type ExperienceMode = 'citizen' | 'research';

export type ModuleId =
  | 'overview'
  | 'live-democracy'
  | 'election-detail'
  | 'topic-detail'
  | 'political-map'
  | 'representatives'
  | 'assembly-detail'
  | 'government'
  | 'elections'
  | 'election-commission'
  | 'demographics'
  | 'delimitation'
  | 'local-governance'
  | 'observatory'
  | 'ai-assistant';

export type LiveDemocracyTab =
  | 'live-results'
  | 'calendar'
  | 'history'
  | 'news'
  | 'topics'
  | 'parliament'
  | 'reactions'
  | 'timeline';

export type GeoLayerType = 'states' | 'lok_sabha' | 'districts' | 'assembly';

export type ElectionCommissionSubView =
  | 'overview'
  | 'electoral-statistics'
  | 'state-voter-data'
  | 'lok-sabha-voter-data'
  | 'assembly-voter-data'
  | 'sir-tracker'
  | 'additions-deletions'
  | 'roll-history'
  | 'voter-registration'
  | 'official-resources';

export interface StateUnit {
  id: string;
  lgdCode: string;
  isoCode: string;
  name: string;
  type: 'STATE' | 'UNION_TERRITORY';
  region: 'North' | 'South' | 'East' | 'West' | 'Central' | 'Northeast' | 'Islands';
  capital: string;
  lokSabhaSeats: number;
  rajyaSabhaSeats: number;
  assemblySeats: number | null;
  districtsCount: number;
  population2011: number;
  literacyRate2011: number | null;
  sexRatio2011: number | null;
  urbanPercent2011: number | null;
  scPercent2011: number | null;
  stPercent2011: number | null;
  centroid: [number, number];
  sourceYear: string;
}

export interface DistrictUnit {
  id: string;
  lgdCode: string;
  name: string;
  stateId: string;
  stateName: string;
  headquarters: string;
  subDistrictsCount: number;
  blocksCount: number | null;
  population2011: number;
  intersectingLokSabhaIds: string[];
  centroid: [number, number];
}

export interface Constituency {
  id: string;
  eciCode: string;
  name: string;
  type: 'LOK_SABHA' | 'ASSEMBLY';
  stateId: string;
  stateName: string;
  category: 'GEN' | 'SC' | 'ST';
  intersectingDistricts: { districtId: string; districtName: string; overlapNote: string }[];
  assemblySegments?: { id: string; eciCode: string; name: string; category: 'GEN' | 'SC' | 'ST' }[];
  parentLokSabhaId?: string;
  parentLokSabhaName?: string;
  electors2024: number | null;
  turnout2024: number | null;
  spatialMethodology: string;
  centroid: [number, number];
}

export interface PoliticalParty {
  id: string;
  code: string;
  name: string;
  recognition: 'National Party' | 'State Party' | 'Registered Unrecognised';
  color: string;
  symbolName: string;
  lokSabha2024Seats: number | null;
  voteShare2024National: number | null;
}

export interface RepresentativeProfile {
  personId: string;
  fullName: string;
  officeId: string;
  officeTitle: string;
  chamber:
    | 'Union Executive'
    | 'Lok Sabha'
    | 'Rajya Sabha'
    | 'State Executive'
    | 'State Assembly'
    | 'Local Body';
  partyCode: string;
  partyName: string;
  stateId: string;
  stateName: string;
  constituencyId: string | null;
  constituencyName: string | null;
  termStart: string;
  termEnd: string | null;
  status: 'Incumbent' | 'Historical';
  officialProfileUrl: string | null;
  publicEmail: string | null;
  publicPhone: string | null;
  officeAddress: string | null;
  sourceName: string;
  lastVerified: string;
}

export interface RajyaSabhaMemberSummary {
  mpsno: number;
  name: string;
  hindiName: string | null;
  initial: string;
  gender: string;
  party: string;
  partyCode: string;
  state: string;
  email: string | null;
  originalPhotoUrl: string | null;
  photoUrl: string | null;
  localAddress: string | null;
  permanentAddress: string | null;
  localPhone: string | null;
  permanentPhone: string | null;
  age: number | null;
  dob: string | null;
  term: string | null;
  termCount: number | null;
  status: string;
  notificationDate: string | null;
  expirationDate: string | null;
  currentMinister: boolean;
  officialProfileUrl: string;
}

export interface RajyaSabhaMemberDetail {
  summary: RajyaSabhaMemberSummary;
  positionsHeld: { period: string; position: string }[];
  officialDebatesUrl: string;
  officialQuestionsUrl: string;
}

export type MlaMembershipStatus =
  | 'Sitting'
  | 'Elected via By-Election'
  | 'Party Changed'
  | 'Resigned'
  | 'Disqualified'
  | 'Deceased'
  | 'Vacant'
  | 'Verification Pending';

export interface AssemblyMlaInfo {
  name: string | null;
  partyCode: string | null;
  partyName: string | null;
  photoUrl: string | null;
  originalPhotoUrl: string | null;
  electionYear: number | null;
  votesReceived: number | null;
  winningMargin: number | null;
  voteSharePercent: number | null;
  status: MlaMembershipStatus;
  statusNote: string;
  contactPhone: string | null;
  contactEmail: string | null;
  officialProfileUrl: string | null;
  sourceName: string;
  lastVerified: string;
}

export interface AssemblyDemographics {
  censusYear: number;
  populationTotal: number | null;
  populationMale: number | null;
  populationFemale: number | null;
  scPopulationPct: number | null;
  stPopulationPct: number | null;
  densityPerSqKm: number | null;
  literacyRatePct: number | null;
  sexRatio: number | null;
  ruralPct: number | null;
  urbanPct: number | null;
  calculationMethod: 'Direct Census Enumeration' | 'District-Proportional Area Estimate' | 'Not Available';
  note: string;
}

export interface AssemblyLocalBodyTree {
  ruralHierarchy: {
    level: string;
    name: string;
    lgdCode: string;
    overlapType: 'Complete' | 'Partial Overlap';
  }[];
  urbanHierarchy: {
    level: string;
    name: string;
    lgdCode: string;
    wardsCount: number | null;
    overlapType: 'Complete' | 'Partial Overlap';
  }[];
  methodologyNote: string;
}

export interface AssemblyElectoralRollStats {
  totalElectors: number | null;
  maleElectors: number | null;
  femaleElectors: number | null;
  thirdGenderElectors: number | null;
  pollingStationsCount: number | null;
  referenceDate: string;
  turnoutPercent: number | null;
  sourceName: string;
  lastUpdated: string;
}

export interface AssemblyConstituencyRecord {
  id: string;
  acNo: number;
  name: string;
  stateId: string;
  stateName: string;
  districtName: string;
  lokSabhaPcNo: number | null;
  lokSabhaPcName: string;
  category: 'GEN' | 'SC' | 'ST';
  areaSqKm: number | null;
  centroid: [number, number] | null;
  mla: AssemblyMlaInfo;
  demographics: AssemblyDemographics;
  electoralRoll: AssemblyElectoralRollStats;
  localBodies: AssemblyLocalBodyTree;
}

export interface StateMlaSourceRegistry {
  stateId: string;
  stateName: string;
  type: 'STATE' | 'UNION_TERRITORY';
  assemblySeats: number;
  verifiedSampleCount: number;
  assemblyPortalName: string;
  assemblyPortalUrl: string;
  ceoPortalUrl: string;
  prsTrackerUrl: string;
  dataAvailability: 'Official Roster Verified' | 'Partial Verified Sample' | 'Official Portal Linked — Scraping Restricted';
  photoSourceNote: string;
  contactAvailability: 'Available for Verified Sample' | 'Official Portal Only' | 'Not Available';
  lastChecked: string;
  notes: string;
}

export interface StateElectoralStatistics {
  stateId: string;
  stateName: string;
  type: 'STATE' | 'UNION_TERRITORY';
  referenceDate: string;
  electionYear: number;
  maleElectors: number | null;
  femaleElectors: number | null;
  thirdGenderElectors: number | null;
  totalElectors: number;
  votesCast: number | null;
  turnoutPercent: number | null;
  pollingBooths: number | null;
  sourceName: string;
  lastUpdated: string;
  dataStatus: 'Official ECI Final' | 'Provisional / Partial Breakdown';
}

export interface SirDeletionCategories {
  deceased: number | null;
  shifted: number | null;
  duplicate: number | null;
  untraceableOrDiscrepancy: number | null;
  note: string;
}

export interface SirStateRecord {
  stateId: string;
  stateName: string;
  phase: 'Phase I (2025)' | 'Phase II (2025–2026)' | 'Upcoming / Not Initiated';
  status: 'Final Roll Published' | 'Draft Roll Published' | 'Scheduled / Pending Publication';
  referenceDate: string;
  preSirElectors: number | null;
  draftElectors: number | null;
  draftOmissions: number | null;
  claimsForm6Additions: number | null;
  postDraftDeletions: number | null;
  finalElectors: number | null;
  netChange: number | null;
  netChangePercent: number | null;
  restorationRatePercent: number | null;
  deletionCategories: SirDeletionCategories;
  officialPortalUrl: string;
  lastUpdated: string;
  sourceName: string;
  isImportedOverride?: boolean;
}

export interface SirDistrictRecord {
  id: string;
  stateId: string;
  stateName: string;
  districtName: string;
  preSirElectors: number | null;
  draftElectors: number | null;
  draftOmissions: number | null;
  claimsAdditions: number | null;
  finalElectors: number | null;
  netChangePercent: number | null;
  assemblyCount: number;
  boothCount: number | null;
  sourceName: string;
  lastUpdated: string;
}

export interface SirAssemblyRecord {
  id: string;
  acId: string;
  stateId: string;
  stateName: string;
  districtName: string;
  acNo: number;
  acName: string;
  preSirElectors: number | null;
  draftOmissions: number | null;
  claimsRestored: number | null;
  finalElectors: number | null;
  netChangePercent: number | null;
  pollingBoothsCount: number;
  sourceName: string;
  lastUpdated: string;
}

export interface ElectionSummary {
  id: string;
  year: number;
  type: 'LOK_SABHA' | 'ASSEMBLY';
  stateId: string | null;
  stateName: string;
  totalSeats: number;
  turnoutPercent: number | null;
  notaPercent: number | null;
  winningPartyCode: string;
  partyBreakdown: { partyCode: string; partyName: string; seats: number; voteSharePercent: number | null; color: string }[];
  sourceName: string;
  dataStatus: 'Official Final' | 'Provisional';
}

export interface ConstituencyElectionResult {
  electionYear: number;
  constituencyId: string;
  constituencyName: string;
  stateName: string;
  turnoutPercent: number | null;
  notaVotes: number | null;
  margin: number | null;
  candidates: {
    rank: number;
    candidateName: string;
    partyCode: string;
    votes: number;
    voteSharePercent: number;
    status: 'WON' | 'RUNNER_UP' | 'CONTESTED';
  }[];
}

export interface CensusObservation {
  id: string;
  indicatorCode: string;
  indicatorLabel: string;
  geographyId: string;
  geographyName: string;
  geographyLevel: 'STATE' | 'DISTRICT' | 'CONSTITUENCY';
  referenceYear: number;
  value: number | null;
  unit: string;
  sourceId: string;
  calculationMethod: 'Direct Census Enumeration' | 'Spatial Area-Weighted Estimate' | 'Not Available';
  status: 'Official' | 'Estimate' | 'Not Available';
}

export interface DelimitationScenario {
  id: 'existing-1971' | 'illustrative-2026-bill' | 'census-2011-proportional';
  name: string;
  shortLabel: string;
  legislativeStatus: 'Enacted Constitutional Baseline' | 'Passed Parliament Bill (2026) · Delimitation Commission Pending' | 'Hypothetical Analytical Model';
  referencePopulationYear: string;
  totalSeats: number;
  methodologyNote: string;
  sourceDate: string;
  sourceUrl?: string;
}

export interface DelimitationStateRow {
  stateId: string;
  stateName: string;
  region: StateUnit['region'];
  population2011: number;
  currentSeats: number;
  proposedSeats: number;
  absoluteIncrease: number;
  percentIncrease: number;
  existingSharePercent: number;
  proposedSharePercent: number;
  shareDeltaPoints: number;
  popPerCurrentRep: number;
  popPerProposedRep: number;
  currentAssemblySeats: number | null;
  proposedAssemblySeats: number | null;
  womenReservedLokSabha33: number;
  womenReservedAssembly33: number | null;
  projected2027ProportionalSeats: number | null;
}

export interface LocalGovernanceTier {
  level: number;
  tierName: string;
  stateSpecificTerms: string;
  electedOffice: string;
  administrativeOfficial: string;
  countInSampleState: number | null;
}

export interface LocalBodyRecord {
  id: string;
  lgdCode: string;
  name: string;
  category: 'RURAL_PRI' | 'URBAN_ULB';
  bodyType: string;
  stateId: string;
  stateName: string;
  districtName: string;
  wardsOrGpCount: number | null;
  population2011: number | null;
  sourceStatus: 'LGD Verified' | 'Partial Coverage';
}

export interface DataSourceProvenance {
  id: string;
  sourceName: string;
  domain: string;
  sourceUrl: string;
  referenceYear: string;
  extractionDate: string;
  lastVerifiedDate: string;
  licence: string;
  geographicResolution: string;
  qualityStatus: 'Verified Official' | 'Legislative Simulation' | 'Partial Coverage';
  dataCategory:
    | 'Current Official Information'
    | 'Historical Information'
    | 'Census Observations'
    | 'Derived Statistics'
    | 'Hypothetical Simulations';
}

export interface DataImportRun {
  id: string;
  sourceId: string;
  sourceName: string;
  format: 'GeoJSON' | 'CSV' | 'JSON' | 'REST API' | 'Shapefile';
  timestamp: string;
  recordsReceived: number;
  recordsInserted: number;
  recordsUpdated: number;
  recordsRejected: number;
  validationNote: string;
  status: 'Completed' | 'Completed with Warnings';
}

export interface SearchResultItem {
  id: string;
  title: string;
  subtitle: string;
  category:
    | 'State / UT'
    | 'Lok Sabha PC'
    | 'Assembly AC'
    | 'District'
    | 'Representative'
    | 'Rajya Sabha MP'
    | 'MLA'
    | 'Political Party'
    | 'Local Body'
    | 'PIN Code';
  code: string;
  targetModule: ModuleId;
  entityId: string;
  stateId?: string;
  acId?: string;
}

export interface GeoFeatureCollection {
  type: 'FeatureCollection';
  layer: GeoLayerType;
  methodology: string;
  features: Array<{
    type: 'Feature';
    id: string;
    properties: {
      id: string;
      name: string;
      code: string;
      layer: GeoLayerType;
      stateId: string;
      stateName: string;
      districtName?: string;
      acNo?: number;
      pcNo?: number;
      pcName?: string;
      lokSabhaSeats?: number;
      rajyaSabhaSeats?: number;
      assemblySeats?: number | null;
      population2011?: number | null;
      literacyRate2011?: number | null;
      turnout2024?: number | null;
      winningParty?: string;
      mpName?: string;
      mlaName?: string;
      mpsno?: number;
      category?: string;
      intersectingDistricts?: string[];
    };
    geometry: {
      type: 'Polygon' | 'MultiPolygon';
      coordinates: number[][][] | number[][][][];
    };
  }>;
}

export interface SansadMemberSummary {
  mpsno: number;
  initial: string;
  firstName: string;
  lastName: string;
  mpFirstLastName: string;
  mpLastFirstName: string;
  gender: string;
  partyFname: string;
  partySname: string;
  stateName: string;
  constName: string;
  profession: string | null;
  profession2: string | null;
  qualification: string | null;
  age: number | null;
  email: string[];
  presentFaddr: string | null;
  presentLaddr: string | null;
  permanentFaddr: string | null;
  permanentLaddr: string | null;
  personalPhone: string | null;
  delhiPhone: string | null;
  noOfTerms: number | null;
  lsExpr: string | null;
  status: string;
  imageUrl: string | null;
  originalImageUrl?: string | null;
  photoAttribution?: string;
  categoryCode: string | null;
  dob: string | null;
  maritalStatus: string | null;
}

export interface SansadMemberDetail {
  profile: {
    mpsno: number;
    fullName: string;
    initial: string;
    constituency: string;
    stateName: string;
    stateCode: string;
    partyFname: string;
    partySname: string;
    photoUrl: string | null;
    originalPhotoUrl: string | null;
    photoAttribution: string;
    email: string[];
    presentAddress: string | null;
    presentPin: string | null;
    permanentAddress: string | null;
    permanentPin: string | null;
    delhiPhone: string | null;
    personalPhone: string | null;
    dateOfBirth: string | null;
    maritalStatus: string | null;
    councilMinSts: string | null;
    loksabhaExpr: string | null;
    categoryCode: string | null;
    socials: {
      facebook: string | null;
      twitter: string | null;
      instagram: string | null;
      linkedIn: string | null;
    };
    sansadPortalUrl: string;
  };
  otherDetails: {
    qualificationName: string | null;
    education: string | null;
    mainProfession: string | null;
    otherProfession: string | null;
    fatherName: string | null;
    motherName: string | null;
    spouseName: string | null;
    birthPlace: string | null;
    marriageDate: string | null;
    sons: string | null;
    daughters: string | null;
    booksPublished: string | null;
    literary: string | null;
    socialActivities: string | null;
    interests: string | null;
    hobbies: string | null;
    sports: string | null;
    countriesVisited: string | null;
    otherInfo: string | null;
    freedomFighter: string | null;
  };
  attendance: {
    loksabha: number;
    sittingStatus: string;
    termsServed: string | null;
    note: string;
    officialAttendanceUrl: string;
  };
  dashboard: {
    loksabha: number;
    partyCode: string;
    partyName: string;
    stateName: string;
    constituency: string;
    ministerialStatus: string;
    delimitationContext: {
      stateCurrentSeats: number | null;
      stateProposedSeats: number | null;
      statePopPerRep: number | null;
      note: string;
    };
  };
  debates: {
    loksabha: number;
    note: string;
    officialDebatesUrl: string;
    officialQuestionsUrl: string;
  };
}

export interface SansadPartySummary {
  partySname: string;
  partyFname: string;
  count: number;
}

export type NewsFeedCategory =
  | 'all'
  | 'eci-sir'
  | 'parliament'
  | 'leaders'
  | 'state'
  | 'elections'
  | 'judiciary'
  | 'policy';

export interface MediaAsset {
  url: string;
  attribution: string;
  publisherDomain: string;
  licenseNote: string;
}

export interface CivicNewsItem {
  id: string;
  title: string;
  summary: string;
  sourceName: string;
  sourceUrl: string;
  publishedAt: string;
  relativeTime: string;
  category: Exclude<NewsFeedCategory, 'all'>;
  queryTag: string;
  platformHint: 'X / News' | 'ECI Bulletin' | 'Parliament Watch' | 'State Pulse' | 'Editorial Wire';
  relatedStateId?: string;
  relatedConstituencyId?: string;
  relatedLeaderName?: string;
  imageUrl?: string | null;
  imageAttribution?: string | null;
  publisherDomain?: string;
  articleType?: 'News Report' | 'Official Press Release' | 'Parliamentary Record' | 'Editorial Analysis';
}

export interface OfficialSocialChannel {
  id: string;
  entityName: string;
  role: string;
  xHandle: string | null;
  xUrl: string | null;
  instagramHandle: string | null;
  instagramUrl: string | null;
  officialPortalUrl: string;
  category: 'ECI' | 'Parliament' | 'Civic Media' | 'Leader';
  verifiedOfficial: boolean;
}

export interface LivePortalStatus {
  id: string;
  name: string;
  domain: string;
  url: string;
  category: 'Parliament API' | 'Election Commission' | 'State Legislature' | 'Civic News RSS';
  status: 'Live Sync Active' | 'Reachable' | 'Geofenced — Linked Portal';
  httpStatus: number | null;
  latencyMs: number | null;
  recordsSynced: number;
  lastChecked: string;
  note: string;
}

// --- Live Democracy & Multi-Level Election Intelligence ---

export type ElectionAuthorityCategory =
  | 'Election Commission of India'
  | 'State Election Commission'
  | 'Union Territory Authority'
  | 'District Election Officer'
  | 'Returning Officer'
  | 'Autonomous Council Authority';

export interface ElectionAuthority {
  id: string;
  name: string;
  shortName: string;
  category: ElectionAuthorityCategory;
  jurisdiction: string;
  stateId: string | null;
  portalUrl: string;
  resultsPortalUrl: string;
  apiOrFeedMode: 'Official Web Portal' | 'RSS / Press Bulletin' | 'Downloadable PDF / CSV' | 'Periodic Digest';
  refreshIntervalLabel: string;
  sourceNote: string;
}

export type ElectionCategory =
  | 'NATIONAL'
  | 'STATE'
  | 'UNION_TERRITORY'
  | 'AUTONOMOUS_COUNCIL'
  | 'LOCAL_BODY'
  | 'OTHER';

export type ElectionLevel =
  | 'Lok Sabha General'
  | 'Lok Sabha By-Election'
  | 'Presidential Election'
  | 'Vice-Presidential Election'
  | 'Rajya Sabha Election'
  | 'State Assembly General'
  | 'Assembly By-Election'
  | 'Legislative Council (MLC)'
  | 'UT Assembly Election'
  | 'Autonomous Hill / District Council'
  | 'Municipal Corporation'
  | 'Municipality / Nagar Panchayat'
  | 'Zila Parishad / Panchayat';

export type LiveResultStatus =
  | 'Upcoming'
  | 'Polling scheduled'
  | 'Polling in progress'
  | 'Polling completed'
  | 'Counting scheduled'
  | 'Counting in progress'
  | 'Trends available'
  | 'Results partially declared'
  | 'Results declared'
  | 'Final results verified';

export interface ElectionPartyTally {
  partyCode: string;
  partyName: string;
  symbolName?: string | null;
  color: string;
  seatsWon: number;
  seatsLeading: number;
  candidatesContested?: number | null;
  voteSharePercent: number | null;
  previousSeats?: number | null;
  previousVoteSharePercent?: number | null;
}

export interface ElectionCandidateResult {
  candidateName: string;
  partyCode: string;
  partyName: string;
  votesSecured: number | null;
  voteSharePercent: number | null;
  status: 'Won' | 'Leading' | 'Trailing' | 'Runner-Up' | 'Nominated / Pending';
}

export interface ElectionConstituencyResultRow {
  constituencyId: string;
  constituencyName: string;
  seatNo?: number;
  districtOrRegion: string;
  category: 'GEN' | 'SC' | 'ST';
  winningOrLeadingCandidate: string;
  partyCode: string;
  partyName: string;
  partyColor: string;
  votesSecured: number | null;
  voteSharePercent: number | null;
  winningMargin: number | null;
  previousPartyCode?: string | null;
  resultState: 'Officially Declared' | 'Won' | 'Leading (Counting)' | 'Unofficial Trend' | 'Pending Counting';
  turnoutPercent?: number | null;
  linkedStateId?: string;
  linkedAssemblyId?: string;
}

export interface ElectionTimelineMilestone {
  id: string;
  stage: string;
  dateLabel: string;
  status: 'Completed' | 'In Progress' | 'Scheduled' | 'Not Started';
  note: string;
}

export interface ElectionAnalysisSummary {
  officialMetrics: Array<{ label: string; value: string; source: string }>;
  derivedMetrics: Array<{ label: string; value: string; methodology: string }>;
  previousComparisonNote: string;
}

export interface ElectionEventRecord {
  id: string;
  name: string;
  shortTitle: string;
  year: number;
  category: ElectionCategory;
  level: ElectionLevel;
  authorityId: string;
  authorityName: string;
  authorityShort: string;
  authorityUrl: string;
  stateId: string | null;
  stateName: string;
  status: LiveResultStatus;
  verificationStatus: 'Final Certified' | 'Officially Declared' | 'Counting Updates' | 'Schedule Announced' | 'Historical Archive';
  dataFreshness: 'Real-Time Counting Poll' | 'Periodic Portal Sync' | 'Official Static Record' | 'Delayed / Upstream Unavailable';
  lastUpdated: string;
  pollingDate: string;
  countingDate: string;
  totalSeats: number;
  seatsContested: number | null;
  seatsDeclared: number;
  seatsLeadingCount: number;
  seatsPending: number;
  majorityMark: number;
  totalCandidates: number | null;
  turnoutPercent: number | null;
  previousTurnoutPercent: number | null;
  summary: string;
  partyTallies: ElectionPartyTally[];
  constituencyResults: ElectionConstituencyResultRow[];
  timeline: ElectionTimelineMilestone[];
  analysis: ElectionAnalysisSummary;
  historicalCoverageNote?: string;
}

export interface PoliticalCalendarEvent {
  id: string;
  title: string;
  eventType:
    | 'Lok Sabha Election'
    | 'State Assembly Election'
    | 'By-Election'
    | 'Municipal / Panchayat Poll'
    | 'Autonomous Council Poll'
    | 'Counting / Result Date'
    | 'Model Code / Nomination'
    | 'Parliament Session'
    | 'Bill / Legislative Milestone'
    | 'Constitutional Event';
  dateIso: string;
  endDateIso?: string;
  dateDisplay: string;
  dateStatus: 'Confirmed' | 'Tentative';
  stateId: string | null;
  stateName: string;
  authorityName: string;
  linkedElectionId?: string;
  linkedModule?: ModuleId;
  summary: string;
  sourceUrl: string;
}

export interface HistoricalElectionArchiveRow {
  id: string;
  year: number;
  cycleLabel: string;
  level: 'LOK_SABHA' | 'ASSEMBLY' | 'BY_ELECTION' | 'AUTONOMOUS_COUNCIL' | 'LOCAL_BODY';
  stateId: string | null;
  stateName: string;
  authorityName: string;
  totalSeats: number;
  turnoutPercent: number | null;
  winningPartyCode: string;
  winningPartySeats: number;
  runnerUpPartyCode: string;
  runnerUpSeats: number;
  sourceName: string;
  machineReadableCoverage: 'Full Official Dataset' | 'Summary & Key Segments' | 'SEC Archive Linked (Summary)';
  linkedElectionId?: string;
  partyBreakdown: Array<{
    partyCode: string;
    partyName: string;
    seats: number;
    voteSharePercent: number | null;
    color: string;
  }>;
  highlights: string;
}

export interface PoliticalReactionItem {
  id: string;
  topicId: string;
  speakerName: string;
  designation: string;
  partyCode: string;
  partyOrOrg: string;
  stanceGroup: 'Government / Ruling' | 'Opposition' | 'Regional Party' | 'Constitutional Institution' | 'Independent Analysis';
  statementType: 'Official Position' | 'Direct Quotation' | 'Paraphrased Statement' | 'News Report of Reaction' | 'Parliamentary Record';
  summary: string;
  publishedAt: string;
  sourceName: string;
  sourceUrl: string;
  relatedMpsno?: number;
  relatedStateId?: string;
  photoUrl?: string | null;
}

export interface TrendingTopicRecord {
  id: string;
  title: string;
  category: 'Parliament' | 'Elections & Rolls' | 'Constitutional & Delimitation' | 'State Politics' | 'Judiciary' | 'Policy';
  neutralSummary: string;
  whyItMatters: string;
  trendScore: number;
  independentSourceCount: number;
  crossStateImportance: string;
  recencyLabel: string;
  lastUpdated: string;
  relatedStateIds: string[];
  relatedBillIds: string[];
  relatedMpsnos: number[];
  officialAnnouncements: Array<{ title: string; authority: string; date: string; url: string }>;
  governmentPosition: string;
  oppositionPosition: string;
  timeline: Array<{ date: string; headline: string; type: 'Official' | 'Parliament' | 'Judiciary' | 'Media' }>;
  articles: CivicNewsItem[];
  reactions: PoliticalReactionItem[];
  historicalContext: Array<{ year: string; title: string; detail: string; linkedElectionId?: string }>;
  sources: Array<{ name: string; url: string }>;
}

export interface ParliamentarySessionRecord {
  id: string;
  name: string;
  year: number;
  status: 'Scheduled / Upcoming' | 'In Session' | 'Concluded';
  commencementDate: string;
  conclusionDate: string;
  plannedSittings: number | null;
  houses: 'Lok Sabha & Rajya Sabha';
  keyAgenda: string[];
  officialBulletinUrl: string;
  sourceName: string;
  lastVerified: string;
}

export interface ParliamentBillRecord {
  id: string;
  billNumber: string | null;
  title: string;
  ministry: string;
  introductionDate: string;
  houseIntroduced: 'Lok Sabha' | 'Rajya Sabha';
  status: 'Introduced' | 'Referred to Committee' | 'Passed by Lok Sabha' | 'Passed by Both Houses' | 'Assented / Act' | 'Pending';
  lokSabhaStatus: string;
  rajyaSabhaStatus: string;
  presidentialAssent: string | null;
  actNumber: string | null;
  keyProvisions: string[];
  officialPdfOrPageUrl: string;
  prsAnalysisUrl: string | null;
  sourceName: string;
  relatedTopicId?: string;
  lastUpdated: string;
}

export interface PoliticalTimelineEvent {
  id: string;
  date: string;
  category: 'National' | 'State' | 'Party' | 'Parliament' | 'Election' | 'Judiciary' | 'Constitutional';
  title: string;
  summary: string;
  stateId: string | null;
  stateName: string;
  authorityOrSource: string;
  sourceUrl: string;
  verificationBadge: 'Official Document' | 'Parliamentary Record' | 'Verified News Wire' | 'Judicial Record';
  linkedElectionId?: string;
  linkedTopicId?: string;
}

export interface SourceIngestionLogRecord {
  id: string;
  sourceName: string;
  sourceUrl: string;
  category: 'Election Authority' | 'Parliament & Legislation' | 'News RSS Wire';
  lastFetchedAt: string;
  status: 'Active' | 'Geofenced / Linked' | 'Delayed';
  recordsIndexed: number;
  note: string;
}


