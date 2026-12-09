'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { InjectedPollutionItem, PollutionLevels } from '../data/oceanData';

interface PollutionEffects3DProps {
  depth: number;
  pollutionLevels: PollutionLevels;
  injectedItems: InjectedPollutionItem[];
}

function ChemicalPlume({
  item,
}: {
  item: InjectedPollutionItem;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const shaderRef = useRef<THREE.ShaderMaterial>(null);

  useFrame((state) => {
    const elapsed = (performance.now() - item.spawnedAt) / 1000;
    const t = state.clock.elapsedTime;
    const expand = Math.min(1, elapsed / 2.2);
    if (groupRef.current) {
      // Plume pours downward into camera view and drifts with current
      const y = THREE.MathUtils.lerp(item.origin[1] + 4.5, item.origin[1], expand) + Math.sin(t * 0.4 + item.seed) * 0.45;
      const x = item.origin[0] + Math.sin(t * 0.25 + item.seed) * 1.1;
      const z = item.origin[2] + Math.cos(t * 0.22 + item.seed) * 1.0;
      groupRef.current.position.set(x, y, z);
      const s = 0.35 + expand * 1.15 + Math.sin(t * 0.7 + item.seed) * 0.08;
      groupRef.current.scale.set(s * 1.2, s * 0.95, s * 1.2);
      groupRef.current.rotation.y = t * 0.18 + item.seed;
    }
    if (shaderRef.current) {
      shaderRef.current.uniforms.uTime.value = t;
    }
  });

  return (
    <group ref={groupRef}>
      <mesh>
        <icosahedronGeometry args={[2.6, 2]} />
        <shaderMaterial
          ref={shaderRef}
          transparent
          depthWrite={false}
          side={THREE.DoubleSide}
          uniforms={{ uTime: { value: 0 } }}
          vertexShader={`
            varying vec3 vNormal;
            varying vec3 vPos;
            uniform float uTime;
            void main() {
              vNormal = normalize(normalMatrix * normal);
              vec3 p = position;
              p += normal * (sin(p.x * 2.1 + uTime * 1.4) * cos(p.y * 2.3 - uTime) * 0.28);
              vPos = p;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
            }
          `}
          fragmentShader={`
            varying vec3 vNormal;
            varying vec3 vPos;
            uniform float uTime;
            void main() {
              float swirl = sin(vPos.x * 2.5 + uTime) * cos(vPos.z * 2.5 - uTime * 0.8);
              vec3 colA = vec3(0.45, 0.18, 0.68);
              vec3 colB = vec3(0.28, 0.72, 0.24);
              vec3 col = mix(colA, colB, swirl * 0.5 + 0.5);
              float rim = pow(1.0 - abs(vNormal.z), 1.4);
              gl_FragColor = vec4(col, 0.22 + rim * 0.16);
            }
          `}
        />
      </mesh>
      <pointLight color="#a855f7" intensity={1.1} distance={10} />
    </group>
  );
}

function OilSlickEffect({
  item,
  depth,
}: {
  item: InjectedPollutionItem;
  depth: number;
}) {
  const slickRef = useRef<THREE.Mesh>(null);
  const dropletsRef = useRef<THREE.Group>(null);
  const shaderRef = useRef<THREE.ShaderMaterial>(null);

  const droplets = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => ({
        x: Math.sin(i * 2.4 + item.seed) * 4.5,
        z: Math.cos(i * 1.9 + item.seed) * 4.5,
        speed: 0.45 + (i % 4) * 0.15,
        size: 0.08 + (i % 3) * 0.05,
        phase: i * 0.8,
      })),
    [item.seed]
  );

  useFrame((state) => {
    const elapsed = (performance.now() - item.spawnedAt) / 1000;
    const spread = Math.min(1, elapsed / 2.6);
    const t = state.clock.elapsedTime;

    if (slickRef.current) {
      const targetScale = 0.25 + spread * 1.9;
      slickRef.current.scale.set(targetScale, targetScale, 1);
      slickRef.current.position.set(
        item.origin[0],
        Math.min(11, item.origin[1] + 3.2),
        item.origin[2]
      );
    }
    if (shaderRef.current) {
      shaderRef.current.uniforms.uTime.value = t;
    }
    if (dropletsRef.current) {
      dropletsRef.current.children.forEach((child, idx) => {
        const d = droplets[idx];
        const fall = ((elapsed * d.speed + d.phase) % 8);
        child.position.set(
          item.origin[0] + d.x + Math.sin(t + idx) * 0.2,
          Math.min(11, item.origin[1] + 3.2) - fall,
          item.origin[2] + d.z + Math.cos(t + idx) * 0.2
        );
      });
    }
  });

  return (
    <group>
      {/* Spreading surface iridescent crude oil slick */}
      <mesh ref={slickRef} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[5.5, 32]} />
        <shaderMaterial
          ref={shaderRef}
          transparent
          depthWrite={false}
          side={THREE.DoubleSide}
          uniforms={{ uTime: { value: 0 } }}
          vertexShader={`
            varying vec2 vUv;
            uniform float uTime;
            void main() {
              vUv = uv;
              vec3 p = position;
              p.z += sin(p.x * 0.9 + uTime * 1.2) * 0.15;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
            }
          `}
          fragmentShader={`
            varying vec2 vUv;
            uniform float uTime;
            void main() {
              float dist = length(vUv - 0.5) * 2.0;
              float edge = 1.0 - smoothstep(0.45, 1.0, dist);
              float iridescence = sin(dist * 18.0 - uTime * 1.4 + vUv.x * 8.0);
              vec3 darkOil = vec3(0.03, 0.02, 0.03);
              vec3 sheen = vec3(0.28, 0.12, 0.34) * max(0.0, iridescence);
              gl_FragColor = vec4(darkOil + sheen, edge * 0.88);
            }
          `}
        />
      </mesh>

      {/* Descending viscous tar/oil droplets */}
      <group ref={dropletsRef}>
        {droplets.map((d, idx) => (
          <mesh key={idx}>
            <sphereGeometry args={[d.size, 8, 8]} />
            <meshStandardMaterial color="#141115" roughness={0.18} metalness={0.35} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function MicroplasticSwarm({
  pollutionLevel,
  injectedCount,
}: {
  pollutionLevel: number;
  injectedCount: number;
}) {
  const pointsRef = useRef<THREE.Points>(null);
  const maxCount = 650;

  const { pos, col, vel } = useMemo(() => {
    const p = new Float32Array(maxCount * 3);
    const c = new Float32Array(maxCount * 3);
    const v = new Float32Array(maxCount * 3);
    const palette = [
      [0.22, 0.78, 0.98],
      [0.98, 0.42, 0.48],
      [0.98, 0.82, 0.25],
      [0.92, 0.96, 1.0],
      [0.32, 0.94, 0.76],
    ];
    for (let i = 0; i < maxCount; i++) {
      p[i * 3] = (Math.random() - 0.5) * 38;
      p[i * 3 + 1] = (Math.random() - 0.5) * 18;
      p[i * 3 + 2] = (Math.random() - 0.5) * 32;

      v[i * 3] = (Math.random() - 0.5) * 0.015;
      v[i * 3 + 1] = (Math.random() - 0.5) * 0.008;
      v[i * 3 + 2] = (Math.random() - 0.5) * 0.015;

      const pick = palette[i % palette.length];
      c[i * 3] = pick[0];
      c[i * 3 + 1] = pick[1];
      c[i * 3 + 2] = pick[2];
    }
    return { pos: p, col: c, vel: v };
  }, []);

  useFrame((state, delta) => {
    if (!pointsRef.current || pollutionLevel <= 0) return;
    const t = state.clock.elapsedTime;
    const dt = Math.min(0.05, delta) * 60;
    const arr = pointsRef.current.geometry.attributes.position.array as Float32Array;
    const active = Math.min(maxCount, Math.max(120, pollutionLevel * 160 + injectedCount * 80));

    for (let i = 0; i < active; i++) {
      arr[i * 3] += (vel[i * 3] + Math.sin(t * 0.6 + i) * 0.005) * dt;
      arr[i * 3 + 1] += (vel[i * 3 + 1] + Math.cos(t * 0.5 + i) * 0.004) * dt;
      arr[i * 3 + 2] += vel[i * 3 + 2] * dt;

      if (arr[i * 3] > 20) arr[i * 3] = -20;
      if (arr[i * 3] < -20) arr[i * 3] = 20;
      if (arr[i * 3 + 1] > 10) arr[i * 3 + 1] = -10;
      if (arr[i * 3 + 1] < -10) arr[i * 3 + 1] = 10;
    }
    pointsRef.current.geometry.setDrawRange(0, active);
    pointsRef.current.geometry.attributes.position.needsUpdate = true;
  });

  if (pollutionLevel <= 0) return null;

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[pos, 3]} />
        <bufferAttribute attach="attributes-color" args={[col, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={0.14}
        vertexColors
        transparent
        opacity={0.86}
        depthWrite={false}
        sizeAttenuation
      />
    </points>
  );
}

export function PollutionEffects3D({
  depth,
  pollutionLevels,
  injectedItems,
}: PollutionEffects3DProps) {
  const chemicalItems = injectedItems.filter((item) => item.type === 'chemical');
  const oilItems = injectedItems.filter((item) => item.type === 'oil');
  const microItems = injectedItems.filter((item) => item.type === 'microplastics');

  return (
    <group>
      {chemicalItems.map((item) => (
        <ChemicalPlume key={item.id} item={item} />
      ))}
      {oilItems.map((item) => (
        <OilSlickEffect key={item.id} item={item} depth={depth} />
      ))}
      <MicroplasticSwarm
        pollutionLevel={pollutionLevels.microplastics}
        injectedCount={microItems.length}
      />
    </group>
  );
}
