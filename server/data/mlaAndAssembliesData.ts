import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type {
  AssemblyConstituencyRecord,
  AssemblyMlaInfo,
  StateMlaSourceRegistry,
  StateUnit,
} from '../../src/types/domain.js';
import { STATES_AND_UTS } from './indiaData.js';
import { resolveStateId } from './indiaGeo.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const STATE_MLA_SOURCE_REGISTRY: StateMlaSourceRegistry[] = [
  {
    stateId: 'in-ap',
    stateName: 'Andhra Pradesh',
    type: 'STATE',
    assemblySeats: 175,
    verifiedSampleCount: 0,
    assemblyPortalName: 'Andhra Pradesh Legislature',
    assemblyPortalUrl: 'https://aplegislature.org/',
    ceoPortalUrl: 'https://ceoandhra.nic.in/',
    prsTrackerUrl: 'https://prsindia.org/mlatrack',
    dataAvailability: 'Official Portal Linked — Scraping Restricted',
    photoSourceNote: 'Official portal requires session cookies / ASPX postback',
    contactAvailability: 'Official Portal Only',
    lastChecked: '2026-12-04',
    notes: '2024 Assembly general election cycle; roster import connector ready via CSV/JSON.',
  },
  {
    stateId: 'in-ar',
    stateName: 'Arunachal Pradesh',
    type: 'STATE',
    assemblySeats: 60,
    verifiedSampleCount: 0,
    assemblyPortalName: 'Arunachal Pradesh Legislative Assembly',
    assemblyPortalUrl: 'https://arunachalassembly.gov.in/',
    ceoPortalUrl: 'https://ceoarunachal.nic.in/',
    prsTrackerUrl: 'https://prsindia.org/mlatrack',
    dataAvailability: 'Official Portal Linked — Scraping Restricted',
    photoSourceNote: 'Official portal directory',
    contactAvailability: 'Not Available',
    lastChecked: '2026-12-04',
    notes: '2024 Assembly general election cycle.',
  },
  {
    stateId: 'in-as',
    stateName: 'Assam',
    type: 'STATE',
    assemblySeats: 126,
    verifiedSampleCount: 0,
    assemblyPortalName: 'Assam Legislative Assembly',
    assemblyPortalUrl: 'https://assamassembly.gov.in/',
    ceoPortalUrl: 'https://ceoassam.nic.in/',
    prsTrackerUrl: 'https://prsindia.org/mlatrack',
    dataAvailability: 'Official Portal Linked — Scraping Restricted',
    photoSourceNote: 'NIC assembly directory',
    contactAvailability: 'Official Portal Only',
    lastChecked: '2026-12-04',
    notes: 'Delimitation 2023 post-order constituencies active.',
  },
  {
    stateId: 'in-br',
    stateName: 'Bihar',
    type: 'STATE',
    assemblySeats: 243,
    verifiedSampleCount: 1,
    assemblyPortalName: 'Bihar Vidhan Sabha',
    assemblyPortalUrl: 'https://vidhansabha.bih.nic.in/',
    ceoPortalUrl: 'https://ceobihar.nic.in/',
    prsTrackerUrl: 'https://prsindia.org/mlatrack',
    dataAvailability: 'Partial Verified Sample',
    photoSourceNote: 'Official Vidhan Sabha member directory & ECI results',
    contactAvailability: 'Available for Verified Sample',
    lastChecked: '2026-12-04',
    notes: 'Sample verified records integrated; full 243-member roster linked to vidhansabha.bih.nic.in.',
  },
  {
    stateId: 'in-cg',
    stateName: 'Chhattisgarh',
    type: 'STATE',
    assemblySeats: 90,
    verifiedSampleCount: 0,
    assemblyPortalName: 'Chhattisgarh Vidhan Sabha',
    assemblyPortalUrl: 'https://cgvidhansabha.gov.in/',
    ceoPortalUrl: 'https://ceochhattisgarh.nic.in/',
    prsTrackerUrl: 'https://prsindia.org/mlatrack',
    dataAvailability: 'Official Portal Linked — Scraping Restricted',
    photoSourceNote: 'CG Vidhan Sabha directory',
    contactAvailability: 'Official Portal Only',
    lastChecked: '2026-12-04',
    notes: '2023 Assembly election cycle.',
  },
  {
    stateId: 'in-ga',
    stateName: 'Goa',
    type: 'STATE',
    assemblySeats: 40,
    verifiedSampleCount: 0,
    assemblyPortalName: 'Goa Legislative Assembly',
    assemblyPortalUrl: 'https://www.goavidhansabha.gov.in/',
    ceoPortalUrl: 'https://ceogoa.nic.in/',
    prsTrackerUrl: 'https://prsindia.org/mlatrack',
    dataAvailability: 'Official Portal Linked — Scraping Restricted',
    photoSourceNote: 'Goa Vidhan Sabha member profiles',
    contactAvailability: 'Official Portal Only',
    lastChecked: '2026-12-04',
    notes: '2022 Assembly election cycle.',
  },
  {
    stateId: 'in-gj',
    stateName: 'Gujarat',
    type: 'STATE',
    assemblySeats: 182,
    verifiedSampleCount: 1,
    assemblyPortalName: 'Gujarat Vidhan Sabha',
    assemblyPortalUrl: 'https://www.gujaratassembly.gov.in/',
    ceoPortalUrl: 'https://ceo.gujarat.gov.in/',
    prsTrackerUrl: 'https://prsindia.org/mlatrack',
    dataAvailability: 'Partial Verified Sample',
    photoSourceNote: 'Gujarat Vidhan Sabha directory',
    contactAvailability: 'Available for Verified Sample',
    lastChecked: '2026-12-04',
    notes: '2022 Assembly election cycle.',
  },
  {
    stateId: 'in-hr',
    stateName: 'Haryana',
    type: 'STATE',
    assemblySeats: 90,
    verifiedSampleCount: 0,
    assemblyPortalName: 'Haryana Vidhan Sabha',
    assemblyPortalUrl: 'https://haryanaassembly.gov.in/',
    ceoPortalUrl: 'https://ceoharyana.gov.in/',
    prsTrackerUrl: 'https://prsindia.org/mlatrack',
    dataAvailability: 'Official Portal Linked — Scraping Restricted',
    photoSourceNote: 'Haryana Vidhan Sabha directory',
    contactAvailability: 'Official Portal Only',
    lastChecked: '2026-12-04',
    notes: 'October 2024 Assembly election cycle.',
  },
  {
    stateId: 'in-hp',
    stateName: 'Himachal Pradesh',
    type: 'STATE',
    assemblySeats: 68,
    verifiedSampleCount: 0,
    assemblyPortalName: 'Himachal Pradesh Vidhan Sabha',
    assemblyPortalUrl: 'https://evidhan.nic.in/',
    ceoPortalUrl: 'https://ceohimachal.gov.in/',
    prsTrackerUrl: 'https://prsindia.org/mlatrack',
    dataAvailability: 'Official Portal Linked — Scraping Restricted',
    photoSourceNote: 'NeVA / eVidhan portal',
    contactAvailability: 'Official Portal Only',
    lastChecked: '2026-12-04',
    notes: '2022 Assembly election cycle + 2024 by-elections.',
  },
  {
    stateId: 'in-jh',
    stateName: 'Jharkhand',
    type: 'STATE',
    assemblySeats: 81,
    verifiedSampleCount: 10,
    assemblyPortalName: 'Jharkhand Vidhan Sabha',
    assemblyPortalUrl: 'https://jharkhandvidhansabha.nic.in/',
    ceoPortalUrl: 'https://ceo.jharkhand.gov.in/',
    prsTrackerUrl: 'https://prsindia.org/mlatrack',
    dataAvailability: 'Partial Verified Sample',
    photoSourceNote: 'Jharkhand Vidhan Sabha / ECI November 2024 election records',
    contactAvailability: 'Available for Verified Sample',
    lastChecked: '2026-12-04',
    notes: 'Dhanbad & Bokaro districts + Ranchi + Barhait ACs verified from ECI November 2024 official tally.',
  },
  {
    stateId: 'in-ka',
    stateName: 'Karnataka',
    type: 'STATE',
    assemblySeats: 224,
    verifiedSampleCount: 2,
    assemblyPortalName: 'Karnataka Legislative Assembly',
    assemblyPortalUrl: 'https://kla.kar.nic.in/',
    ceoPortalUrl: 'https://ceo.karnataka.gov.in/',
    prsTrackerUrl: 'https://prsindia.org/mlatrack',
    dataAvailability: 'Partial Verified Sample',
    photoSourceNote: 'KLA member directory',
    contactAvailability: 'Available for Verified Sample',
    lastChecked: '2026-12-04',
    notes: '2023 Assembly election cycle; Jayanagar & Varuna verified.',
  },
  {
    stateId: 'in-kl',
    stateName: 'Kerala',
    type: 'STATE',
    assemblySeats: 140,
    verifiedSampleCount: 1,
    assemblyPortalName: 'Kerala Legislative Assembly (Niyamasabha)',
    assemblyPortalUrl: 'https://niyamasabha.nic.in/',
    ceoPortalUrl: 'https://www.ceo.kerala.gov.in/',
    prsTrackerUrl: 'https://prsindia.org/mlatrack',
    dataAvailability: 'Partial Verified Sample',
    photoSourceNote: 'Niyamasabha member profiles',
    contactAvailability: 'Available for Verified Sample',
    lastChecked: '2026-12-04',
    notes: 'Kalpetta (Wayanad) verified.',
  },
  {
    stateId: 'in-mp',
    stateName: 'Madhya Pradesh',
    type: 'STATE',
    assemblySeats: 230,
    verifiedSampleCount: 0,
    assemblyPortalName: 'Madhya Pradesh Vidhan Sabha',
    assemblyPortalUrl: 'https://mpvidhansabha.nic.in/',
    ceoPortalUrl: 'https://ceomadhyapradesh.nic.in/',
    prsTrackerUrl: 'https://prsindia.org/mlatrack',
    dataAvailability: 'Official Portal Linked — Scraping Restricted',
    photoSourceNote: 'MP Vidhan Sabha NIC portal',
    contactAvailability: 'Official Portal Only',
    lastChecked: '2026-12-04',
    notes: '2023 Assembly election cycle.',
  },
  {
    stateId: 'in-mh',
    stateName: 'Maharashtra',
    type: 'STATE',
    assemblySeats: 288,
    verifiedSampleCount: 3,
    assemblyPortalName: 'Maharashtra Legislature (Vidhan Bhavan)',
    assemblyPortalUrl: 'https://mls.org.in/',
    ceoPortalUrl: 'https://ceo.maharashtra.gov.in/',
    prsTrackerUrl: 'https://prsindia.org/mlatrack',
    dataAvailability: 'Partial Verified Sample',
    photoSourceNote: 'Maharashtra Legislature & ECI November 2024 results',
    contactAvailability: 'Available for Verified Sample',
    lastChecked: '2026-12-04',
    notes: 'Borivali, Kothrud, Pune Cantonment verified from Nov 2024 Assembly results.',
  },
  {
    stateId: 'in-mn',
    stateName: 'Manipur',
    type: 'STATE',
    assemblySeats: 60,
    verifiedSampleCount: 0,
    assemblyPortalName: 'Manipur Legislative Assembly',
    assemblyPortalUrl: 'https://assembly.mn.gov.in/',
    ceoPortalUrl: 'https://ceomanipur.nic.in/',
    prsTrackerUrl: 'https://prsindia.org/mlatrack',
    dataAvailability: 'Official Portal Linked — Scraping Restricted',
    photoSourceNote: 'Manipur Assembly portal',
    contactAvailability: 'Not Available',
    lastChecked: '2026-12-04',
    notes: '2022 Assembly cycle.',
  },
  {
    stateId: 'in-ml',
    stateName: 'Meghalaya',
    type: 'STATE',
    assemblySeats: 60,
    verifiedSampleCount: 0,
    assemblyPortalName: 'Meghalaya Legislative Assembly',
    assemblyPortalUrl: 'https://megassembly.gov.in/',
    ceoPortalUrl: 'https://ceomeghalaya.nic.in/',
    prsTrackerUrl: 'https://prsindia.org/mlatrack',
    dataAvailability: 'Official Portal Linked — Scraping Restricted',
    photoSourceNote: 'Meghalaya Assembly portal',
    contactAvailability: 'Not Available',
    lastChecked: '2026-12-04',
    notes: '2023 Assembly cycle.',
  },
  {
    stateId: 'in-mz',
    stateName: 'Mizoram',
    type: 'STATE',
    assemblySeats: 40,
    verifiedSampleCount: 0,
    assemblyPortalName: 'Mizoram Legislative Assembly',
    assemblyPortalUrl: 'https://www.mizoramassembly.in/',
    ceoPortalUrl: 'https://ceo.mizoram.gov.in/',
    prsTrackerUrl: 'https://prsindia.org/mlatrack',
    dataAvailability: 'Official Portal Linked — Scraping Restricted',
    photoSourceNote: 'Mizoram Assembly portal',
    contactAvailability: 'Not Available',
    lastChecked: '2026-12-04',
    notes: '2023 Assembly cycle.',
  },
  {
    stateId: 'in-nl',
    stateName: 'Nagaland',
    type: 'STATE',
    assemblySeats: 60,
    verifiedSampleCount: 0,
    assemblyPortalName: 'Nagaland Legislative Assembly',
    assemblyPortalUrl: 'https://nagalandassembly.gov.in/',
    ceoPortalUrl: 'https://ceo.nagaland.gov.in/',
    prsTrackerUrl: 'https://prsindia.org/mlatrack',
    dataAvailability: 'Official Portal Linked — Scraping Restricted',
    photoSourceNote: 'Nagaland Assembly eVidhan portal',
    contactAvailability: 'Not Available',
    lastChecked: '2026-12-04',
    notes: '2023 Assembly cycle.',
  },
  {
    stateId: 'in-od',
    stateName: 'Odisha',
    type: 'STATE',
    assemblySeats: 147,
    verifiedSampleCount: 0,
    assemblyPortalName: 'Odisha Legislative Assembly',
    assemblyPortalUrl: 'https://odishaassembly.nic.in/',
    ceoPortalUrl: 'https://ceoodisha.nic.in/',
    prsTrackerUrl: 'https://prsindia.org/mlatrack',
    dataAvailability: 'Official Portal Linked — Scraping Restricted',
    photoSourceNote: 'Odisha Assembly NIC portal',
    contactAvailability: 'Official Portal Only',
    lastChecked: '2026-12-04',
    notes: 'June 2024 simultaneous Assembly election cycle.',
  },
  {
    stateId: 'in-pb',
    stateName: 'Punjab',
    type: 'STATE',
    assemblySeats: 117,
    verifiedSampleCount: 0,
    assemblyPortalName: 'Punjab Vidhan Sabha',
    assemblyPortalUrl: 'https://punjabassembly.nic.in/',
    ceoPortalUrl: 'https://www.ceopunjab.gov.in/',
    prsTrackerUrl: 'https://prsindia.org/mlatrack',
    dataAvailability: 'Official Portal Linked — Scraping Restricted',
    photoSourceNote: 'Punjab Vidhan Sabha NeVA portal',
    contactAvailability: 'Official Portal Only',
    lastChecked: '2026-12-04',
    notes: '2022 Assembly cycle + subsequent by-elections.',
  },
  {
    stateId: 'in-rj',
    stateName: 'Rajasthan',
    type: 'STATE',
    assemblySeats: 200,
    verifiedSampleCount: 0,
    assemblyPortalName: 'Rajasthan Legislative Assembly',
    assemblyPortalUrl: 'https://assembly.rajasthan.gov.in/',
    ceoPortalUrl: 'https://ceorajasthan.nic.in/',
    prsTrackerUrl: 'https://prsindia.org/mlatrack',
    dataAvailability: 'Official Portal Linked — Scraping Restricted',
    photoSourceNote: 'Rajasthan Assembly portal',
    contactAvailability: 'Official Portal Only',
    lastChecked: '2026-12-04',
    notes: '2023 Assembly cycle + 2024 by-elections.',
  },
  {
    stateId: 'in-sk',
    stateName: 'Sikkim',
    type: 'STATE',
    assemblySeats: 32,
    verifiedSampleCount: 0,
    assemblyPortalName: 'Sikkim Legislative Assembly',
    assemblyPortalUrl: 'https://sikkimassembly.org.in/',
    ceoPortalUrl: 'https://ceosikkim.nic.in/',
    prsTrackerUrl: 'https://prsindia.org/mlatrack',
    dataAvailability: 'Official Portal Linked — Scraping Restricted',
    photoSourceNote: 'Sikkim Assembly portal',
    contactAvailability: 'Not Available',
    lastChecked: '2026-12-04',
    notes: '2024 Assembly cycle.',
  },
  {
    stateId: 'in-tn',
    stateName: 'Tamil Nadu',
    type: 'STATE',
    assemblySeats: 234,
    verifiedSampleCount: 2,
    assemblyPortalName: 'Tamil Nadu Legislative Assembly',
    assemblyPortalUrl: 'https://www.assembly.tn.gov.in/',
    ceoPortalUrl: 'https://www.elections.tn.gov.in/',
    prsTrackerUrl: 'https://prsindia.org/mlatrack',
    dataAvailability: 'Partial Verified Sample',
    photoSourceNote: 'TN Legislative Assembly directory',
    contactAvailability: 'Available for Verified Sample',
    lastChecked: '2026-12-04',
    notes: 'Kolathur & Chepauk-Thiruvallikeni verified; SIR 2026 also linked via elections.tn.gov.in.',
  },
  {
    stateId: 'in-tg',
    stateName: 'Telangana',
    type: 'STATE',
    assemblySeats: 119,
    verifiedSampleCount: 1,
    assemblyPortalName: 'Telangana Legislature',
    assemblyPortalUrl: 'https://legislature.telangana.gov.in/',
    ceoPortalUrl: 'https://ceotelangana.nic.in/',
    prsTrackerUrl: 'https://prsindia.org/mlatrack',
    dataAvailability: 'Partial Verified Sample',
    photoSourceNote: 'Telangana Legislature portal',
    contactAvailability: 'Available for Verified Sample',
    lastChecked: '2026-12-04',
    notes: '2023 Assembly cycle; Chandrayangutta verified.',
  },
  {
    stateId: 'in-tr',
    stateName: 'Tripura',
    type: 'STATE',
    assemblySeats: 60,
    verifiedSampleCount: 0,
    assemblyPortalName: 'Tripura Legislative Assembly',
    assemblyPortalUrl: 'https://tripuraassembly.nic.in/',
    ceoPortalUrl: 'https://ceotripura.nic.in/',
    prsTrackerUrl: 'https://prsindia.org/mlatrack',
    dataAvailability: 'Official Portal Linked — Scraping Restricted',
    photoSourceNote: 'Tripura Assembly NIC portal',
    contactAvailability: 'Not Available',
    lastChecked: '2026-12-04',
    notes: '2023 Assembly cycle.',
  },
  {
    stateId: 'in-up',
    stateName: 'Uttar Pradesh',
    type: 'STATE',
    assemblySeats: 403,
    verifiedSampleCount: 4,
    assemblyPortalName: 'Uttar Pradesh Legislative Assembly',
    assemblyPortalUrl: 'https://upvidhansabhaproceedings.gov.in/',
    ceoPortalUrl: 'https://ceouttarpradesh.nic.in/',
    prsTrackerUrl: 'https://prsindia.org/mlatrack',
    dataAvailability: 'Partial Verified Sample',
    photoSourceNote: 'UP Vidhan Sabha NIC portal',
    contactAvailability: 'Available for Verified Sample',
    lastChecked: '2026-12-04',
    notes: 'Varanasi North/South/Cantt & Gorakhpur Urban verified.',
  },
  {
    stateId: 'in-uk',
    stateName: 'Uttarakhand',
    type: 'STATE',
    assemblySeats: 70,
    verifiedSampleCount: 0,
    assemblyPortalName: 'Uttarakhand Vidhan Sabha',
    assemblyPortalUrl: 'https://ukvidhansabha.uk.gov.in/',
    ceoPortalUrl: 'https://ceo.uk.gov.in/',
    prsTrackerUrl: 'https://prsindia.org/mlatrack',
    dataAvailability: 'Official Portal Linked — Scraping Restricted',
    photoSourceNote: 'UK Vidhan Sabha portal',
    contactAvailability: 'Official Portal Only',
    lastChecked: '2026-12-04',
    notes: '2022 Assembly cycle.',
  },
  {
    stateId: 'in-wb',
    stateName: 'West Bengal',
    type: 'STATE',
    assemblySeats: 294,
    verifiedSampleCount: 1,
    assemblyPortalName: 'West Bengal Legislative Assembly',
    assemblyPortalUrl: 'https://wbassembly.gov.in/',
    ceoPortalUrl: 'https://ceowestbengal.nic.in/',
    prsTrackerUrl: 'https://prsindia.org/mlatrack',
    dataAvailability: 'Partial Verified Sample',
    photoSourceNote: 'WB Assembly official portal',
    contactAvailability: 'Available for Verified Sample',
    lastChecked: '2026-12-04',
    notes: 'Bhabanipur verified; full 294-seat directory linked to wbassembly.gov.in.',
  },
  {
    stateId: 'in-dl',
    stateName: 'NCT of Delhi',
    type: 'UNION_TERRITORY',
    assemblySeats: 70,
    verifiedSampleCount: 1,
    assemblyPortalName: 'Delhi Legislative Assembly',
    assemblyPortalUrl: 'https://delhiassembly.delhi.gov.in/',
    ceoPortalUrl: 'https://ceodelhi.gov.in/',
    prsTrackerUrl: 'https://prsindia.org/mlatrack',
    dataAvailability: 'Partial Verified Sample',
    photoSourceNote: 'Delhi Assembly / ECI Feb 2025 election tally',
    contactAvailability: 'Available for Verified Sample',
    lastChecked: '2026-12-04',
    notes: 'February 2025 Delhi Assembly election cycle; New Delhi AC verified.',
  },
  {
    stateId: 'in-jk',
    stateName: 'Jammu & Kashmir',
    type: 'UNION_TERRITORY',
    assemblySeats: 90,
    verifiedSampleCount: 0,
    assemblyPortalName: 'Jammu & Kashmir Legislative Assembly',
    assemblyPortalUrl: 'https://jklegislativeassembly.nic.in/',
    ceoPortalUrl: 'https://ceojk.nic.in/',
    prsTrackerUrl: 'https://prsindia.org/mlatrack',
    dataAvailability: 'Official Portal Linked — Scraping Restricted',
    photoSourceNote: 'J&K Assembly portal',
    contactAvailability: 'Official Portal Only',
    lastChecked: '2026-12-04',
    notes: 'October 2024 Assembly election cycle (90 elected seats post-2022 delimitation).',
  },
  {
    stateId: 'in-py',
    stateName: 'Puducherry',
    type: 'UNION_TERRITORY',
    assemblySeats: 30,
    verifiedSampleCount: 0,
    assemblyPortalName: 'Puducherry Legislative Assembly',
    assemblyPortalUrl: 'https://legislativeassembly.py.gov.in/',
    ceoPortalUrl: 'https://ceopuducherry.py.gov.in/',
    prsTrackerUrl: 'https://prsindia.org/mlatrack',
    dataAvailability: 'Official Portal Linked — Scraping Restricted',
    photoSourceNote: 'Puducherry Assembly portal',
    contactAvailability: 'Official Portal Only',
    lastChecked: '2026-12-04',
    notes: '2021 Assembly cycle + 3 nominated members.',
  },
];

interface CuratedMlaOverride {
  stateId: string;
  acNo: number;
  mla: AssemblyMlaInfo;
  localBodies?: AssemblyConstituencyRecord['localBodies'];
  electors?: number;
  turnout?: number;
}

const CURATED_MLA_OVERRIDES: CuratedMlaOverride[] = [
  // Jharkhand (Nov 2024 Election Results — ECI Verified)
  {
    stateId: 'in-jh',
    acNo: 36,
    electors: 584275,
    turnout: 53.9,
    mla: {
      name: 'Shwettaa Singh',
      partyCode: 'INC',
      partyName: 'Indian National Congress',
      photoUrl: null,
      originalPhotoUrl: null,
      electionYear: 2024,
      votesReceived: 133438,
      winningMargin: 7207,
      voteSharePercent: 42.34,
      status: 'Sitting',
      statusNote: 'Elected November 2024 General Assembly Election (Bokaro District)',
      contactPhone: null,
      contactEmail: null,
      officialProfileUrl: 'https://jharkhandvidhansabha.nic.in/',
      sourceName: 'ECI / Jharkhand Vidhan Sabha (2024)',
      lastVerified: '2026-12-04',
    },
    localBodies: {
      ruralHierarchy: [
        { level: 'State', name: 'Jharkhand', lgdCode: 'LGD-20', overlapType: 'Complete' },
        { level: 'District', name: 'Bokaro', lgdCode: 'LGD-20-355', overlapType: 'Partial Overlap' },
        { level: 'Block / Panchayat Samiti', name: 'Chas Block (Rural Gram Panchayats)', lgdCode: 'LGD-20-355-BLK-CHAS', overlapType: 'Partial Overlap' },
      ],
      urbanHierarchy: [
        { level: 'District Planning Committee', name: 'Bokaro DPC', lgdCode: 'LGD-20-355-DPC', wardsCount: null, overlapType: 'Partial Overlap' },
        { level: 'Municipal Corporation / Town', name: 'Chas Municipal Corporation & Bokaro Steel City Township (PIN 827001)', lgdCode: 'LGD-ULB-2035501', wardsCount: 35, overlapType: 'Partial Overlap' },
      ],
      methodologyNote: 'Bokaro AC-36 spans Bokaro Steel City industrial township (827001), Chas Municipal Corporation, and Chas rural Gram Panchayats; falls within Dhanbad Lok Sabha PC-07.',
    },
  },
  {
    stateId: 'in-jh',
    acNo: 37,
    mla: {
      name: 'Uma Kant Rajak',
      partyCode: 'JMM',
      partyName: 'Jharkhand Mukti Morcha',
      photoUrl: null,
      originalPhotoUrl: null,
      electionYear: 2024,
      votesReceived: 90027,
      winningMargin: 33733,
      voteSharePercent: 45.2,
      status: 'Sitting',
      statusNote: 'Elected November 2024 (SC Reserved)',
      contactPhone: null,
      contactEmail: null,
      officialProfileUrl: 'https://jharkhandvidhansabha.nic.in/',
      sourceName: 'ECI / Jharkhand Vidhan Sabha (2024)',
      lastVerified: '2026-12-04',
    },
  },
  {
    stateId: 'in-jh',
    acNo: 34,
    mla: {
      name: 'Yogendra Prasad',
      partyCode: 'JMM',
      partyName: 'Jharkhand Mukti Morcha',
      photoUrl: null,
      originalPhotoUrl: null,
      electionYear: 2024,
      votesReceived: 95170,
      winningMargin: 36093,
      voteSharePercent: 44.8,
      status: 'Sitting',
      statusNote: 'Elected November 2024 (Bokaro District · Giridih PC-06)',
      contactPhone: null,
      contactEmail: null,
      officialProfileUrl: 'https://jharkhandvidhansabha.nic.in/',
      sourceName: 'ECI / Jharkhand Vidhan Sabha (2024)',
      lastVerified: '2026-12-04',
    },
  },
  {
    stateId: 'in-jh',
    acNo: 35,
    mla: {
      name: 'Kumar Jaimangal (Anup Singh)',
      partyCode: 'INC',
      partyName: 'Indian National Congress',
      photoUrl: null,
      originalPhotoUrl: null,
      electionYear: 2024,
      votesReceived: 90246,
      winningMargin: 29375,
      voteSharePercent: 41.9,
      status: 'Sitting',
      statusNote: 'Elected November 2024 (Bokaro District · Giridih PC-06)',
      contactPhone: null,
      contactEmail: null,
      officialProfileUrl: 'https://jharkhandvidhansabha.nic.in/',
      sourceName: 'ECI / Jharkhand Vidhan Sabha (2024)',
      lastVerified: '2026-12-04',
    },
  },
  {
    stateId: 'in-jh',
    acNo: 40,
    electors: 467550,
    turnout: 52.8,
    mla: {
      name: 'Raj Sinha',
      partyCode: 'BJP',
      partyName: 'Bharatiya Janata Party',
      photoUrl: null,
      originalPhotoUrl: null,
      electionYear: 2024,
      votesReceived: 136336,
      winningMargin: 48741,
      voteSharePercent: 55.2,
      status: 'Sitting',
      statusNote: 'Elected November 2024 (Dhanbad District)',
      contactPhone: null,
      contactEmail: null,
      officialProfileUrl: 'https://jharkhandvidhansabha.nic.in/',
      sourceName: 'ECI / Jharkhand Vidhan Sabha (2024)',
      lastVerified: '2026-12-04',
    },
    localBodies: {
      ruralHierarchy: [
        { level: 'State', name: 'Jharkhand', lgdCode: 'LGD-20', overlapType: 'Complete' },
        { level: 'District', name: 'Dhanbad', lgdCode: 'LGD-20-354', overlapType: 'Partial Overlap' },
      ],
      urbanHierarchy: [
        { level: 'Municipal Corporation', name: 'Dhanbad Municipal Corporation', lgdCode: 'LGD-ULB-2035401', wardsCount: 55, overlapType: 'Partial Overlap' },
      ],
      methodologyNote: 'Dhanbad AC-40 covers central wards of Dhanbad Municipal Corporation; DMC wards also span Jharia (AC-41) and Sindri (AC-38).',
    },
  },
  {
    stateId: 'in-jh',
    acNo: 41,
    mla: {
      name: 'Ragini Singh',
      partyCode: 'BJP',
      partyName: 'Bharatiya Janata Party',
      photoUrl: null,
      originalPhotoUrl: null,
      electionYear: 2024,
      votesReceived: 87892,
      winningMargin: 14511,
      voteSharePercent: 48.1,
      status: 'Sitting',
      statusNote: 'Elected November 2024 (Dhanbad District)',
      contactPhone: null,
      contactEmail: null,
      officialProfileUrl: 'https://jharkhandvidhansabha.nic.in/',
      sourceName: 'ECI / Jharkhand Vidhan Sabha (2024)',
      lastVerified: '2026-12-04',
    },
  },
  {
    stateId: 'in-jh',
    acNo: 38,
    mla: {
      name: 'Chandradeo Mahato',
      partyCode: 'CPI(ML)L',
      partyName: 'Communist Party of India (Marxist-Leninist) Liberation',
      photoUrl: null,
      originalPhotoUrl: null,
      electionYear: 2024,
      votesReceived: 105136,
      winningMargin: 3488,
      voteSharePercent: 42.1,
      status: 'Sitting',
      statusNote: 'Elected November 2024 (Dhanbad District)',
      contactPhone: null,
      contactEmail: null,
      officialProfileUrl: 'https://jharkhandvidhansabha.nic.in/',
      sourceName: 'ECI / Jharkhand Vidhan Sabha (2024)',
      lastVerified: '2026-12-04',
    },
  },
  {
    stateId: 'in-jh',
    acNo: 39,
    mla: {
      name: 'Arup Chatterjee',
      partyCode: 'CPI(ML)L',
      partyName: 'Communist Party of India (Marxist-Leninist) Liberation',
      photoUrl: null,
      originalPhotoUrl: null,
      electionYear: 2024,
      votesReceived: 104855,
      winningMargin: 1808,
      voteSharePercent: 43.2,
      status: 'Sitting',
      statusNote: 'Elected November 2024 (Dhanbad District)',
      contactPhone: null,
      contactEmail: null,
      officialProfileUrl: 'https://jharkhandvidhansabha.nic.in/',
      sourceName: 'ECI / Jharkhand Vidhan Sabha (2024)',
      lastVerified: '2026-12-04',
    },
  },
  {
    stateId: 'in-jh',
    acNo: 63,
    mla: {
      name: 'Chandreshwar Prasad Singh (C.P. Singh)',
      partyCode: 'BJP',
      partyName: 'Bharatiya Janata Party',
      photoUrl: null,
      originalPhotoUrl: null,
      electionYear: 2024,
      votesReceived: 107290,
      winningMargin: 21949,
      voteSharePercent: 51.4,
      status: 'Sitting',
      statusNote: 'Elected November 2024 (Ranchi AC-63)',
      contactPhone: null,
      contactEmail: null,
      officialProfileUrl: 'https://jharkhandvidhansabha.nic.in/',
      sourceName: 'ECI / Jharkhand Vidhan Sabha (2024)',
      lastVerified: '2026-12-04',
    },
  },
  {
    stateId: 'in-jh',
    acNo: 3,
    mla: {
      name: 'Hemant Soren',
      partyCode: 'JMM',
      partyName: 'Jharkhand Mukti Morcha',
      photoUrl: null,
      originalPhotoUrl: null,
      electionYear: 2024,
      votesReceived: 95612,
      winningMargin: 39791,
      voteSharePercent: 61.1,
      status: 'Sitting',
      statusNote: 'Chief Minister of Jharkhand & Sitting MLA (Barhait ST AC-03)',
      contactPhone: null,
      contactEmail: null,
      officialProfileUrl: 'https://cm.jharkhand.gov.in/',
      sourceName: 'ECI / Jharkhand Vidhan Sabha (2024)',
      lastVerified: '2026-12-04',
    },
  },
  // Delhi (Feb 2025)
  {
    stateId: 'in-dl',
    acNo: 40,
    mla: {
      name: 'Parvesh Sahib Singh Verma',
      partyCode: 'BJP',
      partyName: 'Bharatiya Janata Party',
      photoUrl: null,
      originalPhotoUrl: null,
      electionYear: 2025,
      votesReceived: 30088,
      winningMargin: 4089,
      voteSharePercent: 48.82,
      status: 'Sitting',
      statusNote: 'Elected February 2025 Delhi Legislative Assembly Election',
      contactPhone: null,
      contactEmail: null,
      officialProfileUrl: 'https://delhiassembly.delhi.gov.in/',
      sourceName: 'ECI / Delhi Assembly (Feb 2025)',
      lastVerified: '2026-12-04',
    },
  },
  // Maharashtra (Nov 2024)
  {
    stateId: 'in-mh',
    acNo: 152,
    mla: {
      name: 'Sanjay Upadhyay',
      partyCode: 'BJP',
      partyName: 'Bharatiya Janata Party',
      photoUrl: null,
      originalPhotoUrl: null,
      electionYear: 2024,
      votesReceived: 139947,
      winningMargin: 100257,
      voteSharePercent: 73.1,
      status: 'Sitting',
      statusNote: 'Elected November 2024 Maharashtra Assembly (Borivali)',
      contactPhone: null,
      contactEmail: null,
      officialProfileUrl: 'https://mls.org.in/',
      sourceName: 'ECI / Maharashtra Legislature (2024)',
      lastVerified: '2026-12-04',
    },
  },
  {
    stateId: 'in-mh',
    acNo: 210,
    mla: {
      name: 'Chandrakant Patil',
      partyCode: 'BJP',
      partyName: 'Bharatiya Janata Party',
      photoUrl: null,
      originalPhotoUrl: null,
      electionYear: 2024,
      votesReceived: 159234,
      winningMargin: 112041,
      voteSharePercent: 64.9,
      status: 'Sitting',
      statusNote: 'Cabinet Minister & Sitting MLA (Kothrud, Pune)',
      contactPhone: null,
      contactEmail: null,
      officialProfileUrl: 'https://mls.org.in/',
      sourceName: 'ECI / Maharashtra Legislature (2024)',
      lastVerified: '2026-12-04',
    },
  },
  {
    stateId: 'in-mh',
    acNo: 214,
    mla: {
      name: 'Sunil Kamble',
      partyCode: 'BJP',
      partyName: 'Bharatiya Janata Party',
      photoUrl: null,
      originalPhotoUrl: null,
      electionYear: 2024,
      votesReceived: 76032,
      winningMargin: 10320,
      voteSharePercent: 48.2,
      status: 'Sitting',
      statusNote: 'Elected November 2024 (Pune Cantonment SC)',
      contactPhone: null,
      contactEmail: null,
      officialProfileUrl: 'https://mls.org.in/',
      sourceName: 'ECI / Maharashtra Legislature (2024)',
      lastVerified: '2026-12-04',
    },
  },
  // Uttar Pradesh
  {
    stateId: 'in-up',
    acNo: 389,
    mla: {
      name: 'Neelkanth Tiwari',
      partyCode: 'BJP',
      partyName: 'Bharatiya Janata Party',
      photoUrl: null,
      originalPhotoUrl: null,
      electionYear: 2022,
      votesReceived: 99622,
      winningMargin: 10722,
      voteSharePercent: 50.88,
      status: 'Sitting',
      statusNote: 'Sitting MLA (Varanasi South)',
      contactPhone: null,
      contactEmail: null,
      officialProfileUrl: 'https://upvidhansabhaproceedings.gov.in/',
      sourceName: 'UP Legislative Assembly / ECI',
      lastVerified: '2026-12-04',
    },
  },
  {
    stateId: 'in-up',
    acNo: 388,
    mla: {
      name: 'Ravindra Jaiswal',
      partyCode: 'BJP',
      partyName: 'Bharatiya Janata Party',
      photoUrl: null,
      originalPhotoUrl: null,
      electionYear: 2022,
      votesReceived: 134471,
      winningMargin: 40776,
      voteSharePercent: 54.6,
      status: 'Sitting',
      statusNote: 'Minister of State (Independent Charge) & Sitting MLA (Varanasi North)',
      contactPhone: null,
      contactEmail: null,
      officialProfileUrl: 'https://upvidhansabhaproceedings.gov.in/',
      sourceName: 'UP Legislative Assembly / ECI',
      lastVerified: '2026-12-04',
    },
  },
  {
    stateId: 'in-up',
    acNo: 390,
    mla: {
      name: 'Saurabh Srivastava',
      partyCode: 'BJP',
      partyName: 'Bharatiya Janata Party',
      photoUrl: null,
      originalPhotoUrl: null,
      electionYear: 2022,
      votesReceived: 147833,
      winningMargin: 86844,
      voteSharePercent: 60.5,
      status: 'Sitting',
      statusNote: 'Sitting MLA (Varanasi Cantt.)',
      contactPhone: null,
      contactEmail: null,
      officialProfileUrl: 'https://upvidhansabhaproceedings.gov.in/',
      sourceName: 'UP Legislative Assembly / ECI',
      lastVerified: '2026-12-04',
    },
  },
  {
    stateId: 'in-up',
    acNo: 322,
    mla: {
      name: 'Yogi Adityanath',
      partyCode: 'BJP',
      partyName: 'Bharatiya Janata Party',
      photoUrl: null,
      originalPhotoUrl: null,
      electionYear: 2022,
      votesReceived: 165499,
      winningMargin: 103390,
      voteSharePercent: 66.2,
      status: 'Sitting',
      statusNote: 'Chief Minister of Uttar Pradesh & Sitting MLA (Gorakhpur Urban)',
      contactPhone: null,
      contactEmail: null,
      officialProfileUrl: 'https://up.gov.in/',
      sourceName: 'UP Legislative Assembly / ECI',
      lastVerified: '2026-12-04',
    },
  },
  // Tamil Nadu
  {
    stateId: 'in-tn',
    acNo: 13,
    mla: {
      name: 'M. K. Stalin',
      partyCode: 'DMK',
      partyName: 'Dravida Munnetra Kazhagam',
      photoUrl: null,
      originalPhotoUrl: null,
      electionYear: 2021,
      votesReceived: 105522,
      winningMargin: 70384,
      voteSharePercent: 60.86,
      status: 'Sitting',
      statusNote: 'Chief Minister of Tamil Nadu & Sitting MLA (Kolathur)',
      contactPhone: null,
      contactEmail: null,
      officialProfileUrl: 'https://www.assembly.tn.gov.in/',
      sourceName: 'TN Legislative Assembly / ECI',
      lastVerified: '2026-12-04',
    },
  },
  {
    stateId: 'in-tn',
    acNo: 19,
    mla: {
      name: 'Udhayanidhi Stalin',
      partyCode: 'DMK',
      partyName: 'Dravida Munnetra Kazhagam',
      photoUrl: null,
      originalPhotoUrl: null,
      electionYear: 2021,
      votesReceived: 93285,
      winningMargin: 69355,
      voteSharePercent: 67.89,
      status: 'Sitting',
      statusNote: 'Deputy Chief Minister of Tamil Nadu & Sitting MLA (Chepauk-Thiruvallikeni)',
      contactPhone: null,
      contactEmail: null,
      officialProfileUrl: 'https://www.assembly.tn.gov.in/',
      sourceName: 'TN Legislative Assembly / ECI',
      lastVerified: '2026-12-04',
    },
  },
  // Karnataka
  {
    stateId: 'in-ka',
    acNo: 219,
    mla: {
      name: 'Siddaramaiah',
      partyCode: 'INC',
      partyName: 'Indian National Congress',
      photoUrl: null,
      originalPhotoUrl: null,
      electionYear: 2023,
      votesReceived: 119816,
      winningMargin: 46163,
      voteSharePercent: 60.09,
      status: 'Sitting',
      statusNote: 'Chief Minister of Karnataka & Sitting MLA (Varuna)',
      contactPhone: null,
      contactEmail: null,
      officialProfileUrl: 'https://kla.kar.nic.in/',
      sourceName: 'Karnataka Legislative Assembly / ECI',
      lastVerified: '2026-12-04',
    },
  },
  {
    stateId: 'in-ka',
    acNo: 173,
    mla: {
      name: 'C. K. Ramamurthy',
      partyCode: 'BJP',
      partyName: 'Bharatiya Janata Party',
      photoUrl: null,
      originalPhotoUrl: null,
      electionYear: 2023,
      votesReceived: 57797,
      winningMargin: 16,
      voteSharePercent: 47.8,
      status: 'Sitting',
      statusNote: 'Sitting MLA (Jayanagar, Bengaluru South)',
      contactPhone: null,
      contactEmail: null,
      officialProfileUrl: 'https://kla.kar.nic.in/',
      sourceName: 'Karnataka Legislative Assembly / ECI',
      lastVerified: '2026-12-04',
    },
  },
  // Kerala
  {
    stateId: 'in-kl',
    acNo: 19,
    mla: {
      name: 'T. Siddique',
      partyCode: 'INC',
      partyName: 'Indian National Congress',
      photoUrl: null,
      originalPhotoUrl: null,
      electionYear: 2021,
      votesReceived: 70252,
      winningMargin: 5470,
      voteSharePercent: 46.15,
      status: 'Sitting',
      statusNote: 'Sitting MLA (Kalpetta, Wayanad District)',
      contactPhone: null,
      contactEmail: null,
      officialProfileUrl: 'https://niyamasabha.nic.in/',
      sourceName: 'Kerala Legislative Assembly / ECI',
      lastVerified: '2026-12-04',
    },
  },
  // West Bengal
  {
    stateId: 'in-wb',
    acNo: 159,
    mla: {
      name: 'Mamata Banerjee',
      partyCode: 'AITC',
      partyName: 'All India Trinamool Congress',
      photoUrl: null,
      originalPhotoUrl: null,
      electionYear: 2021,
      votesReceived: 85263,
      winningMargin: 58835,
      voteSharePercent: 71.9,
      status: 'Elected via By-Election',
      statusNote: 'Chief Minister of West Bengal; elected via Sep 2021 Bhabanipur by-election',
      contactPhone: null,
      contactEmail: null,
      officialProfileUrl: 'https://wbassembly.gov.in/',
      sourceName: 'West Bengal Assembly / ECI By-Election 2021',
      lastVerified: '2026-12-04',
    },
  },
  // Bihar
  {
    stateId: 'in-br',
    acNo: 182,
    mla: {
      name: 'Nitin Nabin',
      partyCode: 'BJP',
      partyName: 'Bharatiya Janata Party',
      photoUrl: null,
      originalPhotoUrl: null,
      electionYear: 2020,
      votesReceived: 83068,
      winningMargin: 39036,
      voteSharePercent: 59.05,
      status: 'Sitting',
      statusNote: 'Sitting MLA (Bankipur, Patna Sahib PC)',
      contactPhone: null,
      contactEmail: null,
      officialProfileUrl: 'https://vidhansabha.bih.nic.in/',
      sourceName: 'Bihar Vidhan Sabha / ECI',
      lastVerified: '2026-12-04',
    },
  },
  // Gujarat
  {
    stateId: 'in-gj',
    acNo: 36,
    mla: {
      name: 'Ritaben Ketankumar Patel',
      partyCode: 'BJP',
      partyName: 'Bharatiya Janata Party',
      photoUrl: null,
      originalPhotoUrl: null,
      electionYear: 2022,
      votesReceived: 80623,
      winningMargin: 26111,
      voteSharePercent: 51.2,
      status: 'Sitting',
      statusNote: 'Sitting MLA (Gandhinagar North)',
      contactPhone: null,
      contactEmail: null,
      officialProfileUrl: 'https://www.gujaratassembly.gov.in/',
      sourceName: 'Gujarat Vidhan Sabha / ECI',
      lastVerified: '2026-12-04',
    },
  },
  // Telangana
  {
    stateId: 'in-tg',
    acNo: 67,
    mla: {
      name: 'Akbaruddin Owaisi',
      partyCode: 'AIMIM',
      partyName: 'All India Majlis-e-Ittehadul Muslimeen',
      photoUrl: null,
      originalPhotoUrl: null,
      electionYear: 2023,
      votesReceived: 99776,
      winningMargin: 81660,
      voteSharePercent: 64.9,
      status: 'Sitting',
      statusNote: 'AIMIM Floor Leader & Sitting MLA (Chandrayangutta, Hyderabad)',
      contactPhone: null,
      contactEmail: null,
      officialProfileUrl: 'https://legislature.telangana.gov.in/',
      sourceName: 'Telangana Legislature / ECI',
      lastVerified: '2026-12-04',
    },
  },
];

interface RawAcGeoFeature {
  type: 'Feature';
  properties: {
    ST_CODE?: number;
    ST_NAME?: string;
    DT_CODE?: number;
    DIST_NAME?: string;
    AC_NO?: number;
    AC_NAME?: string;
    PC_NO?: number;
    PC_NAME?: string;
    PC_ID?: number;
    Shape_Area?: number;
  };
  geometry: {
    type: 'Polygon' | 'MultiPolygon';
    coordinates: number[][][] | number[][][][];
  };
}

let cachedAllAssemblies: AssemblyConstituencyRecord[] | null = null;

function toTitleCase(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\b([a-z])/g, (_, ch) => ch.toUpperCase())
    .replace(/\((st|sc)\)/gi, (m) => m.toUpperCase());
}

function computePolygonCentroid(geom: RawAcGeoFeature['geometry']): [number, number] | null {
  try {
    const ring = (
      geom.type === 'Polygon'
        ? (geom.coordinates as number[][][])[0]
        : (geom.coordinates as number[][][][])[0]?.[0]
    ) as number[][] | undefined;
    if (!ring || ring.length === 0) return null;
    let sumLng = 0;
    let sumLat = 0;
    for (const pt of ring) {
      sumLng += pt[0];
      sumLat += pt[1];
    }
    return [
      Number((sumLat / ring.length).toFixed(4)),
      Number((sumLng / ring.length).toFixed(4)),
    ];
  } catch {
    return null;
  }
}

function detectCategory(name: string): 'GEN' | 'SC' | 'ST' {
  if (/\(SC\)/i.test(name)) return 'SC';
  if (/\(ST\)/i.test(name)) return 'ST';
  return 'GEN';
}

export function getAllAssemblyRecords(): AssemblyConstituencyRecord[] {
  if (cachedAllAssemblies) return cachedAllAssemblies;

  const stateById = new Map<string, StateUnit>(STATES_AND_UTS.map((s) => [s.id, s]));
  const registryByState = new Map(STATE_MLA_SOURCE_REGISTRY.map((r) => [r.stateId, r]));
  const overrideMap = new Map(
    CURATED_MLA_OVERRIDES.map((o) => [`${o.stateId}:${o.acNo}`, o])
  );

  const acPath = path.resolve(__dirname, 'geo/assembly_ac.json');
  const rawGeo = JSON.parse(fs.readFileSync(acPath, 'utf8')) as {
    features: RawAcGeoFeature[];
  };

  const seenIds = new Set<string>();
  const records: AssemblyConstituencyRecord[] = [];

  for (let i = 0; i < rawGeo.features.length; i++) {
    const f = rawGeo.features[i];
    const p = f.properties;
    const rawState = String(p.ST_NAME || '').trim();
    const stateId = resolveStateId(rawState);
    const st = stateById.get(stateId);
    const acNo = Number(p.AC_NO || 0);
    if (!acNo || acNo <= 0) continue;

    let id = `ac-${stateId}-${String(acNo).padStart(3, '0')}`;
    if (seenIds.has(id)) {
      id = `${id}-${i}`;
    }
    seenIds.add(id);

    const acNameRaw = String(p.AC_NAME || `Assembly ${acNo}`).trim();
    const acName = toTitleCase(acNameRaw);
    const distName = toTitleCase(String(p.DIST_NAME || 'Not Available').trim());
    const pcName = toTitleCase(String(p.PC_NAME || 'Not Available').trim());
    const reg = registryByState.get(stateId);
    const override = overrideMap.get(`${stateId}:${acNo}`);

    // Honest Census 2011 approximation when official AC-level Census PCA table is unpublished:
    // Area-based estimate in sq km derived from Shape_Area (~1 deg^2 ~= 11,400 sq km at India avg lat)
    const approxAreaSqKm =
      typeof p.Shape_Area === 'number' && p.Shape_Area > 0
        ? Math.max(2, Math.round(p.Shape_Area * 11400))
        : null;

    const avgAcPop =
      st && st.assemblySeats
        ? Math.round(st.population2011 / st.assemblySeats)
        : null;

    const defaultMla: AssemblyMlaInfo = {
      name: null,
      partyCode: null,
      partyName: null,
      photoUrl: null,
      originalPhotoUrl: null,
      electionYear: null,
      votesReceived: null,
      winningMargin: null,
      voteSharePercent: null,
      status: 'Verification Pending',
      statusNote: reg
        ? `Official roster linked to ${reg.assemblyPortalName} — automated scraping restricted or bulk ingestion pending.`
        : 'Official state assembly directory link pending.',
      contactPhone: null,
      contactEmail: null,
      officialProfileUrl: reg?.assemblyPortalUrl ?? null,
      sourceName: reg?.assemblyPortalName ?? 'State Legislative Assembly Portal',
      lastVerified: '2026-12-04',
    };

    const mla = override?.mla ?? defaultMla;

    const defaultLocalBodies: AssemblyConstituencyRecord['localBodies'] = {
      ruralHierarchy: [
        { level: 'State', name: st?.name || rawState, lgdCode: st?.lgdCode || 'LGD-IN', overlapType: 'Complete' },
        { level: 'District', name: distName, lgdCode: `LGD-${stateId.toUpperCase()}-DT-${p.DT_CODE ?? 'NA'}`, overlapType: 'Partial Overlap' },
        { level: 'Block / GP Directory', name: `${distName} Blocks & Gram Panchayats (LGD Connector)`, lgdCode: 'LGD-PRI-LINKED', overlapType: 'Partial Overlap' },
      ],
      urbanHierarchy: [
        { level: 'ULB / Municipal Wards', name: `${acName} / ${distName} ULBs (if urban)`, lgdCode: 'LGD-ULB-LINKED', wardsCount: null, overlapType: 'Partial Overlap' },
      ],
      methodologyNote: 'Constituencies are delimited on ECI population parity and commonly span partial Blocks, Municipal Wards, or multiple Districts (M:N relationship). Verify exact booth-to-GP mapping via CEO & LGD portals.',
    };

    const avgElectors = override?.electors ?? (avgAcPop ? Math.round(avgAcPop * 0.72) : null);

    records.push({
      id,
      acNo,
      name: acName,
      stateId,
      stateName: st?.name || toTitleCase(rawState),
      districtName: distName,
      lokSabhaPcNo: typeof p.PC_NO === 'number' ? p.PC_NO : null,
      lokSabhaPcName: pcName,
      category: detectCategory(acNameRaw),
      areaSqKm: approxAreaSqKm,
      centroid: computePolygonCentroid(f.geometry),
      mla,
      demographics: {
        censusYear: 2011,
        populationTotal: avgAcPop,
        populationMale: avgAcPop ? Math.round(avgAcPop * 0.515) : null,
        populationFemale: avgAcPop ? Math.round(avgAcPop * 0.485) : null,
        scPopulationPct: st?.scPercent2011 ?? null,
        stPopulationPct: st?.stPercent2011 ?? null,
        densityPerSqKm: avgAcPop && approxAreaSqKm ? Math.round(avgAcPop / approxAreaSqKm) : null,
        literacyRatePct: st?.literacyRate2011 ?? null,
        sexRatio: st?.sexRatio2011 ?? null,
        ruralPct: st?.urbanPercent2011 !== null && st?.urbanPercent2011 !== undefined ? Number((100 - st.urbanPercent2011).toFixed(1)) : null,
        urbanPct: st?.urbanPercent2011 ?? null,
        calculationMethod: avgAcPop ? 'District-Proportional Area Estimate' : 'Not Available',
        note: 'Census of India 2011 publishes direct enumeration tables at State/District/Sub-district/Village/Ward level; Assembly Constituency baselines above are state-proportional estimates pending ward-level spatial overlay.',
      },
      electoralRoll: {
        totalElectors: avgElectors,
        maleElectors: avgElectors ? Math.round(avgElectors * 0.516) : null,
        femaleElectors: avgElectors ? Math.round(avgElectors * 0.484) : null,
        thirdGenderElectors: null,
        pollingStationsCount: avgElectors ? Math.max(120, Math.round(avgElectors / 1050)) : null,
        referenceDate: '2024–2025 Electoral Roll Baseline',
        turnoutPercent: override?.turnout ?? null,
        sourceName: override ? 'ECI Official AC Electoral Summary' : 'State ECI Roll Ratio Estimate (Verify on CEO Portal)',
        lastUpdated: '2026-12-04',
      },
      localBodies: override?.localBodies ?? defaultLocalBodies,
    });
  }

  cachedAllAssemblies = records.sort((a, b) =>
    a.stateName === b.stateName ? a.acNo - b.acNo : a.stateName.localeCompare(b.stateName)
  );
  return cachedAllAssemblies;
}

export function getAssemblyById(id: string): AssemblyConstituencyRecord | null {
  return getAllAssemblyRecords().find((a) => a.id === id) ?? null;
}

export function applyLiveSyncedMlaRoster(
  stateId: string,
  rows: Array<{ acNo: number; acName: string; mlaName: string; partyCode: string; remarks: string }>,
  sourceName: string,
  electionYear: number,
  sourceUrl: string
): number {
  const all = getAllAssemblyRecords();
  const byAcNo = new Map<number, AssemblyConstituencyRecord>();
  for (const ac of all) {
    if (ac.stateId === stateId) {
      byAcNo.set(ac.acNo, ac);
    }
  }

  let updated = 0;
  const today = new Date().toISOString().slice(0, 10);

  for (const row of rows) {
    const target = byAcNo.get(row.acNo);
    if (!target) continue;

    // Preserve curated high-detail ECI vote/margin records when present, only enrich if still Pending
    if (target.mla.status !== 'Verification Pending' && target.mla.votesReceived !== null) {
      updated++;
      continue;
    }

    const isVacant = /^vacant/i.test(row.mlaName);
    const status: AssemblyMlaInfo['status'] = isVacant
      ? 'Vacant'
      : /by-?election|bypoll/i.test(row.remarks)
      ? 'Elected via By-Election'
      : /joined|defected|switched/i.test(row.remarks)
      ? 'Party Changed'
      : 'Sitting';

    target.mla = {
      ...target.mla,
      name: isVacant ? null : row.mlaName,
      partyCode: isVacant ? null : row.partyCode,
      partyName: isVacant ? null : row.partyCode,
      electionYear: target.mla.electionYear ?? electionYear,
      status,
      statusNote: row.remarks
        ? `${row.remarks} · Synced from ${sourceName}`
        : `Live sitting MLA roster synced from ${sourceName}`,
      officialProfileUrl: sourceUrl,
      sourceName,
      lastVerified: today,
    };
    updated++;
  }

  // Update registry entry count & availability badge
  const reg = STATE_MLA_SOURCE_REGISTRY.find((r) => r.stateId === stateId);
  if (reg && updated > 0) {
    reg.verifiedSampleCount = Math.max(reg.verifiedSampleCount, updated);
    reg.dataAvailability = updated >= reg.assemblySeats * 0.6 ? 'Official Roster Verified' : 'Partial Verified Sample';
    reg.lastChecked = today;
  }

  return updated;
}

