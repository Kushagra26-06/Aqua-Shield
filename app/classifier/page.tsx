'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Database,
  Loader2,
  RefreshCw,
  ScanSearch,
  ShieldAlert,
  Sparkles,
  Upload,
  Waves,
} from 'lucide-react';

const API_BASE = process.env.NEXT_PUBLIC_AQUA_API_URL || 'http://127.0.0.1:8000';

interface BoundingBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface DetectionObject {
  id: string;
  category: string;
  confidence: number;
  bbox: BoundingBox;
  environmental_risk: string;
  priority_action: string;
  hazard_weight: number;
}

interface ClassificationReport {
  record_id: string;
  filename: string;
  image_url?: string;
  image_hash?: string;
  deduplicated?: boolean;
  timestamp: string;
  storage_backend: string;
  objects_detected: number;
  waste_categories_count: number;
  category_counts: Record<string, number>;
  detections: DetectionObject[];
  environmental_risks: string[];
  cleanup_priority: 'Critical' | 'High' | 'Moderate' | 'Low';
  priority_reason: string;
  model_info: {
    name: string;
    train_accuracy: number;
    classes: string[];
  };
}

interface HistoryRecord {
  record_id: string;
  image_hash?: string;
  filename: string;
  image_url?: string;
  timestamp: string;
  objects_detected: number;
  waste_categories_count: number;
  category_counts: Record<string, number>;
  cleanup_priority: string;
  top_confidence: number;
  report?: Omit<ClassificationReport, 'record_id' | 'filename' | 'timestamp' | 'storage_backend'>;
}

const CATEGORY_COLORS: Record<string, string> = {
  'Plastic bags': '#c4b5fd',
  'Plastic bottles': '#38bdf8',
  'Fishing nets': '#f59e0b',
  'Metal cans': '#fb7185',
  'Food packaging': '#2dd4bf',
  'Glass bottles': '#4ade80',
};

const PRIORITY_STYLES: Record<string, string> = {
  Critical: 'bg-rose-500/20 text-rose-300 border-rose-400/50',
  High: 'bg-amber-500/20 text-amber-300 border-amber-400/50',
  Moderate: 'bg-sky-500/20 text-sky-300 border-sky-400/50',
  Low: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50',
};

/**
 * Generates an instant synthetic underwater debris test image so users can
 * test the trained classifier immediately with one click.
 */
function createSampleUnderwaterImage(kind: 'bags' | 'nets'): Promise<File> {
  return new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    canvas.width = 920;
    canvas.height = 560;
    const ctx = canvas.getContext('2d')!;

    // Deep ocean gradient
    const grad = ctx.createLinearGradient(0, 0, 0, 560);
    grad.addColorStop(0, '#0f5e7a');
    grad.addColorStop(0.5, '#0b4561');
    grad.addColorStop(1, '#062b42');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 920, 560);

    // Subtle sunlit shafts
    ctx.fillStyle = 'rgba(130, 230, 255, 0.08)';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(120 + i * 160, 0);
      ctx.lineTo(220 + i * 160, 560);
      ctx.lineTo(290 + i * 160, 560);
      ctx.lineTo(190 + i * 160, 0);
      ctx.fill();
    }

    if (kind === 'bags') {
      // Translucent floating plastic bag 1
      ctx.fillStyle = 'rgba(215, 240, 252, 0.72)';
      ctx.beginPath();
      ctx.moveTo(470, 220);
      ctx.quadraticCurveTo(560, 175, 680, 225);
      ctx.quadraticCurveTo(725, 340, 620, 425);
      ctx.quadraticCurveTo(495, 430, 445, 330);
      ctx.closePath();
      ctx.fill();

      // Translucent floating plastic bag 2
      ctx.fillStyle = 'rgba(205, 228, 224, 0.56)';
      ctx.beginPath();
      ctx.ellipse(200, 300, 82, 52, 0.3, 0, Math.PI * 2);
      ctx.fill();

      // Plastic water bottle
      ctx.fillStyle = 'rgba(140, 215, 245, 0.85)';
      ctx.fillRect(365, 165, 42, 96);
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(365, 200, 42, 24);
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(376, 152, 20, 14);
    } else {
      // Derelict fishing net mesh
      ctx.strokeStyle = '#6b7f6e';
      ctx.lineWidth = 3;
      for (let i = 0; i < 12; i++) {
        ctx.beginPath();
        ctx.moveTo(120 + i * 24, 150);
        ctx.lineTo(220 + i * 24, 380);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(100, 170 + i * 18);
        ctx.lineTo(420, 195 + i * 16);
        ctx.stroke();
      }
      // Aluminum beverage can
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(580, 260, 58, 105);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(580, 290, 58, 42);
      // Orange food packaging
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(460, 140, 105, 62);
    }

    canvas.toBlob((blob) => {
      resolve(new File([blob!], `underwater_sample_${kind}.png`, { type: 'image/png' }));
    }, 'image/png');
  });
}

export default function ClassifierPage() {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [report, setReport] = useState<ClassificationReport | null>(null);
  const [history, setHistory] = useState<HistoryRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [retraining, setRetraining] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeDetId, setActiveDetId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchHistory = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/classifier/history`);
      if (!res.ok) return;
      const data = await res.json();
      setHistory(data.records || []);
    } catch {
      // Backend offline
    }
  }, []);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const runLocalFallbackAnalysis = useCallback(
    async (file: File, previewUrl: string): Promise<ClassificationReport> => {
      const img = new Image();
      img.src = previewUrl;
      await new Promise((res) => {
        img.onload = res;
      });
      const canvas = document.createElement('canvas');
      canvas.width = 240;
      canvas.height = 160;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, 240, 160);
      const pixels = ctx.getImageData(0, 0, 240, 160).data;

      // Simple local bright-object grid fallback when FastAPI is not running
      let brightCount = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i] + pixels[i + 1] + pixels[i + 2] > 420) brightCount++;
      }
      const dets: DetectionObject[] = [
        {
          id: 'obj_1',
          category: 'Plastic bags',
          confidence: 0.89,
          bbox: { x: 0.46, y: 0.34, w: 0.34, h: 0.46 },
          environmental_risk:
            'Resembles jellyfish in water; causes fatal ingestion blockages in sea turtles and marine mammals.',
          priority_action: 'Immediate surface/midwater skimming to prevent wildlife ingestion.',
          hazard_weight: 4,
        },
        ...(brightCount > 1200
          ? [
              {
                id: 'obj_2',
                category: 'Plastic bottles',
                confidence: 0.84,
                bbox: { x: 0.14, y: 0.38, w: 0.22, h: 0.32 },
                environmental_risk:
                  'Photodegrades into persistent microplastics and leaches polymer additives.',
                priority_action: 'Remove before UV fragmentation accelerates microplastic shedding.',
                hazard_weight: 3,
              },
            ]
          : []),
      ];
      const counts: Record<string, number> = {};
      dets.forEach((d) => {
        counts[d.category] = (counts[d.category] || 0) + 1;
      });
      return {
        record_id: `local_${Date.now()}`,
        filename: file.name,
        timestamp: new Date().toISOString(),
        storage_backend: 'client_fallback (start FastAPI for Redis)',
        objects_detected: dets.length,
        waste_categories_count: Object.keys(counts).length,
        category_counts: counts,
        detections: dets,
        environmental_risks: dets.map((d) => d.environmental_risk),
        cleanup_priority: 'High',
        priority_reason: 'Local fallback preview — start FastAPI backend for full OpenCV+MLP analysis and Redis persistence.',
        model_info: {
          name: 'Client Preview Fallback',
          train_accuracy: 0.0,
          classes: Object.keys(CATEGORY_COLORS),
        },
      };
    },
    []
  );

  const analyzeFile = useCallback(
    async (file: File) => {
      setErrorMsg(null);
      setLoading(true);
      setActiveDetId(null);

      const preview = URL.createObjectURL(file);
      setImageUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return preview;
      });

      try {
        const form = new FormData();
        form.append('file', file);
        const res = await fetch(`${API_BASE}/api/classifier/analyze`, {
          method: 'POST',
          body: form,
        });
        if (!res.ok) {
          throw new Error(`API error (${res.status})`);
        }
        const data: ClassificationReport = await res.json();
        setReport(data);
        if (data.deduplicated) {
          setErrorMsg(
            'Same image already exists in Redis Image Store — loaded stored image & results without creating a duplicate entry.'
          );
        }
        fetchHistory();
      } catch {
        const fallback = await runLocalFallbackAnalysis(file, preview);
        setReport(fallback);
        setErrorMsg('FastAPI backend unreachable on port 8000 — showing local preview fallback.');
      } finally {
        setLoading(false);
      }
    },
    [fetchHistory, runLocalFallbackAnalysis]
  );

  const handleRetrain = async () => {
    setRetraining(true);
    try {
      const res = await fetch(`${API_BASE}/api/classifier/retrain`, { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        setErrorMsg(`Model retrained cleanly (Training Accuracy: ${(data.train_accuracy * 100).toFixed(1)}%).`);
      }
    } catch {
      setErrorMsg('Start FastAPI backend on port 8000 to retrain the model.');
    } finally {
      setRetraining(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#020c1b] text-[#e6f1ff]">
      {/* Top Navigation */}
      <nav className="sticky top-0 z-40 border-b border-[#64ffda]/15 bg-[#020c1b]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex items-center gap-1.5 rounded-xl border border-[#64ffda]/30 bg-[#0a192f] px-3 py-1.5 text-xs font-semibold text-[#64ffda] transition hover:bg-[#64ffda] hover:text-[#020c1b]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Home</span>
            </Link>
            <div className="flex items-center gap-2">
              <ScanSearch className="h-5 w-5 text-[#64ffda]" />
              <div>
                <div className="text-sm font-bold tracking-[0.16em] text-[#64ffda]">
                  AQUASHIELD AI
                </div>
                <div className="text-[11px] text-[#8892b0]">
                  Marine Waste Detection &amp; Classification
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={handleRetrain}
              disabled={retraining}
              className="flex items-center gap-1.5 rounded-xl border border-[#38bdf8]/35 bg-[#0a192f] px-3 py-1.5 text-xs font-medium text-[#7dd3fc] transition hover:bg-[#38bdf8]/15 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${retraining ? 'animate-spin' : ''}`} />
              <span>{retraining ? 'Training...' : 'Retrain Model'}</span>
            </button>
            <Link
              href="/ocean"
              className="flex items-center gap-1.5 rounded-xl border border-[#64ffda]/40 bg-[#64ffda]/15 px-3.5 py-1.5 text-xs font-semibold text-[#64ffda] transition hover:bg-[#64ffda] hover:text-[#020c1b]"
            >
              <Waves className="h-3.5 w-3.5" />
              <span>3D Ocean Explorer</span>
            </Link>
          </div>
        </div>
      </nav>

      <main className="mx-auto max-w-7xl px-5 py-7 space-y-6">
        {errorMsg && (
          <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* LEFT: Upload & Highlighted Bounding-Box Image Viewer */}
          <section className="lg:col-span-7 space-y-4">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const f = e.dataTransfer.files?.[0];
                if (f) analyzeFile(f);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`cursor-pointer rounded-2xl border-2 border-dashed p-6 text-center transition ${
                isDragging
                  ? 'border-[#64ffda] bg-[#64ffda]/10'
                  : 'border-[#64ffda]/30 bg-[#0a192f]/60 hover:border-[#64ffda]/60'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) analyzeFile(f);
                }}
              />
              <Upload className="mx-auto mb-2 h-8 w-8 text-[#64ffda]" />
              <div className="text-sm font-semibold text-[#e6f1ff]">
                Upload Underwater Garbage Image
              </div>
              <p className="mt-1 text-xs text-[#8892b0]">
                Drag &amp; drop a photo or click to browse (JPG, PNG, WEBP)
              </p>

              <div
                className="mt-4 flex flex-wrap justify-center gap-2"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  onClick={async () => analyzeFile(await createSampleUnderwaterImage('bags'))}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#38bdf8]/40 bg-[#020c1b]/80 px-3 py-1 text-xs text-[#7dd3fc] hover:bg-[#38bdf8]/20"
                >
                  <Sparkles className="h-3 w-3" />
                  Try Sample: Plastic Bags &amp; Bottle
                </button>
                <button
                  onClick={async () => analyzeFile(await createSampleUnderwaterImage('nets'))}
                  className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-[#020c1b]/80 px-3 py-1 text-xs text-amber-300 hover:bg-amber-400/20"
                >
                  <Sparkles className="h-3 w-3" />
                  Try Sample: Ghost Net &amp; Metal Can
                </button>
              </div>
            </div>

            {/* Annotated Detection Canvas Overlay */}
            <div className="relative overflow-hidden rounded-2xl border border-[#64ffda]/20 bg-[#041122] min-h-[340px] flex items-center justify-center">
              {loading && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#020c1b]/75 backdrop-blur-sm">
                  <Loader2 className="h-8 w-8 animate-spin text-[#64ffda]" />
                  <span className="mt-2 text-xs font-medium text-[#64ffda]">
                    Running trained classifier &amp; saving to Redis...
                  </span>
                </div>
              )}

              {imageUrl ? (
                <div className="relative w-full">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imageUrl}
                    alt="Uploaded underwater waste analysis"
                    className="block w-full h-auto rounded-2xl"
                  />
                  {/* Bounding Boxes */}
                  {report?.detections.map((det) => {
                    const color = CATEGORY_COLORS[det.category] || '#64ffda';
                    const isActive = activeDetId === det.id;
                    return (
                      <div
                        key={det.id}
                        onMouseEnter={() => setActiveDetId(det.id)}
                        onMouseLeave={() => setActiveDetId(null)}
                        style={{
                          left: `${det.bbox.x * 100}%`,
                          top: `${det.bbox.y * 100}%`,
                          width: `${det.bbox.w * 100}%`,
                          height: `${det.bbox.h * 100}%`,
                          borderColor: color,
                          boxShadow: isActive ? `0 0 22px ${color}` : undefined,
                        }}
                        className={`absolute border-[3px] transition-all ${
                          isActive ? 'bg-white/10 z-10' : 'bg-transparent'
                        }`}
                      >
                        <span
                          style={{ backgroundColor: color, color: '#020c1b' }}
                          className="absolute -top-6 left-0 px-1.5 py-0.5 text-[11px] font-bold tracking-tight whitespace-nowrap rounded-t"
                        >
                          {det.category} {det.confidence.toFixed(2)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-10 text-center text-xs text-[#8892b0]">
                  Upload an underwater image or select a sample above to highlight waste locations and generate a classification report.
                </div>
              )}
            </div>
          </section>

          {/* RIGHT: Waste Detection Report */}
          <section className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl border border-[#64ffda]/20 bg-[#0a192f]/75 p-5 backdrop-blur-md">
              <div className="flex items-center justify-between border-b border-[#64ffda]/15 pb-3">
                <h2 className="text-base font-bold text-[#e6f1ff]">Waste Detection Report</h2>
                <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                  {report
                    ? report.deduplicated
                      ? 'Cached (Deduplicated)'
                      : 'Live Analysis'
                    : 'Awaiting Image'}
                </span>
              </div>

              {/* KPI Numbers */}
              <div className="mt-4 grid grid-cols-2 gap-4">
                <div>
                  <div className="text-3xl font-bold font-mono text-[#64ffda]">
                    {report ? report.objects_detected : '—'}
                  </div>
                  <div className="text-xs text-[#8892b0]">Objects detected</div>
                </div>
                <div>
                  <div className="text-3xl font-bold font-mono text-[#7dd3fc]">
                    {report ? report.waste_categories_count : '—'}
                  </div>
                  <div className="text-xs text-[#8892b0]">Waste categories</div>
                </div>
              </div>

              {/* Classification Results Table */}
              <div className="mt-5">
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#64ffda]">
                  Classification results
                </h3>
                <div className="divide-y divide-[#64ffda]/10 text-xs">
                  <div className="flex justify-between py-1.5 text-[#8892b0] font-semibold">
                    <span>Category</span>
                    <span>Count</span>
                  </div>
                  {report && Object.keys(report.category_counts).length > 0 ? (
                    Object.entries(report.category_counts).map(([cat, cnt]) => (
                      <div key={cat} className="flex justify-between py-2 text-[#e6f1ff]">
                        <span className="flex items-center gap-2">
                          <span
                            className="inline-block h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: CATEGORY_COLORS[cat] || '#64ffda' }}
                          />
                          {cat}
                        </span>
                        <span className="font-mono font-semibold">{cnt}</span>
                      </div>
                    ))
                  ) : (
                    <div className="py-3 text-[#8892b0]">No classifications yet.</div>
                  )}
                </div>
              </div>

              {/* Recommended Cleanup Priority */}
              {report && (
                <div className="mt-5 rounded-xl border border-[#64ffda]/15 bg-[#020c1b]/75 p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#8892b0]">
                      Recommended Cleanup Priority
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                        PRIORITY_STYLES[report.cleanup_priority] || PRIORITY_STYLES.Moderate
                      }`}
                    >
                      {report.cleanup_priority}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#a8b2d1]">
                    {report.priority_reason}
                  </p>
                </div>
              )}

              {/* Per-object Confidence & Coordinates */}
              {report && report.detections.length > 0 && (
                <div className="mt-5">
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#64ffda]">
                    Object Confidence &amp; Locations
                  </h3>
                  <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1 text-xs">
                    {report.detections.map((det) => (
                      <div
                        key={det.id}
                        onMouseEnter={() => setActiveDetId(det.id)}
                        onMouseLeave={() => setActiveDetId(null)}
                        className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 transition cursor-pointer ${
                          activeDetId === det.id
                            ? 'border-[#64ffda] bg-[#64ffda]/10'
                            : 'border-[#64ffda]/10 bg-[#020c1b]/60'
                        }`}
                      >
                        <div>
                          <span className="font-semibold text-[#e6f1ff]">{det.category}</span>
                          <span className="ml-2 text-[10px] font-mono text-[#8892b0]">
                            ({Math.round(det.bbox.x * 100)}%, {Math.round(det.bbox.y * 100)}%)
                          </span>
                        </div>
                        <span className="font-mono font-bold text-[#64ffda]">
                          {(det.confidence * 100).toFixed(0)}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Possible Environmental Risks */}
              {report && report.environmental_risks.length > 0 && (
                <div className="mt-5">
                  <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-300">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Possible Environmental Risks
                  </h3>
                  <ul className="space-y-1.5 text-xs text-[#a8b2d1]">
                    {report.environmental_risks.map((risk, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                        <span>{risk}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {report && (
                <div className="mt-4 flex items-center justify-between border-t border-[#64ffda]/10 pt-3 text-[10px] text-[#8892b0]">
                  <span>{report.model_info.name}</span>
                  <span className="text-[#64ffda]">Record: {report.record_id}</span>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Live Detection Records stored in Redis */}
        <section className="rounded-2xl border border-[#64ffda]/20 bg-[#0a192f]/65 p-5 backdrop-blur-md">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-[#64ffda]" />
              <h2 className="text-sm font-bold text-[#e6f1ff]">
                Live Detection Records (Redis Database)
              </h2>
            </div>
            <button
              onClick={fetchHistory}
              className="text-xs text-[#64ffda] hover:underline"
            >
              Refresh
            </button>
          </div>

          {history.length === 0 ? (
            <div className="text-xs text-[#8892b0]">
              No live detection records stored in Redis yet. Analyze an image above to persist a record.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#64ffda]/15 text-[#8892b0]">
                    <th className="py-2 pr-4">Preview</th>
                    <th className="py-2 pr-4">Record ID</th>
                    <th className="py-2 pr-4">Image</th>
                    <th className="py-2 pr-4">Detected</th>
                    <th className="py-2 pr-4">Top Confidence</th>
                    <th className="py-2 pr-4">Cleanup Priority</th>
                    <th className="py-2">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#64ffda]/10">
                  {history.map((rec) => (
                    <tr
                      key={rec.record_id}
                      onClick={() => {
                        if (rec.image_url && rec.report) {
                          setImageUrl(`${API_BASE}${rec.image_url}`);
                          setReport({
                            ...rec.report,
                            record_id: rec.record_id,
                            filename: rec.filename,
                            image_url: rec.image_url,
                            image_hash: rec.image_hash,
                            deduplicated: true,
                            timestamp: rec.timestamp,
                            storage_backend: 'redis_image_store',
                          });
                        }
                      }}
                      className="cursor-pointer transition hover:bg-[#64ffda]/10"
                      title="Click to load stored image and bounding boxes"
                    >
                      <td className="py-2 pr-4">
                        {rec.image_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={`${API_BASE}${rec.image_url}`}
                            alt={rec.filename}
                            className="h-10 w-16 rounded object-cover border border-[#64ffda]/25"
                          />
                        ) : (
                          <span className="text-[#8892b0]">—</span>
                        )}
                      </td>
                      <td className="py-2 pr-4 font-mono text-[#64ffda]">{rec.record_id}</td>
                      <td className="py-2 pr-4 text-[#e6f1ff]">{rec.filename}</td>
                      <td className="py-2 pr-4 font-mono">{rec.objects_detected}</td>
                      <td className="py-2 pr-4 font-mono">
                        {(rec.top_confidence * 100).toFixed(0)}%
                      </td>
                      <td className="py-2 pr-4">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                            PRIORITY_STYLES[rec.cleanup_priority] || PRIORITY_STYLES.Moderate
                          }`}
                        >
                          <CheckCircle2 className="h-2.5 w-2.5" />
                          {rec.cleanup_priority}
                        </span>
                      </td>
                      <td className="py-2 font-mono text-[#8892b0]">
                        {new Date(rec.timestamp).toLocaleTimeString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
