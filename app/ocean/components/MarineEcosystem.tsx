'use client';

import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import {
  EcosystemMode,
  PollutionLevels,
  SPECIES_CATALOG,
  SelectedSpeciesInfo,
} from '../data/oceanData';
import { getSeafloorHeight } from './OceanEnvironment';

interface MarineEcosystemProps {
  depth: number;
  showMarineLife: boolean;
  showPlants: boolean;
  ecosystemMode: EcosystemMode;
  pollutionLevels: PollutionLevels;
  onSelectSpecies: (info: SelectedSpeciesInfo) => void;
}

function seededRand(seed: number): number {
  const s = Math.sin(seed * 91.3458) * 47453.5453;
  return s - Math.floor(s);
}

/**
 * Shared procedural geometries for realistic organic Octopus & Seahorse silhouettes.
 */
function buildOctopusGeometries() {
  // Organic pear-shaped mantle via LatheGeometry
  const mantlePts = [
    new THREE.Vector2(0.01, -0.35),
    new THREE.Vector2(0.28, -0.25),
    new THREE.Vector2(0.42, 0.0),
    new THREE.Vector2(0.46, 0.32),
    new THREE.Vector2(0.36, 0.62),
    new THREE.Vector2(0.18, 0.84),
    new THREE.Vector2(0.01, 0.92),
  ];
  const mantleGeo = new THREE.LatheGeometry(mantlePts, 20);

  // 8 curving, organically undulating tentacle tubes
  const tentacleGeos = Array.from({ length: 8 }, (_, idx) => {
    const spread = ((idx % 2 === 0 ? 1 : -1) * 0.14);
    const curl = 0.22 + (idx % 3) * 0.12;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(spread * 0.5, -0.14, -0.45),
      new THREE.Vector3(-spread * 0.6, -0.22 - curl * 0.25, -0.95),
      new THREE.Vector3(spread * 0.9, -0.1 + curl * 0.2, -1.42),
      new THREE.Vector3(0, -0.24, -1.85),
    ]);
    return new THREE.TubeGeometry(curve, 18, 0.055, 8, false);
  });

  return { mantleGeo, tentacleGeos };
}

function buildSeahorseGeometries() {
  // Anatomical S-curved seahorse profile from upper neck through chest to coiled tail
  const spineCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.62, 0.08),
    new THREE.Vector3(0, 0.42, -0.04),
    new THREE.Vector3(0, 0.2, 0.12),
    new THREE.Vector3(0, -0.04, 0.08),
    new THREE.Vector3(0, -0.28, -0.04),
    new THREE.Vector3(0, -0.48, -0.12),
    new THREE.Vector3(0, -0.58, -0.01),
    new THREE.Vector3(0, -0.52, 0.11),
    new THREE.Vector3(0, -0.42, 0.05),
  ]);
  const spineGeo = new THREE.TubeGeometry(spineCurve, 32, 0.075, 10, false);

  // Tapered chest bulge for the iconic seahorse belly
  const chestPts = [
    new THREE.Vector2(0.02, -0.24),
    new THREE.Vector2(0.11, -0.12),
    new THREE.Vector2(0.16, 0.02),
    new THREE.Vector2(0.13, 0.16),
    new THREE.Vector2(0.06, 0.26),
    new THREE.Vector2(0.02, 0.32),
  ];
  const chestGeo = new THREE.LatheGeometry(chestPts, 14);

  return { spineGeo, chestGeo };
}

const OCTOPUS_GEOS = buildOctopusGeometries();
const SEAHORSE_GEOS = buildSeahorseGeometries();

/**
 * Photic-zone coral reefs and swaying seagrass meadows.
 * Scientifically restricted to Sunlight Zone (0–200m, fading smoothly by ~260m).
 */
function UnderwaterFlora({
  depth,
  ecosystemMode,
}: {
  depth: number;
  ecosystemMode: EcosystemMode;
}) {
  const grassShaderRef = useRef<THREE.ShaderMaterial>(null);

  const corals = useMemo(() => {
    const list: Array<{
      x: number;
      z: number;
      y: number;
      scale: number;
      kind: 'branching' | 'brain' | 'fan';
      color: string;
      rotY: number;
    }> = [];
    const palette =
      ecosystemMode === 'healthy'
        ? ['#d9776c', '#e29d5b', '#5bb8a9', '#c97b9f', '#72b095']
        : ['#b8897e', '#a99788', '#7d9b95', '#a88492', '#899686'];

    for (let i = 0; i < 36; i++) {
      const x = (seededRand(i * 4.1 + 1) - 0.5) * 62;
      const z = (seededRand(i * 7.7 + 2) - 0.5) * 62;
      const y = getSeafloorHeight(x, z, 20);
      const kinds: Array<'branching' | 'brain' | 'fan'> = ['branching', 'brain', 'fan'];
      list.push({
        x,
        z,
        y,
        scale: 0.65 + seededRand(i * 2.9) * 1.15,
        kind: kinds[i % 3],
        color: palette[i % palette.length],
        rotY: seededRand(i * 5.3) * Math.PI * 2,
      });
    }
    return list;
  }, [ecosystemMode]);

  const seagrassGeo = useMemo(() => {
    const bladeCount = 420;
    const baseBlade = new THREE.PlaneGeometry(0.14, 2.1, 1, 5);
    baseBlade.translate(0, 1.05, 0);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = baseBlade.index;
    geo.attributes.position = baseBlade.attributes.position;
    geo.attributes.uv = baseBlade.attributes.uv;

    const offsets = new Float32Array(bladeCount * 3);
    const scales = new Float32Array(bladeCount);
    const phases = new Float32Array(bladeCount);

    for (let i = 0; i < bladeCount; i++) {
      const gx = (seededRand(i * 3.3 + 40) - 0.5) * 58;
      const gz = (seededRand(i * 6.1 + 80) - 0.5) * 58;
      const gy = getSeafloorHeight(gx, gz, 20);
      offsets[i * 3] = gx;
      offsets[i * 3 + 1] = gy - 0.1;
      offsets[i * 3 + 2] = gz;
      scales[i] = 0.6 + seededRand(i * 8.9) * 1.1;
      phases[i] = seededRand(i * 1.7) * Math.PI * 2;
    }

    geo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 3));
    geo.setAttribute('aScale', new THREE.InstancedBufferAttribute(scales, 1));
    geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));
    geo.instanceCount = bladeCount;
    return geo;
  }, []);

  useFrame((state) => {
    if (grassShaderRef.current) {
      grassShaderRef.current.uniforms.uTime.value = state.clock.elapsedTime;
      grassShaderRef.current.uniforms.uFade.value = Math.max(
        0,
        Math.min(1, 1 - (depth - 140) / 130)
      );
    }
  });

  if (depth > 280) return null;

  const verticalOffset = -Math.max(0, depth - 35) * 0.08;
  const fade = Math.max(0, Math.min(1, 1 - (depth - 140) / 130));

  return (
    <group position={[0, verticalOffset, 0]}>
      {/* Swaying seagrass meadow */}
      <mesh geometry={seagrassGeo} frustumCulled={false}>
        <shaderMaterial
          ref={grassShaderRef}
          side={THREE.DoubleSide}
          transparent
          uniforms={{
            uTime: { value: 0 },
            uFade: { value: fade },
            uColorBase: {
              value: new THREE.Color(ecosystemMode === 'healthy' ? '#1e5e46' : '#2a4d3f'),
            },
            uColorTip: {
              value: new THREE.Color(ecosystemMode === 'healthy' ? '#4ea874' : '#588267'),
            },
          }}
          vertexShader={`
            attribute vec3 aOffset;
            attribute float aScale;
            attribute float aPhase;
            varying vec2 vUv;
            uniform float uTime;
            void main() {
              vUv = uv;
              vec3 pos = position;
              pos.y *= aScale;
              float sway = sin(uTime * 1.45 + aPhase + aOffset.x * 0.25) * pow(uv.y, 1.7) * 0.55;
              float swayZ = cos(uTime * 1.1 + aPhase * 1.3 + aOffset.z * 0.25) * pow(uv.y, 1.7) * 0.28;
              pos.x += sway;
              pos.z += swayZ;
              vec3 worldPos = pos + aOffset;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(worldPos, 1.0);
            }
          `}
          fragmentShader={`
            varying vec2 vUv;
            uniform vec3 uColorBase;
            uniform vec3 uColorTip;
            uniform float uFade;
            void main() {
              vec3 col = mix(uColorBase, uColorTip, vUv.y);
              gl_FragColor = vec4(col, uFade * 0.95);
            }
          `}
        />
      </mesh>

      {/* Reef corals anchored to seabed */}
      {corals.map((c, idx) => (
        <group key={idx} position={[c.x, c.y, c.z]} rotation={[0, c.rotY, 0]} scale={c.scale}>
          {c.kind === 'brain' && (
            <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
              <icosahedronGeometry args={[0.75, 2]} />
              <meshStandardMaterial
                color={c.color}
                roughness={0.85}
                metalness={0.04}
                transparent={fade < 0.99}
                opacity={fade}
              />
            </mesh>
          )}
          {c.kind === 'branching' && (
            <group>
              {[0, 1, 2, 3].map((b) => (
                <group
                  key={b}
                  rotation={[0.28 * (b % 2 === 0 ? 1 : -1), (b * Math.PI) / 2, 0.32]}
                >
                  <mesh position={[0, 0.55, 0]} castShadow>
                    <cylinderGeometry args={[0.07, 0.14, 1.15, 7]} />
                    <meshStandardMaterial
                      color={c.color}
                      roughness={0.78}
                      transparent={fade < 0.99}
                      opacity={fade}
                    />
                  </mesh>
                  <mesh position={[0.14, 1.05, 0]} rotation={[0, 0, -0.45]}>
                    <cylinderGeometry args={[0.04, 0.08, 0.55, 6]} />
                    <meshStandardMaterial
                      color={c.color}
                      roughness={0.78}
                      transparent={fade < 0.99}
                      opacity={fade}
                    />
                  </mesh>
                </group>
              ))}
            </group>
          )}
          {c.kind === 'fan' && (
            <mesh position={[0, 0.75, 0]} rotation={[0, 0, 0.1]} castShadow>
              <cylinderGeometry args={[0.7, 0.12, 1.2, 8, 1, false, 0, Math.PI * 0.9]} />
              <meshStandardMaterial
                color={c.color}
                roughness={0.82}
                side={THREE.DoubleSide}
                transparent={fade < 0.99}
                opacity={fade}
              />
            </mesh>
          )}
        </group>
      ))}
    </group>
  );
}

interface AnimalAgent {
  id: string;
  animalType: string;
  minDepth: number;
  maxDepth: number;
  anchor: [number, number, number];
  orbitRadiusX: number;
  orbitRadiusZ: number;
  speed: number;
  phase: number;
  scale: number;
  benthic?: boolean;
  schoolOffset?: [number, number, number];
}

function MarineAnimalMesh({
  agent,
  depth,
  index,
  pollutionLevels,
  onSelect,
}: {
  agent: AnimalAgent;
  depth: number;
  index: number;
  pollutionLevels: PollutionLevels;
  onSelect: (info: SelectedSpeciesInfo) => void;
}) {
  const rootRef = useRef<THREE.Group>(null);
  const tailRef = useRef<THREE.Group>(null);
  const leftWingRef = useRef<THREE.Group>(null);
  const rightWingRef = useRef<THREE.Group>(null);
  const bellRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);

  const visible = depth >= agent.minDepth && depth <= agent.maxDepth;

  // Scientific impact flags per organism
  const isTrappedByNet =
    pollutionLevels.fishing > 0 &&
    (agent.animalType === 'ray' ||
      agent.animalType === 'shark' ||
      agent.animalType === 'squid' ||
      (agent.animalType === 'fish' && index % 4 === 0));
  const isPlasticExposed =
    pollutionLevels.plastic > 0 &&
    (agent.animalType === 'turtle' || (agent.animalType === 'fish' && index % 3 === 1));
  const isChemStressed = pollutionLevels.chemical > 0;
  const isOilImpacted = pollutionLevels.oil > 0 && depth < 300;
  const isMicroplasticBio =
    pollutionLevels.microplastics > 0 &&
    (agent.animalType === 'ray' ||
      agent.animalType === 'whale' ||
      agent.animalType === 'fish' ||
      agent.animalType === 'lanternfish');

  useFrame((state) => {
    if (!rootRef.current || !visible) return;
    const speedFactor = isTrappedByNet ? 0.16 : isChemStressed ? 0.55 : 1.0;
    const t = state.clock.elapsedTime * agent.speed * speedFactor + agent.phase;

    let nx: number;
    let ny: number;
    let nz: number;
    let dx: number;
    let dz: number;

    if (agent.benthic) {
      nx = agent.anchor[0] + Math.sin(t * 0.25) * 4.5;
      nz = agent.anchor[2] + Math.cos(t * 0.2) * 4.5;
      const floorY = getSeafloorHeight(nx, nz, depth);
      ny =
        floorY +
        (agent.animalType === 'sea_cucumber'
          ? 0.28
          : agent.animalType === 'octopus'
            ? 0.9 + Math.sin(t * 1.1) * 0.35
            : agent.animalType === 'seahorse'
              ? 1.5 + Math.sin(t * 1.9) * 0.45
              : 1.3 + Math.sin(t * 1.4) * 0.35);
      dx = Math.cos(t * 0.25) * 4.5 * 0.25;
      dz = -Math.sin(t * 0.2) * 4.5 * 0.2;
    } else {
      const so = agent.schoolOffset ?? [0, 0, 0];
      const radiusScale = isTrappedByNet ? 0.18 : 1.0;
      nx = agent.anchor[0] + Math.cos(t) * agent.orbitRadiusX * radiusScale + so[0];
      nz = agent.anchor[2] + Math.sin(t) * agent.orbitRadiusZ * radiusScale + so[2];
      const oilDrop = isOilImpacted ? -2.2 : 0;
      const chemJitter = isChemStressed ? Math.sin(state.clock.elapsedTime * 7 + index) * 0.18 : 0;
      ny = agent.anchor[1] + Math.sin(t * 1.7) * 1.1 + so[1] + oilDrop + chemJitter;
      dx = -Math.sin(t) * agent.orbitRadiusX;
      dz = Math.cos(t) * agent.orbitRadiusZ;
    }

    rootRef.current.position.set(nx, ny, nz);

    if (agent.animalType === 'jellyfish' || agent.animalType === 'seahorse') {
      rootRef.current.rotation.set(
        Math.sin(t * 0.7) * 0.08,
        agent.animalType === 'seahorse' ? Math.atan2(dx, dz) : t * 0.2,
        Math.cos(t * 0.6) * 0.08
      );
      if (bellRef.current) {
        const pulse = 1 + Math.sin(state.clock.elapsedTime * 2.6 + agent.phase) * 0.14;
        bellRef.current.scale.set(pulse, 1 / Math.sqrt(pulse), pulse);
      }
    } else {
      const heading = Math.atan2(dx, dz);
      rootRef.current.rotation.y = heading;
    }

    if (tailRef.current) {
      if (agent.animalType === 'whale') {
        // Horizontal tail fluke undulates vertically
        tailRef.current.rotation.x = Math.sin(state.clock.elapsedTime * 1.8 + agent.phase) * 0.28;
      } else {
        const tailFreq = isTrappedByNet || isChemStressed ? 11.5 : 6.5;
        tailRef.current.rotation.y = Math.sin(state.clock.elapsedTime * tailFreq + agent.phase) * 0.36;
      }
    }

    if (leftWingRef.current && rightWingRef.current) {
      const flapSpeed = agent.animalType === 'whale' ? 1.4 : isTrappedByNet ? 5.2 : 2.8;
      const flapAmp = agent.animalType === 'turtle' ? 0.48 : 0.36;
      const flap = Math.sin(state.clock.elapsedTime * flapSpeed + agent.phase) * flapAmp;
      leftWingRef.current.rotation.z = flap;
      rightWingRef.current.rotation.z = -flap;
    }
  });

  if (!visible) return null;

  const meta = SPECIES_CATALOG[agent.animalType] ?? SPECIES_CATALOG.fish;

  const handleClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    onSelect({
      kind: 'species',
      ...meta,
      observedDepth: Math.round(depth),
    });
  };

  return (
    <group
      ref={rootRef}
      scale={agent.scale}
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
      {/* Reef Damselfish / Lanternfish / Grenadier / Snailfish silhouettes */}
      {(agent.animalType === 'fish' ||
        agent.animalType === 'lanternfish' ||
        agent.animalType === 'grenadier' ||
        agent.animalType === 'snailfish') && (
        <group>
          <mesh scale={[0.42, 0.56, 1.15]} castShadow>
            <sphereGeometry args={[0.5, 14, 12]} />
            <meshStandardMaterial
              color={
                agent.animalType === 'fish'
                  ? '#4ecdc4'
                  : agent.animalType === 'lanternfish'
                    ? '#8aa8c7'
                    : agent.animalType === 'grenadier'
                      ? '#55606e'
                      : '#d6c8cc'
              }
              roughness={agent.animalType === 'snailfish' ? 0.25 : 0.38}
              metalness={agent.animalType === 'lanternfish' ? 0.72 : 0.15}
              transparent={agent.animalType === 'snailfish'}
              opacity={agent.animalType === 'snailfish' ? 0.84 : 1}
              emissive={hovered ? '#64ffda' : '#000000'}
              emissiveIntensity={hovered ? 0.35 : 0}
            />
          </mesh>
          {/* Dorsal fin */}
          <mesh position={[0, 0.3, -0.05]} rotation={[-0.4, 0, 0]}>
            <coneGeometry args={[0.06, 0.36, 4]} />
            <meshStandardMaterial color={agent.animalType === 'fish' ? '#f59e0b' : '#7b92ad'} />
          </mesh>
          {/* Tail fin */}
          <group ref={tailRef} position={[0, 0, -0.55]}>
            <mesh position={[0, 0, -0.22]} rotation={[Math.PI / 2, 0, 0]} scale={[0.14, 0.45, 0.45]}>
              <coneGeometry args={[0.6, 0.7, 4]} />
              <meshStandardMaterial color={agent.animalType === 'fish' ? '#38bdf8' : '#7b92ad'} />
            </mesh>
          </group>
          {/* Photophore strip on lanternfish */}
          {agent.animalType === 'lanternfish' && (
            <mesh position={[0, -0.18, 0.05]}>
              <boxGeometry args={[0.08, 0.05, 0.65]} />
              <meshBasicMaterial color="#5efce8" />
            </mesh>
          )}
        </group>
      )}

      {/* Realistic Sculpted Green Sea Turtle */}
      {agent.animalType === 'turtle' && (
        <group>
          {/* Upper domed carapace */}
          <mesh position={[0, 0.08, 0]} scale={[0.92, 0.34, 1.24]} castShadow>
            <sphereGeometry args={[0.82, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
            <meshStandardMaterial
              color="#4f6d3f"
              roughness={0.64}
              emissive={hovered ? '#64ffda' : '#000000'}
              emissiveIntensity={hovered ? 0.25 : 0}
            />
          </mesh>
          {/* Carapace scute ridge plates */}
          {[-0.38, 0, 0.38].map((zOff, sIdx) => (
            <mesh key={sIdx} position={[0, 0.27 - Math.abs(zOff) * 0.12, zOff]} scale={[0.42, 0.1, 0.28]}>
              <dodecahedronGeometry args={[0.7, 0]} />
              <meshStandardMaterial color="#3c542f" roughness={0.72} />
            </mesh>
          ))}
          {/* Shell marginal rim */}
          <mesh position={[0, 0.04, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.94, 1.26, 0.45]}>
            <torusGeometry args={[0.76, 0.08, 8, 22]} />
            <meshStandardMaterial color="#9c8b53" roughness={0.68} />
          </mesh>
          {/* Pale cream plastron belly */}
          <mesh position={[0, -0.04, 0]} scale={[0.84, 0.16, 1.14]}>
            <sphereGeometry args={[0.78, 16, 10]} />
            <meshStandardMaterial color="#d9cfa1" roughness={0.7} />
          </mesh>
          {/* Neck & sculpted head with eyes */}
          <mesh position={[0, 0.06, 0.96]} rotation={[Math.PI / 2.2, 0, 0]}>
            <cylinderGeometry args={[0.14, 0.19, 0.36, 10]} />
            <meshStandardMaterial color="#688450" roughness={0.62} />
          </mesh>
          <mesh position={[0, 0.1, 1.22]} scale={[0.24, 0.2, 0.3]}>
            <sphereGeometry args={[0.78, 14, 12]} />
            <meshStandardMaterial color="#6e8c54" roughness={0.58} />
          </mesh>
          <mesh position={[-0.14, 0.16, 1.32]}>
            <sphereGeometry args={[0.04, 8, 8]} />
            <meshStandardMaterial color="#111827" roughness={0.2} />
          </mesh>
          <mesh position={[0.14, 0.16, 1.32]}>
            <sphereGeometry args={[0.04, 8, 8]} />
            <meshStandardMaterial color="#111827" roughness={0.2} />
          </mesh>
          {/* Swept paddle-shaped front flippers */}
          <group ref={leftWingRef} position={[-0.64, -0.02, 0.44]}>
            <mesh position={[-0.55, 0, -0.18]} rotation={[0.08, 0.42, -0.05]} scale={[1.22, 0.07, 0.34]}>
              <coneGeometry args={[0.56, 1.15, 6]} />
              <meshStandardMaterial color="#5c7a47" roughness={0.62} />
            </mesh>
          </group>
          <group ref={rightWingRef} position={[0.64, -0.02, 0.44]}>
            <mesh position={[0.55, 0, -0.18]} rotation={[0.08, -0.42, 0.05]} scale={[1.22, 0.07, 0.34]}>
              <coneGeometry args={[0.56, 1.15, 6]} />
              <meshStandardMaterial color="#5c7a47" roughness={0.62} />
            </mesh>
          </group>
          {/* Rear hind flippers & short tail */}
          <mesh position={[-0.45, -0.04, -0.88]} rotation={[0, -0.5, 0]} scale={[0.52, 0.06, 0.24]}>
            <sphereGeometry args={[0.55, 10, 8]} />
            <meshStandardMaterial color="#536e40" roughness={0.68} />
          </mesh>
          <mesh position={[0.45, -0.04, -0.88]} rotation={[0, 0.5, 0]} scale={[0.52, 0.06, 0.24]}>
            <sphereGeometry args={[0.55, 10, 8]} />
            <meshStandardMaterial color="#536e40" roughness={0.68} />
          </mesh>
          <mesh position={[0, -0.03, -1.06]} rotation={[-Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.07, 0.28, 6]} />
            <meshStandardMaterial color="#536e40" />
          </mesh>
        </group>
      )}

      {/* Blacktip Reef Shark */}
      {agent.animalType === 'shark' && (
        <group>
          <mesh scale={[0.46, 0.48, 1.85]} castShadow>
            <sphereGeometry args={[0.68, 18, 14]} />
            <meshStandardMaterial
              color="#64748b"
              roughness={0.36}
              metalness={0.18}
              emissive={hovered ? '#64ffda' : '#000000'}
              emissiveIntensity={hovered ? 0.28 : 0}
            />
          </mesh>
          {/* Pale ventral belly */}
          <mesh position={[0, -0.14, 0.08]} scale={[0.38, 0.28, 1.55]}>
            <sphereGeometry args={[0.64, 14, 10]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.45} />
          </mesh>
          {/* Pointed snout */}
          <mesh position={[0, 0, 1.15]} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.28, 0.68, 12]} />
            <meshStandardMaterial color="#64748b" roughness={0.38} />
          </mesh>
          {/* Tall curved dorsal fin */}
          <mesh position={[0, 0.55, -0.05]} rotation={[-0.36, 0, 0]} scale={[0.12, 0.72, 0.42]}>
            <coneGeometry args={[0.65, 1.0, 4]} />
            <meshStandardMaterial color="#475569" roughness={0.42} />
          </mesh>
          {/* Swept pectoral fins */}
          <mesh position={[-0.48, -0.12, 0.28]} rotation={[0.15, 0.35, -0.35]} scale={[0.85, 0.06, 0.35]}>
            <coneGeometry args={[0.5, 1.0, 4]} />
            <meshStandardMaterial color="#475569" roughness={0.42} />
          </mesh>
          <mesh position={[0.48, -0.12, 0.28]} rotation={[0.15, -0.35, 0.35]} scale={[0.85, 0.06, 0.35]}>
            <coneGeometry args={[0.5, 1.0, 4]} />
            <meshStandardMaterial color="#475569" roughness={0.42} />
          </mesh>
          {/* Sweeping caudal tail */}
          <group ref={tailRef} position={[0, 0, -1.15]}>
            <mesh position={[0, 0.2, -0.35]} rotation={[-0.55, 0, 0]} scale={[0.1, 0.78, 0.38]}>
              <coneGeometry args={[0.55, 1.0, 4]} />
              <meshStandardMaterial color="#475569" />
            </mesh>
            <mesh position={[0, -0.16, -0.26]} rotation={[2.45, 0, 0]} scale={[0.08, 0.46, 0.26]}>
              <coneGeometry args={[0.45, 0.8, 4]} />
              <meshStandardMaterial color="#475569" />
            </mesh>
          </group>
        </group>
      )}

      {/* Majestic Humpback Whale */}
      {agent.animalType === 'whale' && (
        <group>
          <mesh scale={[0.88, 0.78, 2.7]} castShadow>
            <sphereGeometry args={[0.85, 22, 16]} />
            <meshStandardMaterial
              color="#25364a"
              roughness={0.48}
              emissive={hovered ? '#64ffda' : '#000000'}
              emissiveIntensity={hovered ? 0.25 : 0}
            />
          </mesh>
          {/* Grooved pale throat/belly */}
          <mesh position={[0, -0.26, 0.55]} scale={[0.68, 0.45, 1.7]}>
            <sphereGeometry args={[0.8, 16, 12]} />
            <meshStandardMaterial color="#a8bac9" roughness={0.55} />
          </mesh>
          {/* Long pectoral fins */}
          <group ref={leftWingRef} position={[-0.72, -0.2, 0.55]}>
            <mesh position={[-1.05, 0, -0.25]} rotation={[0.08, 0.38, -0.12]} scale={[1.65, 0.08, 0.42]}>
              <sphereGeometry args={[0.68, 12, 8]} />
              <meshStandardMaterial color="#33485e" roughness={0.5} />
            </mesh>
          </group>
          <group ref={rightWingRef} position={[0.72, -0.2, 0.55]}>
            <mesh position={[1.05, 0, -0.25]} rotation={[0.08, -0.38, 0.12]} scale={[1.65, 0.08, 0.42]}>
              <sphereGeometry args={[0.68, 12, 8]} />
              <meshStandardMaterial color="#33485e" roughness={0.5} />
            </mesh>
          </group>
          {/* Small dorsal hump */}
          <mesh position={[0, 0.66, -0.65]} rotation={[-0.4, 0, 0]} scale={[0.18, 0.32, 0.4]}>
            <coneGeometry args={[0.5, 0.8, 5]} />
            <meshStandardMaterial color="#1f2e40" />
          </mesh>
          {/* Horizontal tail fluke */}
          <group ref={tailRef} position={[0, 0.02, -2.2]}>
            <mesh position={[0, 0, -0.32]} scale={[1.35, 0.08, 0.55]}>
              <boxGeometry args={[1.2, 0.5, 0.9]} />
              <meshStandardMaterial color="#1f2e40" roughness={0.48} />
            </mesh>
          </group>
        </group>
      )}

      {/* Realistic Swimming Common Reef Octopus */}
      {agent.animalType === 'octopus' && (
        <group>
          {/* Organic pear-shaped mantle tilted back in swimming pose */}
          <mesh
            geometry={OCTOPUS_GEOS.mantleGeo}
            position={[0, 0.14, 0.12]}
            rotation={[-0.75, 0, 0]}
            castShadow
          >
            <meshStandardMaterial
              color="#9a4433"
              roughness={0.54}
              metalness={0.04}
              emissive={hovered ? '#64ffda' : '#000000'}
              emissiveIntensity={hovered ? 0.25 : 0}
            />
          </mesh>
          {/* Sculpted head collar + brow ridges + horizontal-pupil eyes */}
          <mesh position={[0, -0.02, 0.18]} scale={[1.05, 0.72, 0.92]}>
            <sphereGeometry args={[0.28, 14, 12]} />
            <meshStandardMaterial color="#8c3b2c" roughness={0.56} />
          </mesh>
          <mesh position={[-0.2, 0.08, 0.3]}>
            <sphereGeometry args={[0.072, 10, 8]} />
            <meshStandardMaterial color="#d4a359" roughness={0.25} />
          </mesh>
          <mesh position={[0.2, 0.08, 0.3]}>
            <sphereGeometry args={[0.072, 10, 8]} />
            <meshStandardMaterial color="#d4a359" roughness={0.25} />
          </mesh>
          <mesh position={[-0.22, 0.08, 0.355]} scale={[1.2, 0.45, 0.5]}>
            <sphereGeometry args={[0.035, 8, 6]} />
            <meshStandardMaterial color="#111827" />
          </mesh>
          <mesh position={[0.22, 0.08, 0.355]} scale={[1.2, 0.45, 0.5]}>
            <sphereGeometry args={[0.035, 8, 6]} />
            <meshStandardMaterial color="#111827" />
          </mesh>
          {/* Siphon funnel */}
          <mesh position={[0.22, -0.1, 0.05]} rotation={[0.4, 0.3, -0.6]}>
            <cylinderGeometry args={[0.045, 0.07, 0.24, 8]} />
            <meshStandardMaterial color="#a8503e" roughness={0.6} />
          </mesh>
          {/* 8 undulating curved TubeGeometry arms trailing gracefully */}
          <group ref={tailRef} position={[0, -0.08, 0.08]}>
            {OCTOPUS_GEOS.tentacleGeos.map((geo, armIdx) => {
              const ang = ((armIdx - 3.5) / 7) * 1.45;
              const pitch = (armIdx % 2 === 0 ? 0.16 : -0.12);
              return (
                <mesh
                  key={armIdx}
                  geometry={geo}
                  position={[Math.sin(ang) * 0.16, pitch * 0.4, 0]}
                  rotation={[pitch, ang, 0]}
                >
                  <meshStandardMaterial color="#a64b39" roughness={0.58} />
                </mesh>
              );
            })}
          </group>
        </group>
      )}

      {/* Realistic Swimming Lined Seahorse */}
      {agent.animalType === 'seahorse' && (
        <group scale={1.15}>
          {/* Continuous S-curved bony spine + coiled tail */}
          <mesh geometry={SEAHORSE_GEOS.spineGeo} castShadow>
            <meshStandardMaterial
              color="#b58338"
              roughness={0.58}
              emissive={hovered ? '#64ffda' : '#000000'}
              emissiveIntensity={hovered ? 0.28 : 0}
            />
          </mesh>
          {/* Sculpted armored chest/abdomen */}
          <mesh geometry={SEAHORSE_GEOS.chestGeo} position={[0, 0.08, 0.1]} rotation={[0.18, 0, 0]}>
            <meshStandardMaterial color="#c99746" roughness={0.52} />
          </mesh>
          {/* Bony segment rings along torso */}
          {[-0.14, -0.03, 0.08, 0.19].map((yPos, rIdx) => (
            <mesh key={rIdx} position={[0, yPos, 0.1]} rotation={[Math.PI / 2 + 0.18, 0, 0]}>
              <torusGeometry args={[0.125 - Math.abs(yPos) * 0.25, 0.014, 6, 14]} />
              <meshStandardMaterial color="#8c6223" roughness={0.65} />
            </mesh>
          ))}
          {/* Equine head, coronet crest & elongated tubular snout */}
          <mesh position={[0, 0.64, 0.11]} scale={[0.85, 1.05, 1.15]}>
            <sphereGeometry args={[0.12, 12, 10]} />
            <meshStandardMaterial color="#bd8c3e" roughness={0.52} />
          </mesh>
          <mesh position={[0, 0.77, 0.08]} rotation={[-0.3, 0, 0]}>
            <coneGeometry args={[0.065, 0.12, 5]} />
            <meshStandardMaterial color="#966c2a" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.6, 0.27]} rotation={[Math.PI / 2 + 0.15, 0, 0]}>
            <cylinderGeometry args={[0.024, 0.044, 0.26, 10]} />
            <meshStandardMaterial color="#c99746" roughness={0.5} />
          </mesh>
          {/* Dark eyes */}
          <mesh position={[-0.085, 0.66, 0.15]}>
            <sphereGeometry args={[0.024, 8, 8]} />
            <meshStandardMaterial color="#111827" roughness={0.15} />
          </mesh>
          <mesh position={[0.085, 0.66, 0.15]}>
            <sphereGeometry args={[0.024, 8, 8]} />
            <meshStandardMaterial color="#111827" roughness={0.15} />
          </mesh>
          {/* Translucent fluttering dorsal fin */}
          <group ref={tailRef} position={[0, 0.12, -0.02]}>
            <mesh position={[0, 0, -0.09]} scale={[0.025, 0.24, 0.16]}>
              <sphereGeometry args={[0.6, 8, 8]} />
              <meshStandardMaterial color="#ebd296" transparent opacity={0.65} roughness={0.3} />
            </mesh>
          </group>
        </group>
      )}

      {/* Reef Manta Ray */}
      {agent.animalType === 'ray' && (
        <group>
          <mesh scale={[0.65, 0.16, 1.0]} castShadow>
            <sphereGeometry args={[0.85, 16, 10]} />
            <meshStandardMaterial
              color="#283848"
              roughness={0.45}
              emissive={hovered ? '#64ffda' : '#000000'}
              emissiveIntensity={hovered ? 0.25 : 0}
            />
          </mesh>
          <group ref={leftWingRef} position={[-0.35, 0, 0]}>
            <mesh position={[-0.75, 0, -0.1]} rotation={[0, 0.25, 0]} scale={[1.35, 0.07, 0.78]}>
              <coneGeometry args={[0.7, 1.2, 4]} />
              <meshStandardMaterial color="#2f4254" roughness={0.48} />
            </mesh>
          </group>
          <group ref={rightWingRef} position={[0.35, 0, 0]}>
            <mesh position={[0.75, 0, -0.1]} rotation={[0, -0.25, 0]} scale={[1.35, 0.07, 0.78]}>
              <coneGeometry args={[0.7, 1.2, 4]} />
              <meshStandardMaterial color="#2f4254" roughness={0.48} />
            </mesh>
          </group>
          <mesh position={[0, 0, -1.2]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.02, 0.05, 1.3, 6]} />
            <meshStandardMaterial color="#243342" />
          </mesh>
        </group>
      )}

      {/* Translucent Bioluminescent Jellyfish (richer bell + inner core + 8 tentacles) */}
      {agent.animalType === 'jellyfish' && (
        <group>
          <mesh ref={bellRef}>
            <sphereGeometry args={[0.72, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
            <meshStandardMaterial
              color="#c084fc"
              emissive="#6366f1"
              emissiveIntensity={hovered ? 1.5 : 0.72}
              transparent
              opacity={0.6}
              roughness={0.16}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh position={[0, 0.22, 0]}>
            <sphereGeometry args={[0.32, 12, 10]} />
            <meshStandardMaterial color="#f472b6" emissive="#ec4899" emissiveIntensity={0.65} transparent opacity={0.55} />
          </mesh>
          {[0, 1, 2, 3, 4, 5, 6, 7].map((k) => {
            const ang = (k * Math.PI * 2) / 8;
            return (
              <mesh
                key={k}
                position={[Math.cos(ang) * 0.36, -0.82, Math.sin(ang) * 0.36]}
                rotation={[0.07, 0, Math.sin(ang) * 0.1]}
              >
                <cylinderGeometry args={[0.022, 0.006, 1.65, 6]} />
                <meshStandardMaterial
                  color="#e9d5ff"
                  emissive="#818cf8"
                  emissiveIntensity={0.5}
                  transparent
                  opacity={0.5}
                />
              </mesh>
            );
          })}
        </group>
      )}

      {/* Deep-Sea Anglerfish with glowing bioluminescent esca lure */}
      {agent.animalType === 'anglerfish' && (
        <group>
          <mesh scale={[0.78, 0.72, 0.95]}>
            <sphereGeometry args={[0.7, 16, 12]} />
            <meshStandardMaterial
              color="#1b1a24"
              roughness={0.78}
              emissive={hovered ? '#38bdf8' : '#000000'}
              emissiveIntensity={hovered ? 0.3 : 0}
            />
          </mesh>
          <group ref={tailRef} position={[0, 0, -0.65]}>
            <mesh position={[0, 0, -0.35]} rotation={[Math.PI / 2, 0, 0]} scale={[0.16, 0.55, 0.55]}>
              <coneGeometry args={[0.6, 0.8, 4]} />
              <meshStandardMaterial color="#252330" roughness={0.8} />
            </mesh>
          </group>
          {/* Illicium stalk + glowing esca */}
          <mesh position={[0, 0.55, 0.55]} rotation={[0.72, 0, 0]}>
            <cylinderGeometry args={[0.018, 0.03, 0.95, 6]} />
            <meshStandardMaterial color="#2c2a38" />
          </mesh>
          <mesh position={[0, 0.84, 0.96]}>
            <sphereGeometry args={[0.11, 10, 10]} />
            <meshBasicMaterial color="#64ffda" />
          </mesh>
          <pointLight position={[0, 0.84, 0.96]} color="#64ffda" intensity={1.8} distance={7.5} />
        </group>
      )}

      {/* Deep-Sea Glass Squid */}
      {agent.animalType === 'squid' && (
        <group>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.32, 1.35, 12]} />
            <meshStandardMaterial
              color="#93c5fd"
              emissive="#3b82f6"
              emissiveIntensity={hovered ? 1.0 : 0.45}
              transparent
              opacity={0.55}
              roughness={0.2}
            />
          </mesh>
          <group ref={tailRef} position={[0, 0, -0.65]}>
            {[0, 1, 2, 3].map((tIdx) => (
              <mesh
                key={tIdx}
                position={[
                  Math.cos((tIdx * Math.PI) / 2) * 0.14,
                  Math.sin((tIdx * Math.PI) / 2) * 0.14,
                  -0.45,
                ]}
                rotation={[Math.PI / 2, 0, 0]}
              >
                <cylinderGeometry args={[0.012, 0.032, 0.9, 6]} />
                <meshStandardMaterial color="#bfdbfe" transparent opacity={0.5} />
              </mesh>
            ))}
          </group>
        </group>
      )}

      {/* Abyssal Sea Cucumber */}
      {agent.animalType === 'sea_cucumber' && (
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <capsuleGeometry args={[0.26, 0.85, 6, 12]} />
          <meshStandardMaterial
            color="#6b4e6e"
            roughness={0.85}
            emissive={hovered ? '#64ffda' : '#000000'}
            emissiveIntensity={hovered ? 0.35 : 0}
          />
        </mesh>
      )}

      {/* Visual indicators of scientifically supported pollution impacts */}
      {isTrappedByNet && (
        <mesh rotation={[0.4, 0.3, 0.2]}>
          <torusKnotGeometry args={[0.95, 0.03, 28, 5, 2, 3]} />
          <meshStandardMaterial color="#f59e0b" wireframe emissive="#d97706" emissiveIntensity={0.6} />
        </mesh>
      )}

      {isPlasticExposed && (
        <mesh position={[0.55, 0.25, 0.85]} scale={[0.45, 0.55, 0.28]}>
          <dodecahedronGeometry args={[0.35, 1]} />
          <meshStandardMaterial color="#e2e8f0" transparent opacity={0.55} side={THREE.DoubleSide} />
        </mesh>
      )}

      {isMicroplasticBio && (
        <mesh>
          <sphereGeometry args={[0.92, 12, 10]} />
          <meshBasicMaterial color="#2dd4bf" wireframe transparent opacity={0.22} />
        </mesh>
      )}

      {hovered && (
        <Html position={[0, 1.4, 0]} center distanceFactor={14}>
          <div className="px-2.5 py-1 rounded-md bg-[#020c1b]/90 border border-[#64ffda]/50 text-[#64ffda] text-xs whitespace-nowrap pointer-events-none shadow-lg">
            {meta.commonName}
            {isTrappedByNet ? ' · Entangled in Net' : isPlasticExposed ? ' · Plastic Risk' : isChemStressed ? ' · Chemical Stress' : isMicroplasticBio ? ' · Microplastic Intake' : ''}
          </div>
        </Html>
      )}
    </group>
  );
}

export function MarineEcosystem({
  depth,
  showMarineLife,
  showPlants,
  ecosystemMode,
  pollutionLevels,
  onSelectSpecies,
}: MarineEcosystemProps) {
  const agents = useMemo<AnimalAgent[]>(() => {
    const list: AnimalAgent[] = [];
    const schoolMultiplier = ecosystemMode === 'healthy' ? 14 : 9;

    // 1. Sunlight Zone schooling reef damselfish (0–200m)
    for (let i = 0; i < schoolMultiplier; i++) {
      list.push({
        id: `fish_${i}`,
        animalType: 'fish',
        minDepth: 0,
        maxDepth: 220,
        anchor: [-3, -4.5, -6],
        orbitRadiusX: 11,
        orbitRadiusZ: 9,
        speed: 0.35,
        phase: 0.25,
        scale: 0.65 + (i % 3) * 0.12,
        schoolOffset: [
          Math.sin(i * 1.9) * 3.2,
          Math.cos(i * 2.3) * 1.6,
          Math.cos(i * 1.3) * 3.0,
        ],
      });
    }

    // 2. Sea Turtles (visible throughout exploration view)
    for (let i = 0; i < (ecosystemMode === 'healthy' ? 3 : 2); i++) {
      list.push({
        id: `turtle_${i}`,
        animalType: 'turtle',
        minDepth: 0,
        maxDepth: 11000,
        anchor: [i === 0 ? 3.5 : -9, -2.5 + i * 2, -4 - i * 7],
        orbitRadiusX: 12,
        orbitRadiusZ: 10,
        speed: 0.15 + i * 0.03,
        phase: i * 2.1,
        scale: 1.05,
      });
    }

    // 3. Manta Rays
    for (let i = 0; i < 2; i++) {
      list.push({
        id: `ray_${i}`,
        animalType: 'ray',
        minDepth: 0,
        maxDepth: 11000,
        anchor: [-4 + i * 10, 1 + i * 2, -9],
        orbitRadiusX: 17,
        orbitRadiusZ: 14,
        speed: 0.11 + i * 0.02,
        phase: i * 3.1,
        scale: 1.25,
      });
    }

    // 4. Blacktip Reef Sharks patrolling mid-water
    for (let i = 0; i < 2; i++) {
      list.push({
        id: `shark_${i}`,
        animalType: 'shark',
        minDepth: 0,
        maxDepth: 11000,
        anchor: [i === 0 ? -7 : 8, 0.5 + i * 1.5, -10 - i * 5],
        orbitRadiusX: 16,
        orbitRadiusZ: 13,
        speed: 0.22 + i * 0.04,
        phase: i * 2.8,
        scale: 1.15,
      });
    }

    // 5. Humpback Whale cruising majestically in upper open water
    list.push({
      id: 'whale_0',
      animalType: 'whale',
      minDepth: 0,
      maxDepth: 11000,
      anchor: [0, 5.5, -16],
      orbitRadiusX: 22,
      orbitRadiusZ: 16,
      speed: 0.065,
      phase: 0.9,
      scale: 2.15,
    });

    // 6. Swimming Octopuses & Seahorses gliding gracefully in mid-water above reef
    for (let i = 0; i < 2; i++) {
      list.push({
        id: `octopus_${i}`,
        animalType: 'octopus',
        minDepth: 0,
        maxDepth: 11000,
        anchor: [i === 0 ? -5.5 : 7.0, -2.5 + i * 1.8, -5.0 - i * 4.0],
        orbitRadiusX: 9.5,
        orbitRadiusZ: 8.5,
        speed: 0.14 + i * 0.03,
        phase: i * 2.2,
        scale: 1.05,
      });
    }
    for (let i = 0; i < 4; i++) {
      list.push({
        id: `seahorse_${i}`,
        animalType: 'seahorse',
        minDepth: 0,
        maxDepth: 11000,
        anchor: [(i - 1.5) * 4.5, -4.5 + (i % 2) * 1.6, -2.5 - (i % 2) * 4.5],
        orbitRadiusX: 5.5,
        orbitRadiusZ: 4.5,
        speed: 0.18 + (i % 2) * 0.04,
        phase: i * 1.5,
        scale: 1.0,
      });
    }

    // 7. Jellyfish visible in single view as well as deeper waters
    for (let i = 0; i < 7; i++) {
      list.push({
        id: `jelly_${i}`,
        animalType: 'jellyfish',
        minDepth: 0,
        maxDepth: 11000,
        anchor: [(seededRand(i * 5) - 0.5) * 30, (seededRand(i * 9) - 0.5) * 9 + 1.5, (seededRand(i * 11) - 0.5) * 26 - 3],
        orbitRadiusX: 3.5,
        orbitRadiusZ: 3.5,
        speed: 0.09,
        phase: i * 1.4,
        scale: 0.85 + (i % 3) * 0.25,
      });
    }
    for (let i = 0; i < 6; i++) {
      list.push({
        id: `lantern_${i}`,
        animalType: 'lanternfish',
        minDepth: 200,
        maxDepth: 1050,
        anchor: [0, -2 + (i % 3) * 2, -4],
        orbitRadiusX: 13,
        orbitRadiusZ: 11,
        speed: 0.26,
        phase: i * 0.9,
        scale: 0.82,
        schoolOffset: [(i - 2.5) * 1.5, (i % 2) * 1.1, (i - 3) * 1.2],
      });
    }

    // 5. Midnight Zone Anglerfish & Glass Squid (950–4050m)
    for (let i = 0; i < 3; i++) {
      list.push({
        id: `angler_${i}`,
        animalType: 'anglerfish',
        minDepth: 950,
        maxDepth: 4050,
        anchor: [(i - 1) * 11, -1 + i * 2, -6 - i * 5],
        orbitRadiusX: 9,
        orbitRadiusZ: 8,
        speed: 0.1,
        phase: i * 2.2,
        scale: 1.05,
      });
    }
    for (let i = 0; i < 4; i++) {
      list.push({
        id: `squid_${i}`,
        animalType: 'squid',
        minDepth: 900,
        maxDepth: 3900,
        anchor: [(i - 1.5) * 9, 2 - i, -8],
        orbitRadiusX: 12,
        orbitRadiusZ: 10,
        speed: 0.16,
        phase: i * 1.7,
        scale: 1.0,
      });
    }

    // 6. Abyssal Zone Sea Cucumbers & Grenadiers (3800–6100m)
    for (let i = 0; i < 5; i++) {
      list.push({
        id: `cucumber_${i}`,
        animalType: 'sea_cucumber',
        minDepth: 3800,
        maxDepth: 6150,
        anchor: [(seededRand(i * 14 + 3) - 0.5) * 26, -12, (seededRand(i * 17 + 6) - 0.5) * 26],
        orbitRadiusX: 2,
        orbitRadiusZ: 2,
        speed: 0.06,
        phase: i * 1.5,
        scale: 1.1,
        benthic: true,
      });
    }
    for (let i = 0; i < 3; i++) {
      list.push({
        id: `grenadier_${i}`,
        animalType: 'grenadier',
        minDepth: 3500,
        maxDepth: 6100,
        anchor: [(i - 1) * 8, -8, -6],
        orbitRadiusX: 10,
        orbitRadiusZ: 8,
        speed: 0.15,
        phase: i * 2.0,
        scale: 1.1,
        benthic: true,
      });
    }

    // 7. Hadal Zone Snailfish (5900–11000m)
    for (let i = 0; i < 4; i++) {
      list.push({
        id: `snailfish_${i}`,
        animalType: 'snailfish',
        minDepth: 5900,
        maxDepth: 11000,
        anchor: [(i - 1.5) * 5.5, -10, -5 + (i % 2) * 8],
        orbitRadiusX: 5,
        orbitRadiusZ: 5,
        speed: 0.14,
        phase: i * 1.6,
        scale: 1.0,
        benthic: true,
      });
    }

    return list;
  }, [ecosystemMode]);

  return (
    <group>
      {showPlants && <UnderwaterFlora depth={depth} ecosystemMode={ecosystemMode} />}
      {showMarineLife &&
        agents.map((agent, idx) => (
          <MarineAnimalMesh
            key={agent.id}
            agent={agent}
            depth={depth}
            index={idx}
            pollutionLevels={pollutionLevels}
            onSelect={onSelectSpecies}
          />
        ))}
    </group>
  );
}
