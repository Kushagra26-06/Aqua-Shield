'use client';

import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { getZoneVisualState, PollutionLevels } from '../data/oceanData';

interface OceanEnvironmentProps {
  depth: number;
  pollutionDensityMode: boolean;
  headlampOn: boolean;
  pollutionLevels: PollutionLevels;
}

function hash2D(x: number, z: number): number {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function smoothNoise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2D(ix, iz);
  const b = hash2D(ix + 1, iz);
  const c = hash2D(ix, iz + 1);
  const d = hash2D(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm(x: number, z: number): number {
  return (
    smoothNoise(x, z) * 0.55 +
    smoothNoise(x * 2.1 + 3.7, z * 2.1 - 1.9) * 0.3 +
    smoothNoise(x * 4.3 - 5.1, z * 4.3 + 4.4) * 0.15
  );
}

/**
 * Computes exact seabed elevation at (x, z) for a given depth so rocks,
 * corals, and benthic organisms sit cleanly on the ocean floor.
 */
export function getSeafloorHeight(x: number, z: number, depth: number): number {
  const trenchFactor = Math.max(0, Math.min(1, (depth - 4200) / 3800));
  const undulation = (fbm(x * 0.055, z * 0.055) - 0.5) * 3.8;
  const microDetail = (fbm(x * 0.22 + 11.2, z * 0.22 - 4.5) - 0.5) * 0.85;

  // Steep V-shaped subduction canyon walls emerge in Abyssal -> Hadal transition
  const distFromCenter = Math.abs(x);
  const canyonRise =
    trenchFactor *
    Math.pow(Math.max(0, (distFromCenter - 10) / 26), 1.65) *
    28.0;
  const ridgeNoise = trenchFactor * (fbm(x * 0.11, z * 0.09) - 0.3) * 4.2;

  return -13.5 + undulation + microDetail + canyonRise + ridgeNoise;
}

/**
 * Full-sphere water column gradient with Snell's window overhead in sunlit zones.
 */
function WaterColumnDome({
  depth,
  chemicalLevel,
  oilLevel,
}: {
  depth: number;
  chemicalLevel: number;
  oilLevel: number;
}) {
  const matRef = useRef<THREE.ShaderMaterial>(null);

  const uniforms = useMemo(
    () => ({
      uTopColor: { value: new THREE.Color(0.05, 0.34, 0.56) },
      uBottomColor: { value: new THREE.Color(0.01, 0.08, 0.18) },
      uSnellStrength: { value: 1.0 },
      uTime: { value: 0 },
    }),
    []
  );

  useFrame((state) => {
    if (!matRef.current) return;
    const vs = getZoneVisualState(depth);
    const chemMix = Math.min(0.65, chemicalLevel * 0.16);
    const oilDim = Math.max(0.25, 1 - oilLevel * 0.22);
    const topR = THREE.MathUtils.lerp(vs.waterTopColor[0], 0.14, chemMix) * oilDim;
    const topG = THREE.MathUtils.lerp(vs.waterTopColor[1], 0.28, chemMix) * oilDim;
    const topB = THREE.MathUtils.lerp(vs.waterTopColor[2], 0.24, chemMix) * oilDim;
    matRef.current.uniforms.uTopColor.value.setRGB(topR, topG, topB);
    matRef.current.uniforms.uBottomColor.value.setRGB(
      vs.waterBottomColor[0],
      vs.waterBottomColor[1],
      vs.waterBottomColor[2]
    );
    matRef.current.uniforms.uSnellStrength.value = vs.rayStrength * oilDim;
    matRef.current.uniforms.uTime.value = state.clock.elapsedTime;
  });

  return (
    <mesh scale={[145, 145, 145]}>
      <sphereGeometry args={[1, 32, 24]} />
      <shaderMaterial
        ref={matRef}
        side={THREE.BackSide}
        depthWrite={false}
        uniforms={uniforms}
        vertexShader={`
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `}
        fragmentShader={`
          varying vec3 vDir;
          uniform vec3 uTopColor;
          uniform vec3 uBottomColor;
          uniform float uSnellStrength;
          uniform float uTime;

          void main() {
            float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
            vec3 col = mix(uBottomColor, uTopColor, smoothstep(0.08, 0.92, h));

            // Overhead Snell's window glow in shallow water
            float upCone = max(0.0, vDir.y);
            float shimmer = sin(vDir.x * 16.0 + uTime * 0.9) * cos(vDir.z * 16.0 - uTime * 0.7) * 0.03;
            float snell = pow(upCone, 3.2) * uSnellStrength * (0.45 + shimmer);
            col += vec3(0.32, 0.78, 0.92) * snell;

            gl_FragColor = vec4(col, 1.0);
          }
        `}
      />
    </mesh>
  );
}

/**
 * Rippling ocean surface seen from below in Sunlight / upper Twilight zones.
 */
function OceanSurfaceAbove({ depth }: { depth: number }) {
  const matRef = useRef<THREE.ShaderMaterial>(null);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uStrength: { value: 1.0 },
    }),
    []
  );

  useFrame((state) => {
    if (!matRef.current) return;
    const fade = Math.max(0, Math.min(1, 1 - (depth - 40) / 360));
    matRef.current.uniforms.uTime.value = state.clock.elapsedTime;
    matRef.current.uniforms.uStrength.value = fade;
  });

  if (depth > 420) return null;

  const yPos = 22 + Math.min(18, depth * 0.045);

  return (
    <mesh position={[0, yPos, 0]} rotation={[Math.PI / 2, 0, 0]}>
      <planeGeometry args={[180, 180, 64, 64]} />
      <shaderMaterial
        ref={matRef}
        transparent
        depthWrite={false}
        side={THREE.DoubleSide}
        uniforms={uniforms}
        vertexShader={`
          varying vec2 vUv;
          varying float vWave;
          uniform float uTime;
          void main() {
            vUv = uv;
            vec3 pos = position;
            float w1 = sin(pos.x * 0.35 + uTime * 1.15) * cos(pos.y * 0.28 + uTime * 0.85);
            float w2 = sin((pos.x + pos.y) * 0.65 - uTime * 1.6) * 0.35;
            vWave = w1 + w2;
            pos.z += vWave * 0.65;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
          }
        `}
        fragmentShader={`
          varying vec2 vUv;
          varying float vWave;
          uniform float uTime;
          uniform float uStrength;
          void main() {
            float radial = 1.0 - smoothstep(0.12, 0.5, length(vUv - 0.5));
            float caustic = sin(vUv.x * 48.0 + uTime * 1.5 + vWave * 2.0) * sin(vUv.y * 48.0 - uTime * 1.2);
            vec3 skyTint = vec3(0.45, 0.88, 0.98) + vec3(0.18) * max(0.0, caustic);
            float alpha = radial * (0.28 + max(0.0, vWave) * 0.14) * uStrength;
            gl_FragColor = vec4(skyTint, alpha);
          }
        `}
      />
    </mesh>
  );
}

/**
 * Volumetric angled sunlight shafts penetrating the upper ocean.
 */
function GodRays({ depth, oilLevel }: { depth: number; oilLevel: number }) {
  const rays = useMemo(
    () => [
      { pos: [-16, 8, -14] as [number, number, number], rot: [0.08, 0.2, 0.22] as [number, number, number], rTop: 2.2, rBot: 7.5, phase: 0.0 },
      { pos: [-5, 10, -22] as [number, number, number], rot: [0.1, -0.1, 0.18] as [number, number, number], rTop: 3.0, rBot: 9.0, phase: 1.3 },
      { pos: [7, 9, -12] as [number, number, number], rot: [0.05, 0.3, 0.25] as [number, number, number], rTop: 2.4, rBot: 7.8, phase: 2.6 },
      { pos: [17, 10, -20] as [number, number, number], rot: [0.09, -0.2, 0.2] as [number, number, number], rTop: 2.8, rBot: 8.6, phase: 3.9 },
      { pos: [-11, 11, 4] as [number, number, number], rot: [-0.06, 0.15, 0.19] as [number, number, number], rTop: 1.9, rBot: 6.2, phase: 5.1 },
      { pos: [12, 11, 6] as [number, number, number], rot: [-0.05, -0.15, 0.21] as [number, number, number], rTop: 2.1, rBot: 6.5, phase: 6.0 },
    ],
    []
  );

  const matsRef = useRef<Array<THREE.ShaderMaterial | null>>([]);

  useFrame((state) => {
    const vs = getZoneVisualState(depth);
    const oilDim = Math.max(0.15, 1 - oilLevel * 0.26);
    const t = state.clock.elapsedTime;
    matsRef.current.forEach((mat, idx) => {
      if (!mat) return;
      mat.uniforms.uTime.value = t;
      mat.uniforms.uStrength.value = vs.rayStrength * oilDim;
      mat.uniforms.uPhase.value = rays[idx]?.phase ?? 0;
    });
  });

  if (depth > 550) return null;

  return (
    <group>
      {rays.map((ray, i) => (
        <mesh key={i} position={ray.pos} rotation={ray.rot}>
          <cylinderGeometry args={[ray.rTop, ray.rBot, 44, 24, 1, true]} />
          <shaderMaterial
            ref={(el) => {
              matsRef.current[i] = el;
            }}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            side={THREE.DoubleSide}
            uniforms={{
              uTime: { value: 0 },
              uStrength: { value: 1 },
              uPhase: { value: ray.phase },
            }}
            vertexShader={`
              varying vec2 vUv;
              varying vec3 vNormalView;
              varying vec3 vViewDir;
              void main() {
                vUv = uv;
                vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
                vNormalView = normalize(normalMatrix * normal);
                vViewDir = normalize(-mvPos.xyz);
                gl_Position = projectionMatrix * mvPos;
              }
            `}
            fragmentShader={`
              varying vec2 vUv;
              varying vec3 vNormalView;
              varying vec3 vViewDir;
              uniform float uTime;
              uniform float uStrength;
              uniform float uPhase;

              void main() {
                float edge = pow(abs(dot(vNormalView, vViewDir)), 1.6);
                float vertical = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.65, vUv.y) * vUv.y;
                float shimmer = 0.65 + 0.35 * sin(vUv.x * 18.0 + uTime * 0.7 + uPhase);
                float alpha = edge * vertical * shimmer * uStrength * 0.085;
                vec3 col = vec3(0.42, 0.88, 0.96);
                gl_FragColor = vec4(col, alpha);
              }
            `}
          />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Procedural 3D Seabed & Trench Terrain with vertex-colored sediment,
 * rocky ridges, and shallow-water animated caustic shimmer.
 */
function OceanFloorTerrain({ depth }: { depth: number }) {
  const vs = getZoneVisualState(depth);
  const visible = vs.floorVisibility > 0.04;
  const geomRef = useRef<THREE.PlaneGeometry>(null);

  const { geometry, rocks } = useMemo(() => {
    const segs = 72;
    const size = 120;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const isHadal = depth >= 4200;

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = getSeafloorHeight(x, z, depth);
      pos.setY(i, y);

      const n = fbm(x * 0.14, z * 0.14);
      if (!isHadal) {
        // Warm sunlit carbonate reef sand with subtle algae/rock patches
        colors[i * 3] = 0.58 + n * 0.16;
        colors[i * 3 + 1] = 0.56 + n * 0.15;
        colors[i * 3 + 2] = 0.45 + n * 0.12;
      } else if (depth < 6200) {
        // Abyssal silty clay & pelagic ooze
        colors[i * 3] = 0.14 + n * 0.08;
        colors[i * 3 + 1] = 0.16 + n * 0.08;
        colors[i * 3 + 2] = 0.21 + n * 0.09;
      } else {
        // Hadal trench basalt rock walls & dark floor sediment
        const wallSlope = Math.min(1, Math.abs(x) / 22);
        colors[i * 3] = 0.09 + n * 0.07 - wallSlope * 0.03;
        colors[i * 3 + 1] = 0.11 + n * 0.07 - wallSlope * 0.02;
        colors[i * 3 + 2] = 0.15 + n * 0.08;
      }
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    // Scattered seabed rocks / boulders anchored to exact terrain height
    const rockList: Array<{ pos: [number, number, number]; scale: [number, number, number]; rot: [number, number, number] }> = [];
    for (let i = 0; i < 38; i++) {
      const rx = (hash2D(i * 3.1, 9.4) - 0.5) * 76;
      const rz = (hash2D(i * 7.3, 2.1) - 0.5) * 76;
      const ry = getSeafloorHeight(rx, rz, depth);
      const s = 0.5 + hash2D(i, 12.7) * (isHadal ? 2.4 : 1.3);
      rockList.push({
        pos: [rx, ry + s * 0.22, rz],
        scale: [s * 1.2, s * 0.72, s],
        rot: [hash2D(i, 1) * 1.4, hash2D(i, 2) * Math.PI, hash2D(i, 3) * 0.8],
      });
    }

    return { geometry: geo, rocks: rockList };
  }, [depth < 4200 ? 0 : depth < 6200 ? 1 : 2]);

  const causticMatRef = useRef<THREE.ShaderMaterial>(null);

  useFrame((state) => {
    if (causticMatRef.current) {
      causticMatRef.current.uniforms.uTime.value = state.clock.elapsedTime;
      causticMatRef.current.uniforms.uStrength.value = vs.causticStrength;
    }
  });

  if (!visible) return null;

  const verticalOffset = 0;

  return (
    <group position={[0, verticalOffset, 0]}>
      <mesh geometry={geometry} receiveShadow>
        <meshStandardMaterial
          vertexColors
          roughness={0.92}
          metalness={0.05}
          transparent={vs.floorVisibility < 0.99}
          opacity={vs.floorVisibility}
        />
      </mesh>

      {/* Animated sunlight caustics overlay projected over shallow reef sand */}
      {vs.causticStrength > 0.03 && (
        <mesh position={[0, 0.18, 0]} geometry={geometry}>
          <shaderMaterial
            ref={causticMatRef}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            uniforms={{
              uTime: { value: 0 },
              uStrength: { value: vs.causticStrength },
            }}
            vertexShader={`
              varying vec3 vWorldPos;
              void main() {
                vec4 wp = modelMatrix * vec4(position, 1.0);
                vWorldPos = wp.xyz;
                gl_Position = projectionMatrix * viewMatrix * wp;
              }
            `}
            fragmentShader={`
              varying vec3 vWorldPos;
              uniform float uTime;
              uniform float uStrength;
              void main() {
                vec2 p = vWorldPos.xz * 0.35;
                float c1 = sin(p.x * 2.4 + uTime * 1.3 + sin(p.y * 1.9 - uTime));
                float c2 = cos(p.y * 2.7 - uTime * 1.1 + cos(p.x * 2.1 + uTime * 0.8));
                float net = pow(max(0.0, 1.0 - abs(c1 + c2) * 0.85), 3.0);
                float fade = 1.0 - smoothstep(18.0, 48.0, length(vWorldPos.xz));
                gl_FragColor = vec4(vec3(0.35, 0.92, 1.0) * net * uStrength * fade * 0.42, 1.0);
              }
            `}
          />
        </mesh>
      )}

      {/* Boulders & benthic rocks */}
      {rocks.map((r, idx) => (
        <mesh
          key={idx}
          position={r.pos}
          scale={r.scale}
          rotation={r.rot}
          castShadow
          receiveShadow
        >
          <dodecahedronGeometry args={[1, 1]} />
          <meshStandardMaterial
            color={depth < 4200 ? '#5c6670' : '#252d3a'}
            roughness={0.94}
            metalness={0.08}
            transparent={vs.floorVisibility < 0.99}
            opacity={vs.floorVisibility}
          />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Custom GLSL soft-disc particle systems:
 * - Rising air bubbles (shallow/mid)
 * - Marine snow & suspended sediment (all depths)
 * - Bioluminescent microorganisms (twilight -> hadal)
 */
function MarineParticles({
  depth,
  pollutionDensityMode,
}: {
  depth: number;
  pollutionDensityMode: boolean;
}) {
  const snowRef = useRef<THREE.Points>(null);
  const bubbleRef = useRef<THREE.Points>(null);
  const bioRef = useRef<THREE.Points>(null);

  const snowCount = 1100;
  const bubbleCount = 220;
  const bioCount = 260;

  const snowData = useMemo(() => {
    const pos = new Float32Array(snowCount * 3);
    const seed = new Float32Array(snowCount);
    for (let i = 0; i < snowCount; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 76;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 42;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 76;
      seed[i] = Math.random() * Math.PI * 2;
    }
    return { pos, seed };
  }, []);

  const bubbleData = useMemo(() => {
    const pos = new Float32Array(bubbleCount * 3);
    const speed = new Float32Array(bubbleCount);
    for (let i = 0; i < bubbleCount; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 58;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 34;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 58;
      speed[i] = 0.015 + Math.random() * 0.032;
    }
    return { pos, speed };
  }, []);

  const bioData = useMemo(() => {
    const pos = new Float32Array(bioCount * 3);
    const col = new Float32Array(bioCount * 3);
    for (let i = 0; i < bioCount; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 68;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 36;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 68;
      const r = Math.random();
      if (r < 0.5) {
        col[i * 3] = 0.25;
        col[i * 3 + 1] = 0.96;
        col[i * 3 + 2] = 0.88;
      } else if (r < 0.82) {
        col[i * 3] = 0.22;
        col[i * 3 + 1] = 0.56;
        col[i * 3 + 2] = 1.0;
      } else {
        col[i * 3] = 0.55;
        col[i * 3 + 1] = 0.35;
        col[i * 3 + 2] = 1.0;
      }
    }
    return { pos, col };
  }, []);

  const vs = getZoneVisualState(depth);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const dt = Math.min(0.05, delta);

    if (snowRef.current) {
      const arr = snowRef.current.geometry.attributes.position.array as Float32Array;
      for (let i = 0; i < snowCount; i++) {
        const s = snowData.seed[i];
        arr[i * 3] += Math.sin(t * 0.4 + s) * 0.008 + 0.004; // subtle current drift
        arr[i * 3 + 1] -= 0.008 * dt * 60; // slow marine snow descent
        if (arr[i * 3 + 1] < -20) arr[i * 3 + 1] = 20;
        if (arr[i * 3] > 38) arr[i * 3] = -38;
      }
      snowRef.current.geometry.attributes.position.needsUpdate = true;
    }

    if (bubbleRef.current && depth < 1400) {
      const arr = bubbleRef.current.geometry.attributes.position.array as Float32Array;
      for (let i = 0; i < bubbleCount; i++) {
        arr[i * 3 + 1] += bubbleData.speed[i] * dt * 60;
        arr[i * 3] += Math.sin(t * 1.4 + i) * 0.006;
        if (arr[i * 3 + 1] > 18) {
          arr[i * 3 + 1] = -16;
          arr[i * 3] = (Math.random() - 0.5) * 58;
        }
      }
      bubbleRef.current.geometry.attributes.position.needsUpdate = true;
    }

    if (bioRef.current && vs.bioluminescenceStrength > 0.02) {
      bioRef.current.rotation.y = t * 0.015;
    }
  });

  const snowColor = pollutionDensityMode ? '#f59e0b' : '#b8e4f0';
  const snowOpacity = pollutionDensityMode ? 0.55 : 0.34;

  return (
    <group>
      {/* Suspended marine snow & micro-sediment */}
      <points ref={snowRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[snowData.pos, 3]} />
        </bufferGeometry>
        <pointsMaterial
          size={pollutionDensityMode ? 0.14 : 0.09}
          color={snowColor}
          transparent
          opacity={snowOpacity}
          depthWrite={false}
          sizeAttenuation
        />
      </points>

      {/* Rising bubbles in upper water column */}
      {depth < 1400 && (
        <points ref={bubbleRef}>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[bubbleData.pos, 3]} />
          </bufferGeometry>
          <pointsMaterial
            size={0.14}
            color="#d8f8ff"
            transparent
            opacity={Math.max(0.08, 0.45 * (1 - depth / 1400))}
            depthWrite={false}
            sizeAttenuation
          />
        </points>
      )}

      {/* Deep-ocean bioluminescent plankton */}
      {vs.bioluminescenceStrength > 0.02 && (
        <points ref={bioRef}>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[bioData.pos, 3]} />
            <bufferAttribute attach="attributes-color" args={[bioData.col, 3]} />
          </bufferGeometry>
          <pointsMaterial
            size={0.19}
            vertexColors
            transparent
            opacity={0.78 * vs.bioluminescenceStrength}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            sizeAttenuation
          />
        </points>
      )}
    </group>
  );
}

/**
 * Submersible ROV spotlight attached to camera direction for deep-zone exploration.
 */
function SubmersibleHeadlamp({ depth, enabled }: { depth: number; enabled: boolean }) {
  const lightRef = useRef<THREE.SpotLight>(null);
  const targetRef = useRef<THREE.Object3D>(new THREE.Object3D());
  const { camera, scene } = useThree();

  useFrame(() => {
    if (!lightRef.current) return;
    if (!targetRef.current.parent) {
      scene.add(targetRef.current);
    }
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    lightRef.current.position.copy(camera.position).add(new THREE.Vector3(0, -0.35, 0));
    targetRef.current.position.copy(camera.position).add(dir.multiplyScalar(18));
    lightRef.current.target = targetRef.current;
  });

  if (!enabled) return null;

  // Stronger headlamp in darker waters, subtle fill in shallow reef
  const intensity = depth < 200 ? 1.2 : depth < 1000 ? 3.5 : 8.5;

  return (
    <spotLight
      ref={lightRef}
      intensity={intensity}
      distance={55}
      angle={0.58}
      penumbra={0.65}
      decay={1.4}
      color="#d8f8ff"
      castShadow
    />
  );
}

export function OceanEnvironment({
  depth,
  pollutionDensityMode,
  headlampOn,
  pollutionLevels,
}: OceanEnvironmentProps) {
  const vs = getZoneVisualState(depth);
  const chemMix = Math.min(0.45, pollutionLevels.chemical * 0.14);
  const oilDim = Math.max(0.62, 1 - pollutionLevels.oil * 0.12);

  const fogHex = useMemo(
    () =>
      new THREE.Color(
        THREE.MathUtils.lerp(vs.fogColor[0], 0.11, chemMix) * oilDim,
        THREE.MathUtils.lerp(vs.fogColor[1], 0.22, chemMix) * oilDim,
        THREE.MathUtils.lerp(vs.fogColor[2], 0.21, chemMix) * oilDim
      ),
    [vs.fogColor[0], vs.fogColor[1], vs.fogColor[2], chemMix, oilDim]
  );

  const extraFog =
    pollutionLevels.chemical * 0.004 +
    pollutionLevels.oil * 0.003 +
    pollutionLevels.microplastics * 0.002;

  return (
    <>
      <color attach="background" args={[fogHex]} />
      <fogExp2
        attach="fog"
        args={[
          fogHex,
          (vs.fogDensity + extraFog) * (pollutionDensityMode ? 1.15 : 1.0),
        ]}
      />

      <ambientLight intensity={vs.ambientIntensity * oilDim} color="#82c8e5" />
      <hemisphereLight
        args={[
          depth < 1000 ? '#4fc3f7' : '#0b2239',
          '#04101d',
          vs.ambientIntensity * 0.85 * oilDim,
        ]}
      />
      <directionalLight
        position={[14, 34, 10]}
        intensity={vs.sunIntensity * oilDim}
        color="#c6f1ff"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />

      <SubmersibleHeadlamp depth={depth} enabled={headlampOn} />
      <WaterColumnDome
        depth={depth}
        chemicalLevel={pollutionLevels.chemical}
        oilLevel={pollutionLevels.oil}
      />
      <OceanSurfaceAbove depth={depth} />
      <GodRays depth={depth} oilLevel={pollutionLevels.oil} />
      <OceanFloorTerrain depth={depth} />
      <MarineParticles depth={depth} pollutionDensityMode={pollutionDensityMode} />
    </>
  );
}
