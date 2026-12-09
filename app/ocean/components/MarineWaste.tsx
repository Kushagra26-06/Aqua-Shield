'use client';

import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import {
  EcosystemMode,
  InjectedPollutionItem,
  OCEAN_LOCATIONS,
  ProvenanceKind,
  SelectedWasteInfo,
  WasteCategory,
} from '../data/oceanData';
import { getSeafloorHeight } from './OceanEnvironment';

interface MarineWasteProps {
  depth: number;
  locationId: string;
  showGarbage: boolean;
  categoryFilter: WasteCategory;
  ecosystemMode: EcosystemMode;
  pollutionDensityMode: boolean;
  injectedItems: InjectedPollutionItem[];
  removedWasteIds: string[];
  onSelectWaste: (info: SelectedWasteInfo) => void;
}

type WasteShapeType = 'bottle' | 'bag' | 'packaging' | 'net' | 'rope' | 'can' | 'glass';

interface WasteItem {
  id: string;
  wasteType: WasteShapeType;
  category: Exclude<WasteCategory, 'all'>;
  categoryLabel: string;
  materialType: string;
  minDepth: number;
  maxDepth: number;
  observedDepth: number;
  observationLocation: string;
  detectionSource: string;
  provenance: ProvenanceKind;
  environmentalImpact: string;
  buoyancy: 'positive' | 'neutral' | 'negative';
  basePos: [number, number, number];
  driftVel: [number, number, number];
  rotSpeed: [number, number, number];
  scale: number;
  phase: number;
  clusterHotspot?: boolean;
  spawnedAt?: number;
  highlighted?: boolean;
}

function seeded(seed: number): number {
  const x = Math.sin(seed * 127.1 + 31.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Contoured PET water bottle profile via LatheGeometry (base, waist, ribs, shoulder, neck).
 */
function buildPetBottleGeo(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.001, -0.34),
    new THREE.Vector2(0.13, -0.34),
    new THREE.Vector2(0.155, -0.28),
    new THREE.Vector2(0.15, -0.18),
    new THREE.Vector2(0.16, -0.12),
    new THREE.Vector2(0.125, -0.02), // ergonomic waist
    new THREE.Vector2(0.155, 0.08),
    new THREE.Vector2(0.155, 0.19),
    new THREE.Vector2(0.135, 0.25), // shoulder curve
    new THREE.Vector2(0.085, 0.31),
    new THREE.Vector2(0.052, 0.35), // neck
    new THREE.Vector2(0.064, 0.365), // collar ring
    new THREE.Vector2(0.052, 0.375),
    new THREE.Vector2(0.052, 0.41),
  ];
  return new THREE.LatheGeometry(pts, 20);
}

const PET_BOTTLE_GEO = buildPetBottleGeo();

const WASTE_TEMPLATES: Array<
  Omit<
    WasteItem,
    'id' | 'basePos' | 'driftVel' | 'rotSpeed' | 'scale' | 'phase' | 'observedDepth' | 'observationLocation'
  > & { depthBand: [number, number] }
> = [
  {
    wasteType: 'bottle',
    category: 'plastic',
    categoryLabel: 'Single-Use Plastic',
    materialType: 'PET (Polyethylene Terephthalate)',
    minDepth: 0,
    maxDepth: 320,
    depthBand: [0, 220],
    detectionSource: 'Surface Optical Buoy (Simulated Demo)',
    provenance: 'simulated_demo',
    environmentalImpact:
      'Fragments under UV exposure into secondary microplastics, adsorbing hydrophobic toxins and entering marine food webs.',
    buoyancy: 'positive',
  },
  {
    wasteType: 'bag',
    category: 'plastic',
    categoryLabel: 'Film Plastic Debris',
    materialType: 'LDPE (Low-Density Polyethylene)',
    minDepth: 0,
    maxDepth: 850,
    depthBand: [0, 650],
    detectionSource: 'AUV Optical Transect (Simulated Demo)',
    provenance: 'simulated_demo',
    environmentalImpact:
      'Mimics gelatinous prey such as jellyfish, causing fatal ingestion blockages in sea turtles and pelagic predators.',
    buoyancy: 'neutral',
  },
  {
    wasteType: 'packaging',
    category: 'packaging',
    categoryLabel: 'Multilayer Food Packaging',
    materialType: 'Polypropylene / Aluminum Laminate',
    minDepth: 40,
    maxDepth: 2200,
    depthBand: [40, 1400],
    detectionSource: 'Midwater Camera Survey (Estimated Profile)',
    provenance: 'estimated',
    environmentalImpact:
      'Biofouling increases mass until surface wrappers sink through the mesopelagic zone, transporting surface plastics downward.',
    buoyancy: 'negative',
  },
  {
    wasteType: 'net',
    category: 'fishing',
    categoryLabel: 'Derelict Fishing Gear',
    materialType: 'Braided Nylon / Polyamide Monofilament',
    minDepth: 120,
    maxDepth: 4200,
    depthBand: [150, 3800],
    detectionSource: 'ROV Acoustic & Optical Survey (Estimated Profile)',
    provenance: 'estimated',
    environmentalImpact:
      'Causes prolonged ghost-fishing entanglement of fish, rays, and deep-water corals for decades.',
    buoyancy: 'negative',
  },
  {
    wasteType: 'rope',
    category: 'fishing',
    categoryLabel: 'Synthetic Mooring / Fishing Rope',
    materialType: 'Twisted Polypropylene Line',
    minDepth: 0,
    maxDepth: 3200,
    depthBand: [20, 2400],
    detectionSource: 'Towed Underwater Video (Simulated Demo)',
    provenance: 'simulated_demo',
    environmentalImpact:
      'Mechanical abrasion sheds dense polymer microfibers while entangling marine megafauna.',
    buoyancy: 'neutral',
  },
  {
    wasteType: 'can',
    category: 'metal_glass',
    categoryLabel: 'Metal Beverage Container',
    materialType: 'Coated Aluminum Alloy',
    minDepth: 500,
    maxDepth: 6200,
    depthBand: [600, 5800],
    detectionSource: 'Benthic Lander Survey (Estimated Profile)',
    provenance: 'estimated',
    environmentalImpact:
      'Sinks rapidly to continental slopes and abyssal plains; internal polymer coatings degrade and leach trace metals.',
    buoyancy: 'negative',
  },
  {
    wasteType: 'glass',
    category: 'metal_glass',
    categoryLabel: 'Sunken Glass Vessel',
    materialType: 'Soda-Lime Silicate Glass',
    minDepth: 1100,
    maxDepth: 6200,
    depthBand: [1200, 5900],
    detectionSource: 'Deep Submersible Archive (Estimated Profile)',
    provenance: 'estimated',
    environmentalImpact:
      'Chemically inert over centuries, creating artificial hard substrate along otherwise soft abyssal sediment plains.',
    buoyancy: 'negative',
  },
  {
    wasteType: 'packaging',
    category: 'plastic',
    categoryLabel: 'Hadal Trench Persistent Wrapper',
    materialType: 'Single-Use Polymer Film (Trench Reference)',
    minDepth: 6000,
    maxDepth: 11000,
    depthBand: [6500, 10800],
    detectionSource: 'Hadal Lander Observation Reference (Estimated)',
    provenance: 'estimated',
    environmentalImpact:
      'Demonstrates accumulation of persistent single-use plastics even in the deepest subduction trenches (>7,000 m).',
    buoyancy: 'negative',
  },
];

function WasteMesh({
  item,
  depth,
  pollutionDensityMode,
  onSelect,
}: {
  item: WasteItem;
  depth: number;
  pollutionDensityMode: boolean;
  onSelect: (info: SelectedWasteInfo) => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const bagMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const [hovered, setHovered] = useState(false);

  const visible = depth >= item.minDepth && depth <= item.maxDepth;

  useFrame((state) => {
    if (!groupRef.current || !visible) return;
    const t = state.clock.elapsedTime + item.phase;

    // Realistic buoyancy & water-current motion
    const currentX = Math.sin(t * 0.22 + item.basePos[2] * 0.1) * 1.4 + item.driftVel[0] * Math.sin(t * 0.12);
    const currentZ = Math.cos(t * 0.19 + item.basePos[0] * 0.1) * 1.2 + item.driftVel[2] * Math.cos(t * 0.1);

    let y = item.basePos[1];
    if (item.spawnedAt) {
      const elapsed = (performance.now() - item.spawnedAt) / 1000;
      const dropProgress = Math.min(1, elapsed / 1.4);
      const easeOut = 1 - Math.pow(1 - dropProgress, 3);
      y = THREE.MathUtils.lerp(item.basePos[1] + 5.0, item.basePos[1], easeOut);
    }
    if (item.buoyancy === 'positive') {
      y += Math.sin(t * 0.85) * 0.55;
    } else if (item.buoyancy === 'neutral') {
      y += Math.sin(t * 0.45) * 0.9;
    } else {
      // Negative buoyancy slowly settles or rests near deep seafloor
      const sinkOsc = Math.sin(t * 0.25) * 0.45;
      if (depth >= 4000) {
        const floorY = getSeafloorHeight(item.basePos[0] + currentX, item.basePos[2] + currentZ, depth);
        const vOff = Math.max(0, (4400 - depth) * 0.025);
        y = Math.max(floorY + vOff + 0.35, y + sinkOsc);
      } else {
        y += sinkOsc - ((t * 0.08) % 3.5);
      }
    }

    groupRef.current.position.set(item.basePos[0] + currentX, y, item.basePos[2] + currentZ);
    groupRef.current.rotation.x += item.rotSpeed[0] * 0.01;
    groupRef.current.rotation.y += item.rotSpeed[1] * 0.01;
    groupRef.current.rotation.z += item.rotSpeed[2] * 0.01;

    if (bagMatRef.current) {
      bagMatRef.current.opacity = 0.42 + Math.sin(t * 1.6) * 0.06;
    }
  });

  if (!visible) return null;

  const handleClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    onSelect({
      kind: 'waste',
      id: item.id,
      wasteType: item.wasteType,
      category: item.category,
      categoryLabel: item.categoryLabel,
      materialType: item.materialType,
      observedDepth: Math.round(depth),
      observationLocation: item.observationLocation,
      detectionSource: item.detectionSource,
      provenance: item.provenance,
      environmentalImpact: item.environmentalImpact,
      buoyancy: item.buoyancy,
    });
  };

  return (
    <group
      ref={groupRef}
      position={item.basePos}
      scale={item.scale}
      onClick={handleClick}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
    >
      {/* Contoured PET Plastic Water Bottle */}
      {item.wasteType === 'bottle' && (
        <group>
          <mesh geometry={PET_BOTTLE_GEO} castShadow>
            <meshPhysicalMaterial
              color="#bfe7fb"
              transparent
              opacity={0.68}
              roughness={0.14}
              transmission={0.4}
              emissive={hovered || item.highlighted ? '#64ffda' : '#000000'}
              emissiveIntensity={hovered ? 0.5 : item.highlighted ? 0.55 : 0}
            />
          </mesh>
          {/* Bottle screw cap */}
          <mesh position={[0, 0.43, 0]}>
            <cylinderGeometry args={[0.058, 0.058, 0.065, 16]} />
            <meshStandardMaterial
              color="#1d6fd8"
              roughness={0.35}
              emissive={item.highlighted ? '#38bdf8' : '#000000'}
              emissiveIntensity={item.highlighted ? 0.5 : 0}
            />
          </mesh>
          {/* Wrap-around bottle label */}
          <mesh position={[0, 0.13, 0]}>
            <cylinderGeometry args={[0.159, 0.157, 0.11, 20, 1, true]} />
            <meshStandardMaterial
              color="#0284c7"
              roughness={0.5}
              side={THREE.DoubleSide}
              emissive={item.highlighted ? '#38bdf8' : '#000000'}
              emissiveIntensity={item.highlighted ? 0.45 : 0}
            />
          </mesh>
        </group>
      )}

      {/* Drifting LDPE Plastic Bag */}
      {item.wasteType === 'bag' && (
        <group>
          <mesh scale={[0.9, 1.15, 0.52]}>
            <dodecahedronGeometry args={[0.38, 1]} />
            <meshStandardMaterial
              ref={bagMatRef}
              color="#d8e3eb"
              transparent
              opacity={0.44}
              roughness={0.4}
              side={THREE.DoubleSide}
              emissive={hovered || item.highlighted ? '#64ffda' : '#000000'}
              emissiveIntensity={hovered ? 0.5 : item.highlighted ? 0.65 : 0}
            />
          </mesh>
          <mesh position={[-0.14, 0.42, 0]} rotation={[0, 0, 0.3]}>
            <torusGeometry args={[0.1, 0.022, 6, 12, Math.PI]} />
            <meshStandardMaterial color="#cbd8e3" transparent opacity={0.5} />
          </mesh>
          <mesh position={[0.14, 0.42, 0]} rotation={[0, 0, -0.3]}>
            <torusGeometry args={[0.1, 0.022, 6, 12, Math.PI]} />
            <meshStandardMaterial color="#cbd8e3" transparent opacity={0.5} />
          </mesh>
        </group>
      )}

      {/* Crinkled Food Packaging Wrapper */}
      {item.wasteType === 'packaging' && (
        <group rotation={[0.3, 0.6, 0.2]}>
          <mesh scale={[1.0, 0.18, 0.72]}>
            <dodecahedronGeometry args={[0.36, 1]} />
            <meshStandardMaterial
              color="#c87b32"
              roughness={0.32}
              metalness={0.62}
              emissive={hovered || item.highlighted ? '#64ffda' : '#000000'}
              emissiveIntensity={hovered ? 0.5 : item.highlighted ? 0.65 : 0}
            />
          </mesh>
        </group>
      )}

      {/* Derelict Fishing Net */}
      {item.wasteType === 'net' && (
        <group>
          <mesh rotation={[0.4, 0.2, 0.5]}>
            <torusKnotGeometry args={[0.42, 0.04, 42, 6, 2, 3]} />
            <meshStandardMaterial
              color="#556b5d"
              roughness={0.9}
              wireframe
              emissive={hovered ? '#64ffda' : item.highlighted ? '#fbbf24' : '#000000'}
              emissiveIntensity={hovered ? 0.55 : item.highlighted ? 0.75 : 0}
            />
          </mesh>
          <mesh position={[0.38, 0.22, 0]}>
            <sphereGeometry args={[0.09, 10, 8]} />
            <meshStandardMaterial color="#c95b38" roughness={0.75} />
          </mesh>
        </group>
      )}

      {/* Twisted Polypropylene Rope */}
      {item.wasteType === 'rope' && (
        <mesh rotation={[0.7, 0.2, 0]}>
          <torusKnotGeometry args={[0.34, 0.045, 48, 8, 3, 2]} />
          <meshStandardMaterial
            color="#35738a"
            roughness={0.85}
            emissive={hovered ? '#64ffda' : item.highlighted ? '#fbbf24' : '#000000'}
            emissiveIntensity={hovered ? 0.5 : item.highlighted ? 0.7 : 0}
          />
        </mesh>
      )}

      {/* Corroded Aluminum Can */}
      {item.wasteType === 'can' && (
        <group rotation={[0.5, 0, 0.7]}>
          <mesh>
            <cylinderGeometry args={[0.16, 0.15, 0.42, 14]} />
            <meshStandardMaterial
              color="#9aa5b1"
              metalness={0.82}
              roughness={0.42}
              emissive={hovered || item.highlighted ? '#64ffda' : '#000000'}
              emissiveIntensity={hovered ? 0.5 : item.highlighted ? 0.65 : 0}
            />
          </mesh>
          <mesh position={[0, 0.02, 0]}>
            <cylinderGeometry args={[0.164, 0.164, 0.22, 14]} />
            <meshStandardMaterial color="#b2453b" metalness={0.35} roughness={0.55} />
          </mesh>
        </group>
      )}

      {/* Sunken Glass Bottle */}
      {item.wasteType === 'glass' && (
        <group rotation={[1.1, 0.3, 0.2]}>
          <mesh>
            <cylinderGeometry args={[0.14, 0.15, 0.46, 14]} />
            <meshPhysicalMaterial
              color="#2f5e42"
              roughness={0.14}
              metalness={0.05}
              transparent
              opacity={0.78}
              emissive={hovered ? '#64ffda' : '#000000'}
              emissiveIntensity={hovered ? 0.45 : 0}
            />
          </mesh>
          <mesh position={[0, 0.32, 0]}>
            <cylinderGeometry args={[0.05, 0.11, 0.22, 12]} />
            <meshPhysicalMaterial color="#2f5e42" roughness={0.14} transparent opacity={0.78} />
          </mesh>
        </group>
      )}

      {/* Pure glow highlight (no ring) for user-added garbage */}
      {item.highlighted && (
        <group>
          <pointLight
            color={item.category === 'fishing' ? '#fbbf24' : '#64ffda'}
            intensity={2.8}
            distance={6}
          />
          <Html position={[0, 0.68, 0]} center distanceFactor={13}>
            <div className="px-2.5 py-0.5 rounded-full bg-[#020c1b]/90 border border-[#64ffda] text-[#64ffda] text-[10px] font-bold tracking-wide whitespace-nowrap pointer-events-none shadow-[0_0_18px_rgba(100,255,218,0.65)]">
              {item.categoryLabel}
            </div>
          </Html>
        </group>
      )}

      {/* Pollution density visualization halo */}
      {pollutionDensityMode && (
        <mesh>
          <sphereGeometry args={[item.clusterHotspot ? 1.85 : 1.1, 14, 12]} />
          <meshBasicMaterial
            color={item.category === 'fishing' ? '#f59e0b' : '#ef4444'}
            transparent
            opacity={item.clusterHotspot ? 0.22 : 0.12}
            depthWrite={false}
          />
        </mesh>
      )}

      {hovered && (
        <Html position={[0, 0.85, 0]} center distanceFactor={14}>
          <div className="px-2.5 py-1 rounded-md bg-[#020c1b]/90 border border-[#38bdf8]/50 text-[#e6f1ff] text-xs whitespace-nowrap pointer-events-none shadow-lg">
            {item.categoryLabel}
          </div>
        </Html>
      )}
    </group>
  );
}

export function MarineWaste({
  depth,
  locationId,
  showGarbage,
  categoryFilter,
  ecosystemMode,
  pollutionDensityMode,
  injectedItems,
  removedWasteIds,
  onSelectWaste,
}: MarineWasteProps) {
  const loc = OCEAN_LOCATIONS.find((l) => l.id === locationId) ?? OCEAN_LOCATIONS[0];

  const userWasteItems = useMemo<WasteItem[]>(() => {
    const out: WasteItem[] = [];
    injectedItems
      .filter((item) => item.type === 'plastic' || item.type === 'fishing')
      .forEach((item) => {
        const subItems: Array<{ variant: WasteShapeType; offset: [number, number, number] }> =
          item.type === 'plastic'
            ? [
                { variant: 'bottle', offset: [-1.4, 0.8, -0.6] },
                { variant: 'bag', offset: [1.2, -0.2, 0.9] },
                { variant: 'bottle', offset: [0.2, 1.3, 1.4] },
              ]
            : [
                { variant: 'net', offset: [0, 0.2, 0] },
                { variant: 'rope', offset: [-1.5, -0.4, 1.1] },
              ];

        subItems.forEach((sub, idx) => {
          const isNet = sub.variant === 'net' || sub.variant === 'rope';
          out.push({
            id: `${item.id}_${idx}`,
            wasteType: sub.variant,
            category: isNet ? 'fishing' : 'plastic',
            categoryLabel:
              sub.variant === 'bottle'
                ? 'Introduced PET Bottle'
                : sub.variant === 'bag'
                  ? 'Introduced LDPE Plastic Bag'
                  : sub.variant === 'net'
                    ? 'Introduced Ghost Fishing Net'
                    : 'Introduced Polypropylene Rope',
            materialType:
              sub.variant === 'bottle'
                ? 'PET (Polyethylene Terephthalate)'
                : sub.variant === 'bag'
                  ? 'LDPE (Low-Density Polyethylene)'
                  : sub.variant === 'net'
                    ? 'Braided Nylon Monofilament'
                    : 'Twisted Polypropylene Line',
            minDepth: 0,
            maxDepth: 11000,
            observedDepth: Math.round(item.spawnDepth),
            observationLocation: `${loc.name} (User Simulation Input)`,
            detectionSource: 'AQUA Interactive Simulation Injection',
            provenance: 'simulated_demo',
            environmentalImpact: isNet
              ? 'Traps and injures nearby swimming organisms and snags reef or benthic structures.'
              : 'Marine animals such as sea turtles and fish may mistake plastic bags for prey, ingest fragments, or become entangled.',
            buoyancy: sub.variant === 'bottle' ? 'positive' : sub.variant === 'bag' ? 'neutral' : 'negative',
            basePos: [
              item.origin[0] + sub.offset[0],
              item.origin[1] + sub.offset[1],
              item.origin[2] + sub.offset[2],
            ],
            driftVel: [(idx - 1) * 0.5, 0.15, (1 - idx) * 0.45],
            rotSpeed: [0.5, 0.7, 0.4],
            scale: 1.25,
            phase: item.seed + idx * 1.3,
            clusterHotspot: true,
            spawnedAt: item.spawnedAt,
            highlighted: item.highlighted ?? true,
          });
        });
      });
    return out;
  }, [injectedItems, loc.name]);

  const items = useMemo<WasteItem[]>(() => {
    const densityFactor = ecosystemMode === 'healthy' ? 0.22 : loc.pollutionFactor;
    const baseCount = Math.max(8, Math.round(34 * densityFactor));
    const list: WasteItem[] = [];

    for (let i = 0; i < baseCount; i++) {
      const tpl = WASTE_TEMPLATES[i % WASTE_TEMPLATES.length];
      // Cluster hotspot concentration around Gyre / Shelf sectors
      const isHotspot = i % 3 === 0;
      const spreadX = isHotspot ? 20 : 48;
      const spreadZ = isHotspot ? 20 : 48;

      list.push({
        id: `waste_${locationId}_${i}`,
        wasteType: tpl.wasteType,
        category: tpl.category,
        categoryLabel: tpl.categoryLabel,
        materialType: tpl.materialType,
        minDepth: tpl.minDepth,
        maxDepth: tpl.maxDepth,
        observedDepth: Math.round(
          tpl.depthBand[0] + seeded(i * 5.2) * (tpl.depthBand[1] - tpl.depthBand[0])
        ),
        observationLocation: `${loc.name} (${loc.coordinates})`,
        detectionSource: tpl.detectionSource,
        provenance: tpl.provenance,
        environmentalImpact: tpl.environmentalImpact,
        buoyancy: tpl.buoyancy,
        basePos: [
          (seeded(i * 3.7 + 1) - 0.5) * spreadX + (isHotspot ? 4 : 0),
          (seeded(i * 8.1 + 2) - 0.5) * 18,
          (seeded(i * 11.3 + 3) - 0.5) * spreadZ - (isHotspot ? 4 : 0),
        ],
        driftVel: [
          (seeded(i * 2.1) - 0.5) * 1.4,
          (seeded(i * 4.4) - 0.5) * 0.4,
          (seeded(i * 6.7) - 0.5) * 1.4,
        ],
        rotSpeed: [
          (seeded(i * 9.3) - 0.5) * 0.9,
          (seeded(i * 12.6) - 0.5) * 1.2,
          (seeded(i * 15.9) - 0.5) * 0.7,
        ],
        scale: 0.85 + seeded(i * 1.9) * 0.65,
        phase: seeded(i * 4.8) * Math.PI * 2,
        clusterHotspot: isHotspot,
      });
    }
    return list;
  }, [locationId, ecosystemMode, loc.name, loc.coordinates, loc.pollutionFactor]);

  if (!showGarbage) return null;

  const allItems = [...items, ...userWasteItems].filter(
    (item) => !removedWasteIds.includes(item.id)
  );
  const filtered =
    categoryFilter === 'all'
      ? allItems
      : allItems.filter((item) => item.category === categoryFilter);

  return (
    <group>
      {filtered.map((item) => (
        <WasteMesh
          key={item.id}
          item={item}
          depth={depth}
          pollutionDensityMode={pollutionDensityMode}
          onSelect={onSelectWaste}
        />
      ))}
    </group>
  );
}
