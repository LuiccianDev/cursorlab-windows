import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Crosshair,
  FolderUp,
  RotateCcw,
  Scissors,
  Target,
} from 'lucide-react';
import {
  CURSOR_STATES,
  CursorHotspot,
  CursorStateId,
  getCursorStateById,
} from '../data/cursorStates';
import { CursorPack, StateAnimationConfig } from '../utils/packStorage';

interface ClickSample {
  id: number;
  xPct: number;
  yPct: number;
  dx: number;
  dy: number;
  dist: number;
  hit: boolean;
}

interface CursorTestBenchWindowProps {
  style: React.CSSProperties;
  maximized: boolean;
  isTop: boolean;
  width: number;
  height: number;
  onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => void;
  onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => void;
  onTitlePointerDown: (e: React.PointerEvent<HTMLDivElement>) => void;
  onToggleMaximize: () => void;
  windowControls: React.ReactNode;
  packs: CursorPack[];
  activePackId: string;
  onSwitchPack: (id: string) => void;
  activeStateId: CursorStateId;
  activeHotspot: CursorHotspot;
  customSprites: Partial<Record<CursorStateId, string>>;
  animations: Partial<Record<CursorStateId, StateAnimationConfig>>;
  onOpenImporter: (mode: 'bulk' | 'slicer') => void;
  onPlaySound: (kind: 'click' | 'open' | 'blocked' | 'success') => void;
}

const TARGET_SEQUENCE: { xPct: number; yPct: number }[] = [
  { xPct: 50, yPct: 50 },
  { xPct: 26, yPct: 30 },
  { xPct: 74, yPct: 34 },
  { xPct: 32, yPct: 72 },
  { xPct: 70, yPct: 68 },
  { xPct: 50, yPct: 24 },
  { xPct: 22, yPct: 54 },
  { xPct: 78, yPct: 52 },
  { xPct: 48, yPct: 76 },
];

export const CursorTestBenchWindow: React.FC<CursorTestBenchWindowProps> = ({
  style,
  maximized,
  isTop,
  width,
  height,
  onPointerMove,
  onPointerDown,
  onTitlePointerDown,
  onToggleMaximize,
  windowControls,
  packs,
  activePackId,
  onSwitchPack,
  activeStateId,
  activeHotspot,
  customSprites,
  animations,
  onOpenImporter,
  onPlaySound,
}) => {
  const [targetIdx, setTargetIdx] = useState(0);
  const [fineTarget, setFineTarget] = useState(false);
  const [samples, setSamples] = useState<ClickSample[]>([]);
  const [verifiedStates, setVerifiedStates] = useState<Set<CursorStateId>>(
    () => new Set<CursorStateId>(),
  );
  const [benchText, setBenchText] = useState('Type here to verify I-Beam');
  const [reticleCoord, setReticleCoord] = useState({ x: 0, y: 0 });
  const [miniInkActive, setMiniInkActive] = useState(false);
  const miniCanvasRef = useRef<HTMLCanvasElement>(null);

  const currentTarget = TARGET_SEQUENCE[targetIdx % TARGET_SEQUENCE.length];
  const hitRadiusPx = fineTarget ? 6 : 10;

  const stats = useMemo(() => {
    if (samples.length === 0) {
      return { count: 0, hits: 0, rate: 0, avgErr: 0 };
    }
    const hits = samples.filter((s) => s.hit).length;
    const totalDist = samples.reduce((acc, s) => acc + s.dist, 0);
    return {
      count: samples.length,
      hits,
      rate: Math.round((hits / samples.length) * 100),
      avgErr: Math.round((totalDist / samples.length) * 10) / 10,
    };
  }, [samples]);

  const markVerified = (id: CursorStateId) => {
    setVerifiedStates((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  const handleArenaClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;
    const targetX = (currentTarget.xPct / 100) * rect.width;
    const targetY = (currentTarget.yPct / 100) * rect.height;
    const dx = Math.round(clickX - targetX);
    const dy = Math.round(clickY - targetY);
    const dist = Math.round(Math.hypot(dx, dy));
    const hit = dist <= hitRadiusPx;

    onPlaySound(hit ? 'success' : 'click');
    setSamples((prev) => [
      ...prev.slice(-11),
      {
        id: Date.now() + Math.random(),
        xPct: (clickX / rect.width) * 100,
        yPct: (clickY / rect.height) * 100,
        dx,
        dy,
        dist,
        hit,
      },
    ]);
    setTargetIdx((prev) => (prev + 1) % TARGET_SEQUENCE.length);
  };

  const startMiniInk = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = miniCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const r = canvas.getBoundingClientRect();
    ctx.strokeStyle = '#D6336C';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(e.clientX - r.left, e.clientY - r.top);
    setMiniInkActive(true);
    markVerified('handwrite');
  };

  const moveMiniInk = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!miniInkActive) return;
    const canvas = miniCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const r = canvas.getBoundingClientRect();
    ctx.lineTo(e.clientX - r.left, e.clientY - r.top);
    ctx.stroke();
  };

  const clearMiniInk = () => {
    const canvas = miniCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
  };

  const activeState = getCursorStateById(activeStateId);
  const lastSample = samples[samples.length - 1] ?? null;

  return (
    <div
      onPointerMove={onPointerMove}
      onPointerDown={onPointerDown}
      style={style}
      data-testid="cursor-test-bench-window"
      className={`absolute flex flex-col overflow-hidden border bg-white ${
        isTop
          ? 'border-[#B9C2D0] shadow-2xl'
          : 'border-[#D8DEE6] opacity-95 shadow-lg'
      } ${maximized ? 'rounded-none' : 'rounded-xl'}`}
    >
      {/* Window Title Bar */}
      <div
        data-cursor-state="move"
        onPointerDown={onTitlePointerDown}
        onDoubleClick={onToggleMaximize}
        className="flex h-10 shrink-0 items-center justify-between border-b border-[#EAECF0] bg-[#F3F4F8] px-3"
      >
        <div className="flex min-w-0 items-center gap-2 text-xs font-medium text-[#1F2937]">
          <Target className="h-4 w-4 shrink-0 text-[#D6336C]" />
          <span className="truncate">Cursor Test Bench · Live Accuracy & 12-State Sweep</span>
        </div>
        {windowControls}
      </div>

      {/* Pack Switcher & Studio Importer Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAECF0] bg-[#FAF7F8] px-3 py-2 text-xs">
        <label className="flex items-center gap-2 text-[11px] font-medium text-[#4B5563]">
          <span>Pack</span>
          <select
            aria-label="Switch active cursor pack from Test Bench"
            data-cursor-state="link"
            value={activePackId}
            onChange={(e) => {
              onPlaySound('click');
              onSwitchPack(e.target.value);
            }}
            className="rounded-md border border-[#E8E1E5] bg-white px-2 py-1 text-[11px] font-semibold text-[#161115] focus:border-[#D6336C] focus:outline-none"
          >
            {packs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            data-cursor-state="link"
            onClick={() => {
              onPlaySound('open');
              onOpenImporter('bulk');
            }}
            className="inline-flex items-center gap-1 rounded-md border border-[#E8E1E5] bg-white px-2 py-1 text-[11px] font-medium whitespace-nowrap text-[#374151] hover:bg-[#F3F4F6]"
          >
            <FolderUp className="h-3 w-3 text-[#D6336C]" />
            Bulk import
          </button>
          <button
            type="button"
            data-cursor-state="link"
            onClick={() => {
              onPlaySound('open');
              onOpenImporter('slicer');
            }}
            className="inline-flex items-center gap-1 rounded-md border border-[#E8E1E5] bg-white px-2 py-1 text-[11px] font-medium whitespace-nowrap text-[#374151] hover:bg-[#F3F4F6]"
          >
            <Scissors className="h-3 w-3 text-[#D6336C]" />
            Slice .ani sheet
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-3.5 md:grid-cols-12">
        {/* Left: Precision Click-Accuracy Arena */}
        <div className="flex flex-col gap-2.5 md:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold text-[#161115]">
                Hotspot Click-Accuracy Arena
              </h3>
              <p className="text-[11px] text-[#6B7280]">
                Click the red center dot to verify real click registration.
              </p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                data-cursor-state="link"
                onClick={() => {
                  onPlaySound('click');
                  setFineTarget((prev) => !prev);
                }}
                className={`rounded-md border px-2 py-0.5 text-[10.5px] font-medium transition-colors ${
                  fineTarget
                    ? 'border-[#D6336C] bg-[#FDEEF3] text-[#9D174D]'
                    : 'border-[#E8E1E5] bg-white text-[#4B5563]'
                }`}
              >
                {fineTarget ? 'Fine (±6px)' : 'Standard (±10px)'}
              </button>
              <button
                type="button"
                data-cursor-state="link"
                aria-label="Reset accuracy stats"
                onClick={() => {
                  onPlaySound('click');
                  setSamples([]);
                  setTargetIdx(0);
                }}
                className="rounded-md border border-[#E8E1E5] bg-white p-1 text-[#4B5563] hover:bg-[#F3F4F6]"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            </div>
          </div>

          {/* Clickable Target Pad */}
          <div
            data-cursor-state="normal"
            onMouseEnter={() => markVerified('normal')}
            onClick={handleArenaClick}
            className="hotspot-grid-bg relative min-h-[210px] flex-1 overflow-hidden rounded-xl border border-[#D8CAD2]"
          >
            {/* Previous click markers */}
            {samples.map((s) => (
              <span
                key={s.id}
                aria-hidden="true"
                style={{ left: `${s.xPct}%`, top: `${s.yPct}%` }}
                className={`pointer-events-none absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full ${
                  s.hit ? 'bg-[#027A48]/70' : 'bg-[#D6336C]/60'
                }`}
              />
            ))}

            {/* Active shifting target */}
            <div
              aria-hidden="true"
              style={{
                left: `${currentTarget.xPct}%`,
                top: `${currentTarget.yPct}%`,
                transition: 'left 180ms cubic-bezier(0.16, 1, 0.3, 1), top 180ms cubic-bezier(0.16, 1, 0.3, 1)',
              }}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
            >
              <div
                className={`flex items-center justify-center rounded-full border-2 border-[#D6336C] bg-[#FDEEF3]/80 ${
                  fineTarget ? 'h-5 w-5' : 'h-8 w-8'
                }`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#DC2626]" />
              </div>
            </div>

            {lastSample && (
              <div className="pointer-events-none absolute right-2 bottom-2 rounded-md border border-[#E8E1E5] bg-white/92 px-2 py-1 font-mono text-[10px] tabular-nums text-[#374151]">
                Last: {lastSample.dist} px (Δx {lastSample.dx}, Δy {lastSample.dy})
              </div>
            )}
          </div>

          {/* Accuracy metrics bar */}
          <div className="grid grid-cols-3 gap-2 rounded-lg border border-[#EAECF0] bg-[#F8F9FB] px-3 py-2 font-mono text-[11px] tabular-nums">
            <div>
              <span className="block font-sans text-[10px] text-[#6B7280]">Clicks</span>
              <span className="font-semibold text-[#161115]">{stats.count}</span>
            </div>
            <div>
              <span className="block font-sans text-[10px] text-[#6B7280]">Hit rate</span>
              <span
                className={`font-semibold ${
                  stats.count === 0
                    ? 'text-[#161115]'
                    : stats.rate >= 75
                      ? 'text-[#027A48]'
                      : 'text-[#B54708]'
                }`}
              >
                {stats.count > 0 ? `${stats.rate}%` : '—'}
              </span>
            </div>
            <div>
              <span className="block font-sans text-[10px] text-[#6B7280]">Avg error</span>
              <span className="font-semibold text-[#161115]">
                {stats.count > 0 ? `${stats.avgErr} px` : '—'}
              </span>
            </div>
          </div>
        </div>

        {/* Right: All-12-States Interactive Sweep */}
        <div className="flex flex-col gap-2.5 md:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold text-[#161115]">
                All-12-States Live Sweep
              </h3>
              <p className="font-mono text-[10.5px] tabular-nums text-[#6B7280]">
                Verified {verifiedStates.size} / 12 states
              </p>
            </div>
            <button
              type="button"
              data-cursor-state="link"
              onClick={() => {
                onPlaySound('click');
                setVerifiedStates(new Set());
                clearMiniInk();
              }}
              className="rounded-md border border-[#E8E1E5] bg-white px-2 py-0.5 text-[10.5px] font-medium text-[#4B5563] hover:bg-[#F3F4F6]"
            >
              Reset sweep
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {CURSOR_STATES.map((st) => {
              const verified = verifiedStates.has(st.id);
              const anim = animations[st.id];
              const isAni = Boolean(anim && anim.enabled && anim.frames.length >= 2);
              const hasCustom = Boolean(customSprites[st.id]);
              const tag = isAni ? `.ani (${anim!.frames.length})` : hasCustom ? 'Custom' : 'Default';

              if (st.id === 'text') {
                return (
                  <div
                    key={st.id}
                    data-cursor-state="text"
                    onMouseEnter={() => markVerified('text')}
                    className={`rounded-lg border px-2 py-1.5 transition-colors ${
                      verified
                        ? 'border-[#A6F4C5] bg-[#ECFDF3]/60'
                        : 'border-[#E8E1E5] bg-[#FAF7F8]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-[10px]">
                      <span className="font-semibold text-[#161115]">06. Text</span>
                      <span className="font-mono text-[9.5px] text-[#6B7280]">{tag}</span>
                    </div>
                    <input
                      type="text"
                      data-cursor-state="text"
                      aria-label="Test Bench text input"
                      value={benchText}
                      onChange={(e) => setBenchText(e.target.value)}
                      className="mt-1 w-full rounded border border-[#D8CAD2] bg-white px-1.5 py-0.5 text-[10.5px] text-[#161115] focus:border-[#D6336C] focus:outline-none"
                    />
                  </div>
                );
              }

              if (st.id === 'handwrite') {
                return (
                  <div
                    key={st.id}
                    data-cursor-state="handwrite"
                    onMouseEnter={() => markVerified('handwrite')}
                    className={`rounded-lg border px-2 py-1.5 transition-colors ${
                      verified
                        ? 'border-[#A6F4C5] bg-[#ECFDF3]/60'
                        : 'border-[#E8E1E5] bg-[#FAF7F8]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-[10px]">
                      <span className="font-semibold text-[#161115]">07. Draw</span>
                      <span className="font-mono text-[9.5px] text-[#6B7280]">{tag}</span>
                    </div>
                    <canvas
                      ref={miniCanvasRef}
                      data-cursor-state="handwrite"
                      width={130}
                      height={22}
                      onPointerDown={startMiniInk}
                      onPointerMove={moveMiniInk}
                      onPointerUp={() => setMiniInkActive(false)}
                      onPointerLeave={() => setMiniInkActive(false)}
                      className="mt-1 h-[22px] w-full touch-none rounded border border-[#D8CAD2] bg-white"
                    />
                  </div>
                );
              }

              return (
                <button
                  key={st.id}
                  type="button"
                  data-cursor-state={st.id}
                  aria-disabled={st.id === 'unavailable' ? 'true' : undefined}
                  onMouseEnter={() => markVerified(st.id)}
                  onMouseMove={
                    st.id === 'precision'
                      ? (e) => {
                          const r = e.currentTarget.getBoundingClientRect();
                          setReticleCoord({
                            x: Math.round(e.clientX - r.left),
                            y: Math.round(e.clientY - r.top),
                          });
                        }
                      : undefined
                  }
                  onClick={() => {
                    markVerified(st.id);
                    onPlaySound(st.id === 'unavailable' ? 'blocked' : 'click');
                  }}
                  className={`flex flex-col justify-between rounded-lg border px-2.5 py-2 text-left transition-colors ${
                    verified
                      ? 'border-[#A6F4C5] bg-[#ECFDF3]/60'
                      : 'border-[#E8E1E5] bg-[#FAF7F8] hover:border-[#D8CAD2]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span className="truncate text-[10.5px] font-semibold text-[#161115]">
                      {String(st.order).padStart(2, '0')}. {st.shortLabel}
                    </span>
                    {verified ? (
                      <Check className="h-3 w-3 shrink-0 text-[#027A48]" />
                    ) : (
                      <Crosshair className="h-3 w-3 shrink-0 text-[#9CA3AF]" />
                    )}
                  </div>
                  <div className="mt-1 flex w-full items-center justify-between gap-1 font-mono text-[9.5px] text-[#6B7280]">
                    <span className="truncate">
                      {st.id === 'precision'
                        ? `x:${reticleCoord.x} y:${reticleCoord.y}`
                        : st.registryKey}
                    </span>
                    <span className="shrink-0">{tag}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Status Footer */}
      <div className="flex items-center justify-between border-t border-[#EAECF0] bg-[#FAF7F8] px-3 py-1.5 text-[10.5px] text-[#6B7280]">
        <span className="truncate font-mono tabular-nums">
          Active: {String(activeState.order).padStart(2, '0')} · {activeState.labelEs} · Hotspot ({activeHotspot.x}, {activeHotspot.y})
        </span>
        <span className="shrink-0 font-mono tabular-nums">
          {maximized ? 'Maximized' : `${Math.round(width)}×${Math.round(height)}`}
        </span>
      </div>
    </div>
  );
};
