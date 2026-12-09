'use client';

import Link from 'next/link';
import {
  AlertTriangle,
  Anchor,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Compass,
  Droplets,
  Eye,
  EyeOff,
  Fish,
  Flame,
  Flashlight,
  FlaskConical,
  Leaf,
  Maximize2,
  Minimize2,
  Minus,
  PackagePlus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  Waves,
  X,
} from 'lucide-react';
import {
  EcosystemMode,
  EnvironmentalMetrics,
  OCEAN_LOCATIONS,
  POLLUTION_IMPACT_RULES,
  PollutionLevels,
  PollutionTypeKey,
  SelectedEntity,
  WasteCategory,
} from '../data/oceanData';

interface AquaHudProps {
  locationId: string;
  onChangeLocation: (id: string) => void;
  envMetrics: EnvironmentalMetrics;
  showGarbage: boolean;
  onToggleGarbage: () => void;
  showMarineLife: boolean;
  onToggleMarineLife: () => void;
  showPlants: boolean;
  onTogglePlants: () => void;
  categoryFilter: WasteCategory;
  onChangeCategory: (c: WasteCategory) => void;
  ecosystemMode: EcosystemMode;
  onToggleEcosystemMode: () => void;
  pollutionDensityMode: boolean;
  onTogglePollutionDensity: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  headlampOn: boolean;
  onToggleHeadlamp: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  hudMinimal: boolean;
  onToggleHudMinimal: () => void;
  selectedEntity: SelectedEntity | null;
  onCloseEntity: () => void;
  onResetCamera: () => void;
  pollutionLevels: PollutionLevels;
  onInjectPollution: (kind: PollutionTypeKey) => void;
  onRemovePollutionType: (kind: PollutionTypeKey) => void;
  onClearInjectedPollution: () => void;
  onRemoveSingleWaste: (id: string) => void;
  mobileMoveRef: React.MutableRefObject<{ forward: number; strafe: number; vertical: number }>;
}

const CATEGORY_OPTIONS: Array<{ id: WasteCategory; label: string }> = [
  { id: 'all', label: 'All Waste' },
  { id: 'plastic', label: 'Plastic' },
  { id: 'fishing', label: 'Fishing Gear' },
  { id: 'packaging', label: 'Packaging' },
  { id: 'metal_glass', label: 'Metal & Glass' },
];

export function AquaHud({
  locationId,
  onChangeLocation,
  envMetrics,
  showGarbage,
  onToggleGarbage,
  showMarineLife,
  onToggleMarineLife,
  showPlants,
  onTogglePlants,
  categoryFilter,
  onChangeCategory,
  ecosystemMode,
  onToggleEcosystemMode,
  pollutionDensityMode,
  onTogglePollutionDensity,
  soundEnabled,
  onToggleSound,
  headlampOn,
  onToggleHeadlamp,
  isFullscreen,
  onToggleFullscreen,
  hudMinimal,
  onToggleHudMinimal,
  selectedEntity,
  onCloseEntity,
  onResetCamera,
  pollutionLevels,
  onInjectPollution,
  onRemovePollutionType,
  onClearInjectedPollution,
  onRemoveSingleWaste,
  mobileMoveRef,
}: AquaHudProps) {
  const activeImpacts = (Object.keys(pollutionLevels) as PollutionTypeKey[]).filter(
    (k) => pollutionLevels[k] > 0
  );
  const totalInjected = activeImpacts.reduce((sum, k) => sum + pollutionLevels[k], 0);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-5 select-none">
      {/* TOP BAR */}
      <header className="flex flex-wrap items-start justify-between gap-3">
        {/* Top-left: AQUA Logo + Back to Home + Location Selector */}
        <div className="pointer-events-auto flex flex-col gap-2.5">
          <div className="flex items-center gap-3 rounded-2xl border border-[#64ffda]/20 bg-[#020c1b]/70 px-4 py-2.5 backdrop-blur-md shadow-[0_0_24px_rgba(2,12,27,0.65)]">
            <Link
              href="/"
              className="flex items-center gap-1.5 rounded-lg border border-[#64ffda]/25 bg-[#0a192f]/80 px-2.5 py-1 text-xs font-medium text-[#64ffda] transition hover:bg-[#64ffda] hover:text-[#020c1b]"
              title="Back to Home"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Home</span>
            </Link>

            <div className="h-5 w-px bg-[#64ffda]/20" />

            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#64ffda]/15 text-[#64ffda]">
                <Waves className="h-4 w-4" />
              </div>
              <div>
                <div className="text-base font-bold tracking-[0.2em] text-[#64ffda] leading-none">
                  AQUA
                </div>
                <div className="text-[10px] tracking-wider text-[#8892b0]">
                  3D MARINE INTELLIGENCE
                </div>
              </div>
            </div>
          </div>

          {/* Minimal Floating Environmental Information Panel */}
          {!hudMinimal && (
            <div className="w-80 sm:w-[340px] rounded-2xl border border-[#64ffda]/18 bg-[#020c1b]/68 p-4 backdrop-blur-md">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-widest text-[#64ffda]">
                  Water Column Telemetry
                </span>
                <span
                  className="rounded-full border border-[#38bdf8]/30 bg-[#38bdf8]/10 px-2 py-0.5 text-[9px] font-medium text-[#7dd3fc]"
                  title={envMetrics.provenanceLabel}
                >
                  {envMetrics.provenance === 'estimated'
                    ? 'Estimated'
                    : envMetrics.provenance === 'measured'
                      ? 'Measured'
                      : 'Simulated Demo'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#8892b0]">Temp</span>
                  <span className="font-mono text-[#e6f1ff]">{envMetrics.temperature}°C</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#8892b0]">pH</span>
                  <span className="font-mono text-[#e6f1ff]">{envMetrics.ph}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#8892b0]">Dissolved O₂</span>
                  <span className="font-mono text-[#e6f1ff]">{envMetrics.dissolvedOxygen} mg/L</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#8892b0]">Salinity</span>
                  <span className="font-mono text-[#e6f1ff]">{envMetrics.salinity} ppt</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#8892b0]">Turbidity</span>
                  <span className="font-mono text-[#e6f1ff]">{envMetrics.turbidity} NTU</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#8892b0]">Microplastics</span>
                  <span className="font-mono text-[#e6f1ff]">{envMetrics.microplastics}/m³</span>
                </div>
              </div>

              <div className="mt-2.5 flex items-center justify-between border-t border-[#64ffda]/10 pt-2 text-[10px] text-[#8892b0]">
                <span>Hydrostatic: {envMetrics.pressureAtm} atm</span>
                <span>{envMetrics.backendSource === 'api_cached' ? 'API Cached' : 'Client Model'}</span>
              </div>
            </div>
          )}

          {/* Separate 5-Type Pollution Injector + Live Impact Response */}
          {!hudMinimal && (
            <div className="w-80 sm:w-[340px] rounded-2xl border border-[#64ffda]/18 bg-[#020c1b]/72 p-4 backdrop-blur-md">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-widest text-[#64ffda]">
                  Add Pollution to Ocean
                </span>
                {totalInjected > 0 && (
                  <button
                    onClick={onClearInjectedPollution}
                    className="flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300 transition hover:bg-emerald-500/30"
                    title="Activate Aqua Shield cleanup"
                  >
                    <Sparkles className="h-2.5 w-2.5" />
                    Clean ({totalInjected})
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-1.5">
                {[
                  {
                    key: 'plastic' as PollutionTypeKey,
                    label: '+ Plastic Bottles & Bags',
                    icon: <PackagePlus className="h-3.5 w-3.5 text-[#38bdf8]" />,
                    border: 'border-[#38bdf8]/25 hover:border-[#38bdf8] hover:bg-[#38bdf8]/15',
                    badge: 'bg-[#38bdf8]/20 text-[#7dd3fc]',
                  },
                  {
                    key: 'fishing' as PollutionTypeKey,
                    label: '+ Fishing Nets & Ropes',
                    icon: <Anchor className="h-3.5 w-3.5 text-amber-400" />,
                    border: 'border-amber-400/25 hover:border-amber-400 hover:bg-amber-400/15',
                    badge: 'bg-amber-400/20 text-amber-300',
                  },
                  {
                    key: 'chemical' as PollutionTypeKey,
                    label: '+ Chemical Contamination',
                    icon: <FlaskConical className="h-3.5 w-3.5 text-purple-400" />,
                    border: 'border-purple-400/25 hover:border-purple-400 hover:bg-purple-400/15',
                    badge: 'bg-purple-400/20 text-purple-300',
                  },
                  {
                    key: 'oil' as PollutionTypeKey,
                    label: '+ Oil Pollution',
                    icon: <Droplets className="h-3.5 w-3.5 text-rose-400" />,
                    border: 'border-rose-400/25 hover:border-rose-400 hover:bg-rose-400/15',
                    badge: 'bg-rose-400/20 text-rose-300',
                  },
                  {
                    key: 'microplastics' as PollutionTypeKey,
                    label: '+ Microplastics',
                    icon: <AlertTriangle className="h-3.5 w-3.5 text-teal-300" />,
                    border: 'border-teal-400/25 hover:border-teal-400 hover:bg-teal-400/15',
                    badge: 'bg-teal-400/20 text-teal-200',
                  },
                ].map((row) => {
                  const count = pollutionLevels[row.key];
                  return (
                    <div key={row.key} className="flex items-center gap-1.5">
                      <button
                        onClick={() => onInjectPollution(row.key)}
                        className={`flex flex-1 items-center justify-between rounded-xl border bg-[#0a192f]/75 px-2.5 py-1.5 text-left text-xs text-[#e6f1ff] transition ${row.border}`}
                      >
                        <span className="flex items-center gap-2">
                          {row.icon}
                          <span>{row.label}</span>
                        </span>
                        {count > 0 && (
                          <span className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${row.badge}`}>
                            {count}
                          </span>
                        )}
                      </button>
                      {count > 0 && (
                        <button
                          onClick={() => onRemovePollutionType(row.key)}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-rose-400/35 bg-rose-500/15 text-rose-300 transition hover:bg-rose-500/30"
                          title={`Remove ${row.key} pollution`}
                          aria-label={`Remove ${row.key}`}
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {activeImpacts.length > 0 && (
                <div className="mt-3 space-y-2 border-t border-[#64ffda]/15 pt-2.5 max-h-64 overflow-y-auto">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                    Active Ecosystem Impact
                  </div>
                  {activeImpacts.map((key) => {
                    const rule = POLLUTION_IMPACT_RULES[key];
                    return (
                      <div
                        key={key}
                        className="rounded-lg bg-[#0a192f]/80 px-2 py-1.5 text-[10px] leading-snug"
                      >
                        <div className="font-semibold" style={{ color: rule.accentColor }}>
                          {rule.shortLabel}: {rule.impactTitle}
                        </div>
                        <div className="text-[#a8b2d1]">{rule.impactDescription}</div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Top-right: Utility Controls (Sound, Headlamp, Reset View, Zen HUD, Fullscreen) */}
        <div className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-[#64ffda]/20 bg-[#020c1b]/70 p-2 backdrop-blur-md">
          <button
            onClick={onToggleHeadlamp}
            className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
              headlampOn
                ? 'bg-[#64ffda]/20 text-[#64ffda] border border-[#64ffda]/40'
                : 'text-[#8892b0] hover:text-[#e6f1ff]'
            }`}
            title="Toggle Submersible Headlamp"
          >
            <Flashlight className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Light</span>
          </button>

          <button
            onClick={onToggleSound}
            className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
              soundEnabled
                ? 'bg-[#64ffda]/20 text-[#64ffda] border border-[#64ffda]/40'
                : 'text-[#8892b0] hover:text-[#e6f1ff]'
            }`}
            title="Toggle Ambient Underwater Sound"
          >
            {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            <span className="hidden lg:inline">Audio</span>
          </button>

          <button
            onClick={onResetCamera}
            className="flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs text-[#8892b0] transition hover:bg-[#112240] hover:text-[#64ffda]"
            title="Reset Camera Position"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          <button
            onClick={onToggleHudMinimal}
            className="flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs text-[#8892b0] transition hover:bg-[#112240] hover:text-[#64ffda]"
            title={hudMinimal ? 'Show Panels' : 'Minimize Panels'}
          >
            {hudMinimal ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          </button>

          <button
            onClick={onToggleFullscreen}
            className="flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs text-[#8892b0] transition hover:bg-[#112240] hover:text-[#64ffda]"
            title="Toggle Fullscreen"
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </header>

      {/* MIDDLE: RIGHT-SIDE VERTICAL DEPTH SLIDER + CLICKED OBJECT INSPECTOR */}
      <div className="relative my-auto flex items-center justify-between">
        {/* Interactive Object Inspection Card (Left-middle when an organism or debris is clicked) */}
        <div className="pointer-events-auto">
          {selectedEntity && (
            <div className="w-72 sm:w-80 rounded-2xl border border-[#64ffda]/35 bg-[#020c1b]/82 p-4 backdrop-blur-xl shadow-[0_0_32px_rgba(100,255,218,0.14)]">
              <div className="mb-2 flex items-start justify-between gap-2">
                <div>
                  <span className="inline-block rounded-full bg-[#64ffda]/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#64ffda]">
                    {selectedEntity.kind === 'species' ? 'Marine Organism' : 'Marine Debris'}
                  </span>
                  <h3 className="mt-1.5 text-base font-bold text-[#e6f1ff]">
                    {selectedEntity.kind === 'species'
                      ? selectedEntity.commonName
                      : selectedEntity.categoryLabel}
                  </h3>
                  {selectedEntity.kind === 'species' && (
                    <p className="text-xs italic text-[#7dd3fc]">{selectedEntity.scientificName}</p>
                  )}
                </div>
                <button
                  onClick={onCloseEntity}
                  className="rounded-lg p-1 text-[#8892b0] transition hover:bg-[#112240] hover:text-[#64ffda]"
                  aria-label="Close details"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {selectedEntity.kind === 'waste' ? (
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between gap-2 border-b border-[#64ffda]/10 pb-1.5">
                    <span className="text-[#8892b0]">Material</span>
                    <span className="text-right font-medium text-[#e6f1ff]">
                      {selectedEntity.materialType}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 border-b border-[#64ffda]/10 pb-1.5">
                    <span className="text-[#8892b0]">Observed Depth</span>
                    <span className="font-mono text-[#64ffda]">
                      {selectedEntity.observedDepth.toLocaleString()} m
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 border-b border-[#64ffda]/10 pb-1.5">
                    <span className="text-[#8892b0]">Location</span>
                    <span className="text-right text-[#e6f1ff]">
                      {selectedEntity.observationLocation}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 border-b border-[#64ffda]/10 pb-1.5">
                    <span className="text-[#8892b0]">Detection Source</span>
                    <span className="text-right text-[#e6f1ff]">
                      {selectedEntity.detectionSource}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 border-b border-[#64ffda]/10 pb-1.5">
                    <span className="text-[#8892b0]">Buoyancy</span>
                    <span className="capitalize text-[#7dd3fc]">{selectedEntity.buoyancy}</span>
                  </div>
                  <div className="pt-1">
                    <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-[#64ffda]">
                      Environmental Impact
                    </div>
                    <p className="leading-relaxed text-[#a8b2d1]">
                      {selectedEntity.environmentalImpact}
                    </p>
                  </div>
                  <button
                    onClick={() => onRemoveSingleWaste(selectedEntity.id)}
                    className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/30"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Remove This Garbage</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between gap-2 border-b border-[#64ffda]/10 pb-1.5">
                    <span className="text-[#8892b0]">Habitat</span>
                    <span className="text-right text-[#e6f1ff]">{selectedEntity.habitat}</span>
                  </div>
                  <div className="flex justify-between gap-2 border-b border-[#64ffda]/10 pb-1.5">
                    <span className="text-[#8892b0]">Depth Range</span>
                    <span className="text-right font-mono text-[#64ffda]">
                      {selectedEntity.typicalDepthRange}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 border-b border-[#64ffda]/10 pb-1.5">
                    <span className="text-[#8892b0]">Conservation</span>
                    <span className="text-right text-[#7dd3fc]">
                      {selectedEntity.conservationStatus}
                    </span>
                  </div>
                  <p className="pt-1 leading-relaxed text-[#a8b2d1]">
                    {selectedEntity.description}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* BOTTOM NAVIGATION & POLLUTION VISUALIZATION CONTROLS */}
      <footer className="flex flex-wrap items-end justify-between gap-3">
        {/* Bottom-left: Pollution & Ecosystem Visualization Bar */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-2xl border border-[#64ffda]/20 bg-[#020c1b]/72 p-2.5 backdrop-blur-md">
          <button
            onClick={onToggleGarbage}
            className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
              showGarbage
                ? 'bg-[#64ffda]/20 text-[#64ffda] border border-[#64ffda]/40'
                : 'bg-[#0a192f]/60 text-[#8892b0]'
            }`}
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Waste</span>
          </button>

          <button
            onClick={onToggleMarineLife}
            className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
              showMarineLife
                ? 'bg-[#64ffda]/20 text-[#64ffda] border border-[#64ffda]/40'
                : 'bg-[#0a192f]/60 text-[#8892b0]'
            }`}
          >
            <Fish className="h-3.5 w-3.5" />
            <span>Animals</span>
          </button>

          <button
            onClick={onTogglePlants}
            className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
              showPlants
                ? 'bg-[#64ffda]/20 text-[#64ffda] border border-[#64ffda]/40'
                : 'bg-[#0a192f]/60 text-[#8892b0]'
            }`}
          >
            <Leaf className="h-3.5 w-3.5" />
            <span>Flora</span>
          </button>

          <div className="h-5 w-px bg-[#64ffda]/15" />

          <select
            aria-label="Filter Waste Category"
            value={categoryFilter}
            onChange={(e) => onChangeCategory(e.target.value as WasteCategory)}
            className="rounded-xl border border-[#64ffda]/20 bg-[#0a192f]/90 px-2.5 py-1.5 text-xs text-[#e6f1ff] outline-none focus:border-[#64ffda]"
          >
            {CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>

          <button
            onClick={onToggleEcosystemMode}
            className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
              ecosystemMode === 'healthy'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                : 'bg-amber-500/15 text-amber-300 border border-amber-400/30'
            }`}
            title="Switch between Polluted and Healthy baseline visualizations"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>{ecosystemMode === 'healthy' ? 'Healthy Ocean' : 'Polluted Survey'}</span>
          </button>

          <button
            onClick={onTogglePollutionDensity}
            className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
              pollutionDensityMode
                ? 'bg-rose-500/20 text-rose-300 border border-rose-400/40'
                : 'bg-[#0a192f]/60 text-[#8892b0] hover:text-[#e6f1ff]'
            }`}
            title="Highlight concentrated waste zones"
          >
            <Flame className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Density Heat</span>
          </button>
        </div>

        {/* Bottom-right: Navigation Hints (Desktop) + Touch Dive Controls (Mobile) */}
        <div className="pointer-events-auto flex items-center gap-2">
          {/* Desktop Navigation Hint */}
          <div className="hidden md:flex items-center gap-3 rounded-2xl border border-[#64ffda]/15 bg-[#020c1b]/65 px-3.5 py-2 text-[11px] text-[#8892b0] backdrop-blur-md">
            <span><strong className="text-[#64ffda]">Drag</strong> Look</span>
            <span><strong className="text-[#64ffda]">WASD</strong> Swim</span>
            <span><strong className="text-[#64ffda]">E / Q</strong> Rise / Dive</span>
            <span><strong className="text-[#64ffda]">Click</strong> Inspect</span>
          </div>

          {/* Mobile Touch Swim/Dive Controls */}
          <div className="flex md:hidden items-center gap-1 rounded-2xl border border-[#64ffda]/20 bg-[#020c1b]/75 p-1.5 backdrop-blur-md">
            <button
              onPointerDown={() => { mobileMoveRef.current.forward = 1; }}
              onPointerUp={() => { mobileMoveRef.current.forward = 0; }}
              onPointerLeave={() => { mobileMoveRef.current.forward = 0; }}
              className="rounded-lg bg-[#112240] px-2.5 py-1.5 text-xs text-[#64ffda]"
            >
              Swim
            </button>
            <button
              onPointerDown={() => { mobileMoveRef.current.vertical = 1; }}
              onPointerUp={() => { mobileMoveRef.current.vertical = 0; }}
              onPointerLeave={() => { mobileMoveRef.current.vertical = 0; }}
              className="rounded-lg bg-[#112240] p-1.5 text-[#64ffda]"
              aria-label="Ascend"
            >
              <ChevronUp className="h-4 w-4" />
            </button>
            <button
              onPointerDown={() => { mobileMoveRef.current.vertical = -1; }}
              onPointerUp={() => { mobileMoveRef.current.vertical = 0; }}
              onPointerLeave={() => { mobileMoveRef.current.vertical = 0; }}
              className="rounded-lg bg-[#112240] p-1.5 text-[#64ffda]"
              aria-label="Dive"
            >
              <ChevronDown className="h-4 w-4" />
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
