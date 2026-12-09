export type ZoneId = 'sunlight' | 'twilight' | 'midnight' | 'abyssal' | 'hadal';

export type WasteCategory = 'all' | 'plastic' | 'fishing' | 'packaging' | 'metal_glass';

export type EcosystemMode = 'polluted' | 'healthy';

export type PollutionTypeKey =
  | 'plastic'
  | 'fishing'
  | 'chemical'
  | 'oil'
  | 'microplastics';

export interface PollutionLevels {
  plastic: number;
  fishing: number;
  chemical: number;
  oil: number;
  microplastics: number;
}

export interface InjectedPollutionItem {
  id: string;
  type: PollutionTypeKey;
  variant: 'bottle' | 'bag' | 'net' | 'rope' | 'chemical' | 'oil' | 'microplastics';
  spawnedAt: number;
  spawnDepth: number;
  origin: [number, number, number];
  seed: number;
  highlighted?: boolean;
}

export interface PollutionImpactRule {
  key: PollutionTypeKey;
  label: string;
  shortLabel: string;
  accentColor: string;
  impactTitle: string;
  impactDescription: string;
}

export const POLLUTION_IMPACT_RULES: Record<PollutionTypeKey, PollutionImpactRule> = {
  plastic: {
    key: 'plastic',
    label: 'Plastic Bottles & Bags',
    shortLabel: 'Plastic',
    accentColor: '#38bdf8',
    impactTitle: 'Ingestion & Entanglement Risk',
    impactDescription:
      'Marine animals such as sea turtles and reef fish may mistake drifting bags for prey, ingest plastic, or become entangled.',
  },
  fishing: {
    key: 'fishing',
    label: 'Fishing Nets & Ropes',
    shortLabel: 'Fishing Gear',
    accentColor: '#f59e0b',
    impactTitle: 'Ghost-Fishing & Injury',
    impactDescription:
      'Derelict nets and synthetic ropes trap and injure swimming organisms and snag benthic coral structures.',
  },
  chemical: {
    key: 'chemical',
    label: 'Chemical Contamination',
    shortLabel: 'Chemicals',
    accentColor: '#a855f7',
    impactTitle: 'Water Quality Deterioration',
    impactDescription:
      'Lowers pH and dissolved oxygen while dispersing toxic plumes that stress and expose nearby organisms.',
  },
  oil: {
    key: 'oil',
    label: 'Oil Pollution',
    shortLabel: 'Oil Spill',
    accentColor: '#fb7185',
    impactTitle: 'Surface Contamination & Light Block',
    impactDescription:
      'Surface oil slicks block sunlight penetration, impair oxygen exchange, and coat surface habitats and organisms.',
  },
  microplastics: {
    key: 'microplastics',
    label: 'Microplastics',
    shortLabel: 'Microplastics',
    accentColor: '#2dd4bf',
    impactTitle: 'Food Web Bioaccumulation',
    impactDescription:
      'Suspended <5 mm particles enter plankton and filter-feeding food webs (manta rays, schooling fish, mesopelagic migrators).',
  },
};

export type ProvenanceKind = 'measured' | 'estimated' | 'simulated_demo';

export interface OceanLocation {
  id: string;
  name: string;
  region: string;
  coordinates: string;
  maxDepth: number;
  pollutionFactor: number;
  description: string;
  provenance: ProvenanceKind;
}

export interface DepthZoneInfo {
  id: ZoneId;
  name: string;
  scientificName: string;
  rangeLabel: string;
  minDepth: number;
  maxDepth: number;
  summary: string;
  accentColor: string;
}

export interface EnvironmentalMetrics {
  depth: number;
  zone: DepthZoneInfo;
  temperature: number;
  ph: number;
  dissolvedOxygen: number;
  salinity: number;
  turbidity: number;
  microplastics: number;
  pressureAtm: number;
  provenance: ProvenanceKind;
  provenanceLabel: string;
  backendSource: 'api_cached' | 'local_model';
}

export interface SelectedSpeciesInfo {
  kind: 'species';
  id: string;
  commonName: string;
  scientificName: string;
  animalType: string;
  habitat: string;
  typicalDepthRange: string;
  description: string;
  conservationStatus: string;
  observedDepth: number;
}

export interface SelectedWasteInfo {
  kind: 'waste';
  id: string;
  wasteType: string;
  category: Exclude<WasteCategory, 'all'>;
  categoryLabel: string;
  materialType: string;
  observedDepth: number;
  observationLocation: string;
  detectionSource: string;
  provenance: ProvenanceKind;
  environmentalImpact: string;
  buoyancy: 'positive' | 'neutral' | 'negative';
}

export type SelectedEntity = SelectedSpeciesInfo | SelectedWasteInfo;

export interface ZoneVisualState {
  waterTopColor: [number, number, number];
  waterBottomColor: [number, number, number];
  fogColor: [number, number, number];
  fogDensity: number;
  sunIntensity: number;
  ambientIntensity: number;
  rayStrength: number;
  causticStrength: number;
  bioluminescenceStrength: number;
  floorVisibility: number;
  trenchFactor: number;
}

export const OCEAN_ZONES: DepthZoneInfo[] = [
  {
    id: 'sunlight',
    name: 'Sunlight Zone',
    scientificName: 'Epipelagic Zone',
    rangeLabel: '0–200 m',
    minDepth: 0,
    maxDepth: 200,
    summary: 'Sunlit surface waters supporting photosynthesis, coral reefs, seagrass beds, and diverse pelagic life.',
    accentColor: '#38bdf8',
  },
  {
    id: 'twilight',
    name: 'Twilight Zone',
    scientificName: 'Mesopelagic Zone',
    rangeLabel: '200–1,000 m',
    minDepth: 200,
    maxDepth: 1000,
    summary: 'Fading blue-indigo light where photosynthesis ceases, populated by vertical migrators, jellies, and sinking debris.',
    accentColor: '#3b82f6',
  },
  {
    id: 'midnight',
    name: 'Midnight Zone',
    scientificName: 'Bathypelagic Zone',
    rangeLabel: '1,000–4,000 m',
    minDepth: 1000,
    maxDepth: 4000,
    summary: 'Perpetual darkness illuminated only by bioluminescent organisms, drifting marine snow, and sunken fishing gear.',
    accentColor: '#6366f1',
  },
  {
    id: 'abyssal',
    name: 'Abyssal Zone',
    scientificName: 'Abyssopelagic & Abyssal Plain',
    rangeLabel: '4,000–6,000 m',
    minDepth: 4000,
    maxDepth: 6000,
    summary: 'Near-freezing abyssal sediment plains under immense hydrostatic pressure, inhabited by deposit feeders and rattails.',
    accentColor: '#1d4ed8',
  },
  {
    id: 'hadal',
    name: 'Hadal Zone',
    scientificName: 'Hadalpelagic Trench',
    rangeLabel: '6,000–11,000 m',
    minDepth: 6000,
    maxDepth: 11000,
    summary: 'Extreme subduction-trench canyon walls and sediment basins where specialized snailfish and sparse persistent debris occur.',
    accentColor: '#64ffda',
  },
];

export const OCEAN_LOCATIONS: OceanLocation[] = [
  {
    id: 'pacific_gyre',
    name: 'North Pacific Gyre',
    region: 'Central North Pacific',
    coordinates: '32.80° N, 145.20° W',
    maxDepth: 5600,
    pollutionFactor: 1.55,
    description: 'Convergence zone with elevated floating polymer fragments and mesopelagic sinking microfibers.',
    provenance: 'estimated',
  },
  {
    id: 'coral_triangle',
    name: 'Coral Triangle Slope',
    region: 'Indo-Pacific Reef Margin',
    coordinates: '2.45° S, 130.82° E',
    maxDepth: 4500,
    pollutionFactor: 0.72,
    description: 'High-biodiversity reef shelf transitioning steeply into deep pelagic waters.',
    provenance: 'estimated',
  },
  {
    id: 'atlantic_shelf',
    name: 'North Atlantic Canyon',
    region: 'Continental Shelf Break',
    coordinates: '41.60° N, 65.40° W',
    maxDepth: 4800,
    pollutionFactor: 1.15,
    description: 'Submarine canyon corridor where derelict fishing gear and coastal runoff accumulate along depth contours.',
    provenance: 'estimated',
  },
  {
    id: 'mariana_trench',
    name: 'Mariana Trench Sector',
    region: 'Western Pacific Subduction Zone',
    coordinates: '11.37° N, 142.59° E',
    maxDepth: 11000,
    pollutionFactor: 0.52,
    description: 'Steep V-shaped trench walls descending toward Challenger Deep (~11,000 m).',
    provenance: 'estimated',
  },
];

export function getZoneForDepth(depth: number): DepthZoneInfo {
  if (depth < 200) return OCEAN_ZONES[0];
  if (depth < 1000) return OCEAN_ZONES[1];
  if (depth < 4000) return OCEAN_ZONES[2];
  if (depth < 6000) return OCEAN_ZONES[3];
  return OCEAN_ZONES[4];
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerp3(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

/**
 * Smoothly interpolates lighting, optical attenuation, fog density,
 * and terrain geometry weights across the five depth zones.
 */
export function getZoneVisualState(depth: number): ZoneVisualState {
  // Always keep clear, bright underwater visibility so marine life, seabed, and debris remain vivid
  const t = Math.max(0, Math.min(1, depth / 11000));
  return {
    waterTopColor: lerp3([0.06, 0.38, 0.62], [0.03, 0.22, 0.44], t),
    waterBottomColor: lerp3([0.025, 0.19, 0.36], [0.015, 0.12, 0.26], t),
    fogColor: lerp3([0.04, 0.27, 0.46], [0.025, 0.17, 0.34], t),
    fogDensity: lerp(0.014, 0.018, t),
    sunIntensity: lerp(2.8, 1.9, t),
    ambientIntensity: lerp(1.15, 0.95, t),
    rayStrength: lerp(1.0, 0.55, t),
    causticStrength: lerp(1.0, 0.45, t),
    bioluminescenceStrength: lerp(0.25, 0.75, t),
    floorVisibility: 1.0,
    trenchFactor: 0.0,
  };
}

export function computeLocalEnvironment(
  depth: number,
  locationId: string,
  ecosystemMode: EcosystemMode,
  pollutionLevels: PollutionLevels = { plastic: 0, fishing: 0, chemical: 0, oil: 0, microplastics: 0 }
): EnvironmentalMetrics {
  const d = Math.max(0, Math.min(11000, depth));
  const loc = OCEAN_LOCATIONS.find((l) => l.id === locationId) ?? OCEAN_LOCATIONS[0];
  const zone = getZoneForDepth(d);

  const surfaceTemp =
    locationId === 'coral_triangle'
      ? 28.5
      : locationId === 'pacific_gyre'
        ? 22.8
        : locationId === 'atlantic_shelf'
          ? 16.4
          : 27.6;

  let temperature: number;
  if (d <= 200) {
    temperature = surfaceTemp - (d / 200) * (surfaceTemp * 0.25);
  } else if (d <= 1000) {
    const t200 = surfaceTemp * 0.75;
    temperature = t200 - ((d - 200) / 800) * (t200 - 4.2);
  } else if (d <= 6000) {
    temperature = 4.2 - ((d - 1000) / 5000) * 2.7;
  } else {
    temperature = 1.5 + ((d - 6000) / 5000) * 1.0;
  }

  let dissolvedOxygen: number;
  if (d <= 750) {
    dissolvedOxygen = 7.4 - (d / 750) * 5.2;
  } else if (d <= 3000) {
    dissolvedOxygen = 2.2 + ((d - 750) / 2250) * 2.1;
  } else {
    dissolvedOxygen = 4.3 - ((d - 3000) / 8000) * 0.3;
  }

  // Scientific impact rules from user-introduced pollution
  const chemPenalty = pollutionLevels.chemical;
  const oilSurfacePenalty = pollutionLevels.oil * Math.max(0.2, 1 - d / 500);
  dissolvedOxygen = Math.max(
    0.8,
    dissolvedOxygen - chemPenalty * 0.55 - oilSurfacePenalty * 0.45
  );

  const ph = Math.max(
    7.1,
    8.12 -
      Math.min(0.46, (d / 1200) * 0.42) +
      (d > 3500 ? 0.05 : 0) -
      chemPenalty * 0.14
  );
  const salinity =
    34.4 +
    (locationId === 'pacific_gyre' && d < 200 ? 0.8 : 0) +
    Math.min(0.35, (d / 4000) * 0.35) +
    chemPenalty * 0.08;

  const modeFactor = ecosystemMode === 'healthy' ? 0.18 : loc.pollutionFactor;
  const turbidity =
    (d < 200 ? 1.1 : d < 4000 ? 0.45 : 0.85) * modeFactor +
    chemPenalty * 1.45 +
    oilSurfacePenalty * 1.65 +
    pollutionLevels.microplastics * 0.65 +
    pollutionLevels.plastic * 0.25;

  const microplastics = Math.max(
    1.2,
    110 * (0.22 + 0.78 * Math.max(0, 1 - d / 1400)) * modeFactor +
      pollutionLevels.microplastics * 180 +
      pollutionLevels.plastic * 24 +
      pollutionLevels.fishing * 10
  );

  return {
    depth: Math.round(d),
    zone,
    temperature: Number(temperature.toFixed(1)),
    ph: Number(ph.toFixed(2)),
    dissolvedOxygen: Number(dissolvedOxygen.toFixed(1)),
    salinity: Number(salinity.toFixed(2)),
    turbidity: Number(turbidity.toFixed(2)),
    microplastics: Number(microplastics.toFixed(1)),
    pressureAtm: Number((1 + d / 10).toFixed(1)),
    provenance: 'simulated_demo',
    provenanceLabel: 'Simulated Depth Model (Demo)',
    backendSource: 'local_model',
  };
}

export const SPECIES_CATALOG: Record<string, Omit<SelectedSpeciesInfo, 'kind' | 'observedDepth'>> = {
  fish: {
    id: 'sp_chromis',
    commonName: 'Blue-Green Reef Damselfish',
    scientificName: 'Chromis viridis',
    animalType: 'fish',
    habitat: 'Shallow coral reef lagoons and sunlit reef crests',
    typicalDepthRange: '1 – 40 m (Sunlight Zone)',
    description:
      'Synchronized schooling reef fish that shelter among branching corals and feed on drifting zooplankton.',
    conservationStatus: 'Least Concern (IUCN) — sensitive to reef degradation',
  },
  turtle: {
    id: 'sp_turtle',
    commonName: 'Green Sea Turtle',
    scientificName: 'Chelonia mydas',
    animalType: 'turtle',
    habitat: 'Seagrass beds and coastal coral habitats',
    typicalDepthRange: '0 – 180 m (Sunlight Zone)',
    description:
      'Marine reptile that grazes benthic seagrass; frequently threatened by drifting LDPE plastic bags resembling jellyfish.',
    conservationStatus: 'Endangered (IUCN)',
  },
  ray: {
    id: 'sp_manta',
    commonName: 'Reef Manta Ray',
    scientificName: 'Mobula alfredi',
    animalType: 'ray',
    habitat: 'Tropical reef channels and coastal upwelling zones',
    typicalDepthRange: '0 – 430 m (Sunlight – Upper Twilight)',
    description:
      'Filter-feeding pelagic ray gliding via rhythmic pectoral wing oscillations; vulnerable to microplastic ingestion and gear entanglement.',
    conservationStatus: 'Vulnerable (IUCN)',
  },
  jellyfish: {
    id: 'sp_jelly',
    commonName: 'Mesopelagic Mauve Jelly',
    scientificName: 'Pelagia noctiluca',
    animalType: 'jellyfish',
    habitat: 'Open-water column across sunlit and twilight layers',
    typicalDepthRange: '50 – 1,000 m (Sunlight – Twilight Zone)',
    description:
      'Translucent cnidarian propelling itself with bell contractions and displaying subtle bioluminescence in low-light waters.',
    conservationStatus: 'Not Evaluated (IUCN)',
  },
  lanternfish: {
    id: 'sp_lantern',
    commonName: 'Mesopelagic Lanternfish',
    scientificName: 'Myctophum punctatum',
    animalType: 'lanternfish',
    habitat: 'Deep scattering layer in open ocean',
    typicalDepthRange: '200 – 1,000 m (Twilight Zone)',
    description:
      'Key mesopelagic vertical migrator carrying ventral photophores that match faint downwelling skylight.',
    conservationStatus: 'Least Concern (IUCN)',
  },
  anglerfish: {
    id: 'sp_angler',
    commonName: 'Humpback Blackdevil Anglerfish',
    scientificName: 'Melanocetus johnsonii',
    animalType: 'anglerfish',
    habitat: 'Bathypelagic perpetual-darkness waters',
    typicalDepthRange: '1,000 – 3,800 m (Midnight Zone)',
    description:
      'Deep-sea ambush predator using a bacterial bioluminescent esca lure to attract prey in near-total darkness.',
    conservationStatus: 'Least Concern (IUCN)',
  },
  squid: {
    id: 'sp_squid',
    commonName: 'Deep-Sea Glass Squid',
    scientificName: 'Bathothauma lyromma',
    animalType: 'squid',
    habitat: 'Cold bathypelagic open ocean',
    typicalDepthRange: '900 – 3,500 m (Midnight Zone)',
    description:
      'Near-transparent cephalopod with bioluminescent ocular photophores and slow jet-propelled drifting.',
    conservationStatus: 'Least Concern (IUCN)',
  },
  sea_cucumber: {
    id: 'sp_cucumber',
    commonName: 'Abyssal Sea Cucumber',
    scientificName: 'Psychropotes longicauda',
    animalType: 'sea_cucumber',
    habitat: 'Abyssal plain benthic sediment ooze',
    typicalDepthRange: '3,800 – 5,800 m (Abyssal Zone)',
    description:
      'Slow-moving benthic deposit feeder that processes deep-sea organic detritus and encounters settled microplastics.',
    conservationStatus: 'Least Concern (IUCN)',
  },
  grenadier: {
    id: 'sp_grenadier',
    commonName: 'Abyssal Grenadier (Rattail)',
    scientificName: 'Coryphaenoides armatus',
    animalType: 'grenadier',
    habitat: 'Continental rise and abyssal plains',
    typicalDepthRange: '2,800 – 5,500 m (Midnight – Abyssal)',
    description:
      'Benthic scavenger with elongated tapering tail and heightened lateral-line mechanoreceptors.',
    conservationStatus: 'Least Concern (IUCN)',
  },
  snailfish: {
    id: 'sp_snailfish',
    commonName: 'Mariana Hadal Snailfish',
    scientificName: 'Pseudoliparis swirei',
    animalType: 'snailfish',
    habitat: 'Hadal trench walls and sediment terraces',
    typicalDepthRange: '6,100 – 8,200 m (Hadal Zone)',
    description:
      'Gelatinous deep-trench vertebrate adapted to pressures above 800 atm without a gas-filled swim bladder.',
    conservationStatus: 'Data Deficient (IUCN)',
  },
  shark: {
    id: 'sp_shark',
    commonName: 'Blacktip Reef Shark',
    scientificName: 'Carcharhinus melanopterus',
    animalType: 'shark',
    habitat: 'Coral reef drop-offs and open coastal lagoons',
    typicalDepthRange: '0 – 75 m (Sunlight Zone)',
    description:
      'Agile apex reef predator patrolling coral slopes; vulnerable to derelict fishing nets, hooks, and habitat degradation.',
    conservationStatus: 'Vulnerable (IUCN)',
  },
  whale: {
    id: 'sp_whale',
    commonName: 'Humpback Whale',
    scientificName: 'Megaptera novaeangliae',
    animalType: 'whale',
    habitat: 'Pelagic migration corridors and productive shelf waters',
    typicalDepthRange: '0 – 250 m (Sunlight – Upper Twilight)',
    description:
      'Baleen whale using long pectoral fins to maneuver gracefully while filtering krill and small fish; threatened by rope entanglement and microplastics.',
    conservationStatus: 'Least Concern (IUCN) — protected from ship strikes & gear entanglement',
  },
  octopus: {
    id: 'sp_octopus',
    commonName: 'Common Reef Octopus',
    scientificName: 'Octopus vulgaris',
    animalType: 'octopus',
    habitat: 'Rocky coral crevices and sandy reef seabeds',
    typicalDepthRange: '0 – 200 m (Sunlight Zone)',
    description:
      'Highly intelligent cephalopod that navigates crevices with eight flexible arms and uses discarded bottles/cans as shelter when reefs degrade.',
    conservationStatus: 'Least Concern (IUCN)',
  },
  seahorse: {
    id: 'sp_seahorse',
    commonName: 'Lined Seahorse',
    scientificName: 'Hippocampus erectus',
    animalType: 'seahorse',
    habitat: 'Seagrass meadows and soft-coral beds',
    typicalDepthRange: '0 – 75 m (Sunlight Zone)',
    description:
      'Upright bony fish anchoring to swaying seagrass blades with its prehensile tail; sensitive to turbidity and chemical runoff.',
    conservationStatus: 'Vulnerable (IUCN)',
  },
};
