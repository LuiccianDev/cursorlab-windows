import React, { useMemo, useState } from 'react';
import {
  Crosshair,
  ExternalLink,
  Info,
  MousePointer2,
  SlidersHorizontal,
} from 'lucide-react';
import {
  CURSOR_STATES,
  CursorHotspot,
  CursorStateDefinition,
  CursorStateId,
  SPRITE_SIZE,
  getCursorStateById,
} from '../data/cursorStates';
import { StateAnimationConfig } from '../utils/packStorage';
import { getEffectiveHotspot } from '../utils/preferences';
import { CursorSprite } from './CursorSprite';

type FilterCategory = 'All' | CursorStateDefinition['category'];
type PreviewBackdrop = 'grid' | 'light' | 'dark';

const SHARED_SLOT_NOTES: Partial<Record<CursorStateId, string>> = {
  normal:
    'Also fills the Alternate Select (UpArrow), Location Select (Pin), and Person Select (Person) slots in the 17-slot Windows scheme so every system pointer matches your pack.',
  'resize-h':
    'Shared slot: Windows assigns this same cursor asset to both horizontal (SizeWE) and vertical (SizeNS) edge resizing during installation.',
  'resize-diag':
    'Shared slot: Windows assigns this same cursor asset to both diagonal directions (SizeNWSE and SizeNESW) on window corners.',
};

interface StateCatalogGridProps {
  lockedStateId: CursorStateId | null;
  selectedStateId?: CursorStateId;
  onSelectState: (id: CursorStateId) => void;
  onEditState?: (id: CursorStateId) => void;
  frame: number;
  embedded?: boolean;
  customSprites?: Partial<Record<CursorStateId, string>>;
  customHotspots?: Partial<Record<CursorStateId, CursorHotspot>>;
  animations?: Partial<Record<CursorStateId, StateAnimationConfig>>;
}

const CATEGORIES: FilterCategory[] = [
  'All',
  'Interaction',
  'Windows',
  'Editing',
  'System',
];

const BACKDROP_CLASS: Record<PreviewBackdrop, string> = {
  grid: 'hotspot-grid-bg',
  light: 'preview-light-bg',
  dark: 'preview-dark-bg',
};

export const StateCatalogGrid: React.FC<StateCatalogGridProps> = ({
  lockedStateId,
  selectedStateId,
  onSelectState,
  onEditState,
  frame,
  embedded = false,
  customSprites = {},
  customHotspots = {},
  animations = {},
}) => {
  const [filter, setFilter] = useState<FilterCategory>('All');
  const [inspectedId, setInspectedId] = useState<CursorStateId>(
    selectedStateId ?? lockedStateId ?? 'normal',
  );
  const [backdrop, setBackdrop] = useState<PreviewBackdrop>('grid');
  const [showHotspotOverlay, setShowHotspotOverlay] = useState(true);
  const [hoverPos, setHoverPos] = useState<{ x: number; y: number } | null>(null);

  const visible = useMemo(
    () =>
      filter === 'All'
        ? CURSOR_STATES
        : CURSOR_STATES.filter((st) => st.category === filter),
    [filter],
  );

  const inspected = getCursorStateById(inspectedId);
  const inspectedHotspot = getEffectiveHotspot(inspectedId, customHotspots);
  const inspectedAnim = animations[inspectedId];
  const isInspectedAni = Boolean(
    inspectedAnim && inspectedAnim.enabled && inspectedAnim.frames.length >= 2,
  );
  const inspectedCustomSrc = isInspectedAni
    ? inspectedAnim!.frames[frame % inspectedAnim!.frames.length]
    : customSprites[inspectedId];
  const hasCustomHotspot = Boolean(customHotspots[inspectedId]);
  const sharedNote = SHARED_SLOT_NOTES[inspectedId];

  const effectiveFormatLabel = isInspectedAni
    ? `.ANI (${inspectedAnim!.frames.length} frames, ${inspectedAnim!.fps} FPS)`
    : '.CUR (static)';

  return (
    <section
      id="estados"
      className={embedded ? 'studio-panel-enter py-1' : 'scroll-mt-20 border-t border-[#E8E1E5] py-16'}
    >
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-[#D6336C]">
            Complete pack map
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-balance text-[#161115] sm:text-3xl">
            All 12 Windows cursor states
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">
            Select any state below to inspect how Windows detects it, review its Win32
            registry mapping, and preview the pointer live before editing or testing on
            the desktop.
          </p>
        </div>

        <div
          role="group"
          aria-label="Filter cursor states by category"
          className="inline-flex flex-wrap items-center gap-1 self-start rounded-lg bg-[#EBEEF3] p-1 md:self-auto"
        >
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D6336C] ${
                filter === cat
                  ? 'bg-white text-[#161115] shadow-xs'
                  : 'text-[#4B5563] hover:text-[#161115]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Main split: 12-state selector grid + sticky Detail Inspector */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left: State cards grid */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:col-span-7">
          {visible.map((st) => {
            const isSelected = inspectedId === st.id;
            const isLocked = lockedStateId === st.id;
            const hs = getEffectiveHotspot(st.id, customHotspots);
            const stAnim = animations[st.id];
            const isAni = Boolean(stAnim && stAnim.enabled && stAnim.frames.length >= 2);
            const customSrc = isAni ? stAnim!.frames[0] : customSprites[st.id];
            const assetTag = isAni
              ? '.ANI'
              : customSprites[st.id]
                ? 'Custom'
                : 'Default';

            return (
              <button
                key={st.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  setInspectedId(st.id);
                  setHoverPos(null);
                }}
                className={`group flex flex-col items-start rounded-2xl border p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D6336C] ${
                  isSelected
                    ? 'border-[#D6336C] bg-[#FDEEF3]/70'
                    : 'border-[#E8E1E5] bg-white hover:border-[#D8CAD2]'
                }`}
              >
                <div className="hotspot-grid-bg flex h-24 w-full items-center justify-center rounded-xl">
                  <CursorSprite
                    state={st.id}
                    mode="mascot"
                    size={68}
                    frame={frame}
                    customSrc={customSrc}
                  />
                </div>

                <p className="mt-3 font-mono text-[11px] tabular-nums text-[#6B7280]">
                  {String(st.order).padStart(2, '0')} · {assetTag} · ({hs.x},{hs.y})
                  {isLocked ? ' · Locked' : ''}
                </p>
                <h2 className="mt-0.5 text-xs font-semibold text-[#161115]">
                  {st.labelEs}
                </h2>
                <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[#4B5563]">
                  {st.triggerZone}
                </p>
              </button>
            );
          })}
        </div>

        {/* Right: Detail Inspector Panel */}
        <aside
          aria-label={`Details for ${inspected.labelEs}`}
          className="flex flex-col gap-5 rounded-2xl border border-[#E8E1E5] bg-white p-5 lg:sticky lg:top-24 lg:col-span-5"
        >
          {/* Header + Actions */}
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-[11px] tabular-nums text-[#6B7280]">
                State {String(inspected.order).padStart(2, '0')} of 12 · {inspected.category}
              </p>
              <h2 className="mt-0.5 text-lg font-semibold tracking-tight text-[#161115]">
                {inspected.labelEs}
              </h2>
            </div>

            <div className="flex shrink-0 items-center gap-1 rounded-lg bg-[#F2F4F7] p-0.5">
              {(['grid', 'light', 'dark'] as const).map((bg) => (
                <button
                  key={bg}
                  type="button"
                  onClick={() => setBackdrop(bg)}
                  aria-label={`${bg} preview background`}
                  className={`rounded-md px-2 py-1 text-[10.5px] font-medium capitalize transition-colors ${
                    backdrop === bg
                      ? 'bg-white text-[#161115] shadow-xs'
                      : 'text-[#6B7280] hover:text-[#161115]'
                  }`}
                >
                  {bg}
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Live Hover Pad */}
          <div>
            <div
              onPointerEnter={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                setHoverPos({ x: e.clientX - r.left, y: e.clientY - r.top });
              }}
              onPointerMove={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                setHoverPos({ x: e.clientX - r.left, y: e.clientY - r.top });
              }}
              onPointerLeave={() => setHoverPos(null)}
              className={`${BACKDROP_CLASS[backdrop]} custom-cursor-stage relative flex h-44 w-full items-center justify-center overflow-hidden rounded-xl border border-[#E8E1E5]`}
            >
              {!hoverPos && (
                <div className="pointer-events-none flex flex-col items-center gap-2">
                  <CursorSprite
                    state={inspected.id}
                    mode="mascot"
                    size={96}
                    frame={frame}
                    customSrc={inspectedCustomSrc}
                    showHotspot={showHotspotOverlay}
                    hotspot={inspectedHotspot}
                  />
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                      backdrop === 'dark' ? 'text-white/75' : 'text-[#6B7280]'
                    }`}
                  >
                    <MousePointer2 className="h-3 w-3" />
                    Move cursor here to preview hotspot alignment
                  </span>
                </div>
              )}

              {hoverPos && (
                <>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-0 left-0 will-change-transform"
                    style={{
                      transform: `translate3d(${hoverPos.x - inspectedHotspot.x}px, ${
                        hoverPos.y - inspectedHotspot.y
                      }px, 0)`,
                    }}
                  >
                    <CursorSprite
                      state={inspected.id}
                      mode="mascot"
                      size={SPRITE_SIZE}
                      frame={frame}
                      customSrc={inspectedCustomSrc}
                      showHotspot={showHotspotOverlay}
                      hotspot={inspectedHotspot}
                    />
                  </div>
                  <span
                    className={`pointer-events-none absolute bottom-2 right-2.5 font-mono text-[10.5px] tabular-nums ${
                      backdrop === 'dark' ? 'text-white/70' : 'text-[#6B7280]'
                    }`}
                  >
                    ({Math.round(hoverPos.x)}, {Math.round(hoverPos.y)})
                  </span>
                </>
              )}
            </div>

            <div className="mt-2 flex items-center justify-between text-[11px] text-[#6B7280]">
              <span className="font-mono tabular-nums">
                Hotspot ({inspectedHotspot.x}, {inspectedHotspot.y}) px ·{' '}
                {hasCustomHotspot ? 'Calibrated' : 'Default'}
              </span>
              <button
                type="button"
                onClick={() => setShowHotspotOverlay((v) => !v)}
                className="font-medium text-[#D6336C] hover:underline"
              >
                {showHotspotOverlay ? 'Hide crosshair' : 'Show crosshair'}
              </button>
            </div>
          </div>

          {/* Explanation: usage + Windows detection */}
          <div className="space-y-3 border-t border-[#F1ECEF] pt-4 text-xs leading-relaxed">
            <div>
              <h3 className="font-semibold text-[#161115]">What this state is for</h3>
              <p className="mt-1 text-[#4B5563]">{inspected.descriptionEs}</p>
            </div>
            <div>
              <h3 className="font-semibold text-[#161115]">How Windows detects it</h3>
              <p className="mt-1 text-[#4B5563]">{inspected.howWindowsDetects}</p>
            </div>
            {sharedNote && (
              <div className="flex items-start gap-2 rounded-lg bg-[#FAF7F8] px-3 py-2.5 text-[11.5px] text-[#4B5563]">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D6336C]" />
                <p>{sharedNote}</p>
              </div>
            )}
          </div>

          {/* Technical Win32 & Registry Table */}
          <div className="border-t border-[#F1ECEF] pt-4">
            <h3 className="text-xs font-semibold text-[#161115]">
              Win32 & registry mapping
            </h3>
            <dl className="mt-2 divide-y divide-[#F1ECEF] text-[11.5px]">
              <div className="flex items-center justify-between gap-3 py-2">
                <dt className="text-[#6B7280]">Registry key</dt>
                <dd className="text-right font-mono font-medium text-[#161115]">
                  {inspected.registryKey}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2">
                <dt className="text-[#6B7280]">Win32 constant</dt>
                <dd className="text-right font-mono font-medium tabular-nums text-[#161115]">
                  {inspected.win32Constant}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2">
                <dt className="text-[#6B7280]">INF string key</dt>
                <dd className="text-right font-mono text-[#161115]">{inspected.infKey}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2">
                <dt className="text-[#6B7280]">CSS equivalent</dt>
                <dd className="text-right font-mono text-[#161115]">
                  cursor: {inspected.cssCursor}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2">
                <dt className="text-[#6B7280]">Export format</dt>
                <dd className="text-right font-mono tabular-nums text-[#161115]">
                  {effectiveFormatLabel}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2">
                <dt className="text-[#6B7280]">Output filename</dt>
                <dd className="truncate text-right font-mono text-[#161115]">
                  {inspected.fileBase}.{isInspectedAni ? 'ani' : 'cur'}
                </dd>
              </div>
            </dl>
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-2 border-t border-[#F1ECEF] pt-4">
            <button
              type="button"
              onClick={() => onSelectState(inspected.id)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#D6336C] px-4 py-2 text-xs font-medium whitespace-nowrap text-white transition-colors hover:bg-[#BE185D]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Test on desktop
            </button>
            {onEditState && (
              <button
                type="button"
                onClick={() => onEditState(inspected.id)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-4 py-2 text-xs font-medium whitespace-nowrap text-[#161115] transition-colors hover:bg-[#F9FAFB]"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Edit sprite & hotspot
              </button>
            )}
          </div>
          <p className="text-[11px] text-[#6B7280]">
            <Crosshair className="mr-1 inline h-3 w-3 align-[-2px]" />
            Tip: “Test on desktop” locks this pointer state so you can check it across
            File Explorer, Discord, and Notepad.
          </p>
        </aside>
      </div>
    </section>
  );
};
