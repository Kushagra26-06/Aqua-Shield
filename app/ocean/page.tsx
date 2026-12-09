'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import {
  computeLocalEnvironment,
  EcosystemMode,
  EnvironmentalMetrics,
  getZoneForDepth,
  InjectedPollutionItem,
  PollutionLevels,
  PollutionTypeKey,
  SelectedEntity,
  WasteCategory,
} from './data/oceanData';
import { underwaterAudio } from './audio/underwaterAudio';
import { OceanEnvironment } from './components/OceanEnvironment';
import { MarineEcosystem } from './components/MarineEcosystem';
import { MarineWaste } from './components/MarineWaste';
import { PollutionEffects3D } from './components/PollutionEffects3D';
import { CameraPose, FirstPersonOceanCamera } from './components/FirstPersonOceanCamera';
import { AquaHud } from './components/AquaHud';

const API_BASE = process.env.NEXT_PUBLIC_AQUA_API_URL || 'http://127.0.0.1:8000';

export default function OceanPage() {
  const depth = 18;
  const [locationId, setLocationId] = useState('pacific_gyre');
  const [showGarbage, setShowGarbage] = useState(true);
  const [showMarineLife, setShowMarineLife] = useState(true);
  const [showPlants, setShowPlants] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<WasteCategory>('all');
  const [ecosystemMode, setEcosystemMode] = useState<EcosystemMode>('polluted');
  const [pollutionDensityMode, setPollutionDensityMode] = useState(false);

  const [soundEnabled, setSoundEnabled] = useState(false);
  const [headlampOn, setHeadlampOn] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hudMinimal, setHudMinimal] = useState(false);
  const [selectedEntity, setSelectedEntity] = useState<SelectedEntity | null>(null);
  const [resetSignal, setResetSignal] = useState(0);

  const [pollutionLevels, setPollutionLevels] = useState<PollutionLevels>({
    plastic: 0,
    fishing: 0,
    chemical: 0,
    oil: 0,
    microplastics: 0,
  });
  const [injectedItems, setInjectedItems] = useState<InjectedPollutionItem[]>([]);
  const [removedWasteIds, setRemovedWasteIds] = useState<string[]>([]);

  const containerRef = useRef<HTMLDivElement>(null);
  const mobileMoveRef = useRef({ forward: 0, strafe: 0, vertical: 0 });
  const cameraPoseRef = useRef<CameraPose>({
    position: [0, -1.5, 11],
    forward: [0, 0, -1],
  });

  const [envMetrics, setEnvMetrics] = useState<EnvironmentalMetrics>(() =>
    computeLocalEnvironment(18, 'pacific_gyre', 'polluted')
  );

  // Compute immediate oceanographic metrics + try syncing cached FastAPI telemetry
  useEffect(() => {
    const local = computeLocalEnvironment(
      depth,
      locationId,
      ecosystemMode,
      pollutionLevels
    );
    setEnvMetrics(local);
    underwaterAudio.updateDepth(depth);
  }, [depth, locationId, ecosystemMode, pollutionLevels]);

  useEffect(() => {
    const hasUserPollution = Object.values(pollutionLevels).some((v) => v > 0);
    if (ecosystemMode === 'healthy' || hasUserPollution) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `${API_BASE}/api/ocean/environment?depth=${depth}&location_id=${encodeURIComponent(locationId)}`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const data = await res.json();
        if (typeof data.temperature_c === 'number') {
          setEnvMetrics((prev) => ({
            ...prev,
            temperature: data.temperature_c,
            ph: data.ph,
            dissolvedOxygen: data.dissolved_oxygen_mg_l,
            salinity: data.salinity_ppt,
            turbidity: data.turbidity_ntu,
            microplastics: data.microplastics_per_m3 ?? prev.microplastics,
            zone: getZoneForDepth(depth),
            provenance: data.provenance ?? prev.provenance,
            provenanceLabel: data.provenance_label ?? prev.provenanceLabel,
            backendSource: 'api_cached',
          }));
        }
      } catch {
        // Backend offline — seamlessly retain client depth model
      }
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [depth, locationId, ecosystemMode, pollutionLevels]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      underwaterAudio.stop();
    };
  }, []);

  const handleInjectPollution = useCallback((kind: PollutionTypeKey) => {
    setPollutionLevels((prev) => ({
      ...prev,
      [kind]: Math.min(6, prev[kind] + 1),
    }));

    const variant: InjectedPollutionItem['variant'] =
      kind === 'plastic'
        ? 'bottle'
        : kind === 'fishing'
          ? 'net'
          : kind;

    // Spawn directly in front of where the camera is currently looking!
    const { position, forward } = cameraPoseRef.current;
    const dist = 5.8;
    const spawnX = position[0] + forward[0] * dist + (Math.random() - 0.5) * 1.4;
    const spawnY = Math.max(-7.5, Math.min(7.5, position[1] + forward[1] * dist));
    const spawnZ = position[2] + forward[2] * dist + (Math.random() - 0.5) * 1.4;

    setInjectedItems((prev) => [
      ...prev.slice(-24),
      {
        id: `inj_${kind}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type: kind,
        variant,
        spawnedAt: performance.now(),
        spawnDepth: depth,
        origin: [spawnX, spawnY, spawnZ],
        seed: Math.random() * 10,
        highlighted: true,
      },
    ]);
    if (kind === 'plastic' || kind === 'fishing') {
      setShowGarbage(true);
    }
  }, [depth]);

  const handleRemovePollutionType = useCallback((kind: PollutionTypeKey) => {
    setPollutionLevels((prev) => ({
      ...prev,
      [kind]: Math.max(0, prev[kind] - 1),
    }));
    setInjectedItems((prev) => {
      const idx = [...prev].reverse().findIndex((item) => item.type === kind);
      if (idx === -1) return prev;
      const removeAt = prev.length - 1 - idx;
      return prev.filter((_, i) => i !== removeAt);
    });
  }, []);

  const handleRemoveSingleWaste = useCallback((wasteId: string) => {
    setRemovedWasteIds((prev) => [...prev, wasteId]);
    setSelectedEntity(null);
  }, []);

  const handleClearInjectedPollution = useCallback(() => {
    setPollutionLevels({
      plastic: 0,
      fishing: 0,
      chemical: 0,
      oil: 0,
      microplastics: 0,
    });
    setInjectedItems([]);
    setRemovedWasteIds([]);
  }, []);

  const handleToggleSound = () => {
    if (soundEnabled) {
      underwaterAudio.stop();
      setSoundEnabled(false);
    } else {
      const ok = underwaterAudio.start(depth);
      setSoundEnabled(ok);
    }
  };

  const handleToggleFullscreen = async () => {
    if (!document.fullscreenElement) {
      await containerRef.current?.requestFullscreen().catch(() => {});
    } else {
      await document.exitFullscreen().catch(() => {});
    }
  };

  return (
    <div
      ref={containerRef}
      className="relative h-screen w-screen overflow-hidden bg-[#020c1b] text-[#e6f1ff]"
      style={{ width: '100vw', height: '100vh', position: 'relative', overflow: 'hidden' }}
    >
      {/* Full-Screen 3D WebGL Underwater World */}
      <Canvas
        shadows
        dpr={[1, 2]}
        style={{ width: '100%', height: '100%', display: 'block' }}
        camera={{ fov: 72, near: 0.15, far: 220, position: [0, -1.5, 11] }}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
        onPointerMissed={() => setSelectedEntity(null)}
      >
        <OceanEnvironment
          depth={depth}
          pollutionDensityMode={pollutionDensityMode}
          headlampOn={headlampOn}
          pollutionLevels={pollutionLevels}
        />

        <MarineEcosystem
          depth={depth}
          showMarineLife={showMarineLife}
          showPlants={showPlants}
          ecosystemMode={ecosystemMode}
          pollutionLevels={pollutionLevels}
          onSelectSpecies={setSelectedEntity}
        />

        <MarineWaste
          depth={depth}
          locationId={locationId}
          showGarbage={showGarbage}
          categoryFilter={categoryFilter}
          ecosystemMode={ecosystemMode}
          pollutionDensityMode={pollutionDensityMode}
          injectedItems={injectedItems}
          removedWasteIds={removedWasteIds}
          onSelectWaste={setSelectedEntity}
        />

        <PollutionEffects3D
          depth={depth}
          pollutionLevels={pollutionLevels}
          injectedItems={injectedItems}
        />

        <FirstPersonOceanCamera
          mobileMoveRef={mobileMoveRef}
          cameraPoseRef={cameraPoseRef}
          resetSignal={resetSignal}
        />
      </Canvas>

      {/* Minimal Glassmorphic AQUA Interface */}
      <AquaHud
        locationId={locationId}
        onChangeLocation={setLocationId}
        envMetrics={envMetrics}
        showGarbage={showGarbage}
        onToggleGarbage={() => setShowGarbage((v) => !v)}
        showMarineLife={showMarineLife}
        onToggleMarineLife={() => setShowMarineLife((v) => !v)}
        showPlants={showPlants}
        onTogglePlants={() => setShowPlants((v) => !v)}
        categoryFilter={categoryFilter}
        onChangeCategory={setCategoryFilter}
        ecosystemMode={ecosystemMode}
        onToggleEcosystemMode={() =>
          setEcosystemMode((m) => (m === 'polluted' ? 'healthy' : 'polluted'))
        }
        pollutionDensityMode={pollutionDensityMode}
        onTogglePollutionDensity={() => setPollutionDensityMode((v) => !v)}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        headlampOn={headlampOn}
        onToggleHeadlamp={() => setHeadlampOn((v) => !v)}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
        hudMinimal={hudMinimal}
        onToggleHudMinimal={() => setHudMinimal((v) => !v)}
        selectedEntity={selectedEntity}
        onCloseEntity={() => setSelectedEntity(null)}
        onResetCamera={() => setResetSignal((s) => s + 1)}
        pollutionLevels={pollutionLevels}
        onInjectPollution={handleInjectPollution}
        onRemovePollutionType={handleRemovePollutionType}
        onClearInjectedPollution={handleClearInjectedPollution}
        onRemoveSingleWaste={handleRemoveSingleWaste}
        mobileMoveRef={mobileMoveRef}
      />
    </div>
  );
}
