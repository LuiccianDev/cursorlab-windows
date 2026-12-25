import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Film,
  LocateFixed,
  Plus,
  RotateCcw,
  Scan,
  Scissors,
  Sparkles,
  Target,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  CURSOR_STATES,
  CursorHotspot,
  CursorStateId,
  SPRITE_SIZE,
  getCursorSpriteUrl,
  getCursorStateById,
} from '../data/cursorStates';
import { fpsToJiffies } from '../utils/aniEncoder';
import { detectHotspotFromUrl } from '../utils/hotspotDetector';
import { StateAnimationConfig } from '../utils/packStorage';
import { getEffectiveHotspot } from '../utils/preferences';
import { CursorSprite } from './CursorSprite';
import { BulkAndSheetTools, ImportToolTab } from './BulkAndSheetTools';
import { SpriteStylingWorkshop } from './SpriteStylingWorkshop';

interface HotspotEditorPanelProps {
  customSprites: Partial<Record<CursorStateId, string>>;
  customHotspots: Partial<Record<CursorStateId, CursorHotspot>>;
  animations: Partial<Record<CursorStateId, StateAnimationConfig>>;
  onUploadSprite: (stateId: CursorStateId, dataUrl: string) => void;
  onBatchUploadSprites: (
    sprites: Partial<Record<CursorStateId, string>>,
    hotspots?: Partial<Record<CursorStateId, CursorHotspot>>,
  ) => void;
  onClearSprite: (stateId: CursorStateId) => void;
  onClearAllSprites: () => void;
  onHotspotChange: (stateId: CursorStateId, hotspot: CursorHotspot) => void;
  onHotspotBatchChange: (hotspots: Partial<Record<CursorStateId, CursorHotspot>>) => void;
  onResetHotspot: (stateId: CursorStateId) => void;
  onAnimationChange: (stateId: CursorStateId, config: StateAnimationConfig | null) => void;
  onTestOnDesktop: (stateId: CursorStateId) => void;
  onOpenDesktopBench: (focusStateId?: CursorStateId) => void;
  frame: number;
  initialStateId?: CursorStateId;
  initialImportTool?: ImportToolTab | null;
}

type GridBackdrop = 'grid' | 'light' | 'dark';

const GRID_BACKDROP_CLASS: Record<GridBackdrop, string> = {
  grid: 'hotspot-grid-bg',
  light: 'preview-light-bg',
  dark: 'preview-dark-bg',
};

const BULLSEYE_SIZE = 220;
const ALLOWED_MIME = ['image/png', 'image/svg+xml', 'image/webp', 'image/gif', 'image/jpeg'];

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === 'string'
        ? resolve(reader.result)
        : reject(new Error('Invalid file read'));
    reader.onerror = () => reject(reader.error ?? new Error('Read error'));
    reader.readAsDataURL(file);
  });
}

export const HotspotEditorPanel: React.FC<HotspotEditorPanelProps> = ({
  customSprites,
  customHotspots,
  animations,
  onUploadSprite,
  onBatchUploadSprites,
  onClearSprite,
  onClearAllSprites,
  onHotspotChange,
  onHotspotBatchChange,
  onResetHotspot,
  onAnimationChange,
  onTestOnDesktop,
  onOpenDesktopBench,
  frame,
  initialStateId,
  initialImportTool = null,
}) => {
  const [selectedId, setSelectedId] = useState<CursorStateId>(initialStateId ?? 'normal');
  const [importToolTab, setImportToolTab] = useState<ImportToolTab | null>(initialImportTool);
  const [workshopOpen, setWorkshopOpen] = useState(false);
  const [gridBackdrop, setGridBackdrop] = useState<GridBackdrop>('grid');
  const [isDragOver, setIsDragOver] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [autoStatus, setAutoStatus] = useState<string | null>(null);
  const [autoBusy, setAutoBusy] = useState(false);
  const [draggingGrid, setDraggingGrid] = useState(false);
  const [bullseyePos, setBullseyePos] = useState<{ x: number; y: number } | null>(null);
  const [animPreviewIdx, setAnimPreviewIdx] = useState(0);
  const [lastClickResult, setLastClickResult] = useState<{
    dx: number;
    dy: number;
    dist: number;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const animInputRef = useRef<HTMLInputElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const importToolsRef = useRef<HTMLDivElement>(null);
  const workshopRef = useRef<HTMLDivElement>(null);

  const stateDef = getCursorStateById(selectedId);
  const effectiveHotspot = getEffectiveHotspot(selectedId, customHotspots);
  const customSrc = customSprites[selectedId];
  const animConfig = animations[selectedId];
  const hasAnimFrames = Boolean(animConfig && animConfig.frames.length > 0);
  const isAnimActive = Boolean(animConfig && animConfig.enabled && animConfig.frames.length >= 2);
  const hasCustomHotspot = Boolean(customHotspots[selectedId]);
  const totalCustomCount = Object.keys(customSprites).length;

  useEffect(() => {
    if (initialStateId) {
      setSelectedId(initialStateId);
      setLastClickResult(null);
      setUploadError('');
      setAutoStatus(null);
    }
  }, [initialStateId]);

  useEffect(() => {
    if (initialImportTool) {
      setImportToolTab(initialImportTool);
    }
  }, [initialImportTool]);

  useEffect(() => {
    setAnimPreviewIdx(0);
  }, [selectedId, animConfig?.frames.length]);

  useEffect(() => {
    if (!isAnimActive || !animConfig) return;
    const ms = Math.max(40, Math.round(1000 / Math.max(1, animConfig.fps)));
    const id = window.setInterval(() => {
      setAnimPreviewIdx((prev) => (prev + 1) % animConfig.frames.length);
    }, ms);
    return () => window.clearInterval(id);
  }, [isAnimActive, animConfig]);

  const previewCustomSrc = isAnimActive
    ? animConfig!.frames[animPreviewIdx % animConfig!.frames.length]
    : customSrc;

  const updateHotspotFromPointer = (clientX: number, clientY: number) => {
    const grid = gridRef.current;
    if (!grid) return;
    const rect = grid.getBoundingClientRect();
    const normX = (clientX - rect.left) / rect.width;
    const normY = (clientY - rect.top) / rect.height;
    const x = Math.max(0, Math.min(SPRITE_SIZE - 1, Math.round(normX * SPRITE_SIZE)));
    const y = Math.max(0, Math.min(SPRITE_SIZE - 1, Math.round(normY * SPRITE_SIZE)));
    onHotspotChange(selectedId, { x, y });
  };

  const resolveSpriteSrc = (id: CursorStateId): string => {
    const stAnim = animations[id];
    if (stAnim && stAnim.enabled && stAnim.frames.length >= 2) {
      return stAnim.frames[0];
    }
    return customSprites[id] || getCursorSpriteUrl(id);
  };

  const handleAutoAdjustCurrent = async () => {
    setAutoBusy(true);
    setAutoStatus(null);
    try {
      const detected = await detectHotspotFromUrl(selectedId, resolveSpriteSrc(selectedId));
      onHotspotChange(selectedId, detected);
      setAutoStatus(`Hotspot adjusted: (${detected.x}, ${detected.y}) px`);
    } catch {
      setAutoStatus('Could not analyze the current image.');
    } finally {
      setAutoBusy(false);
    }
  };

  const handleAutoAdjustAll = async () => {
    setAutoBusy(true);
    setAutoStatus(null);
    try {
      const entries = await Promise.all(
        CURSOR_STATES.map(async (st) => {
          const detected = await detectHotspotFromUrl(st.id, resolveSpriteSrc(st.id));
          return [st.id, detected] as const;
        }),
      );
      const batch: Partial<Record<CursorStateId, CursorHotspot>> = {};
      for (const [id, hs] of entries) {
        batch[id] = hs;
      }
      onHotspotBatchChange(batch);
      setAutoStatus('All 12 hotspots adjusted automatically.');
    } catch {
      setAutoStatus('Could not analyze all sprites.');
    } finally {
      setAutoBusy(false);
    }
  };

  const processSpriteFile = async (file: File) => {
    setUploadError('');
    if (!ALLOWED_MIME.includes(file.type)) {
      setUploadError('Unsupported format. Please use PNG, SVG, WebP, or GIF.');
      return;
    }
    if (file.size > 1_500_000) {
      setUploadError('Image exceeds 1.5 MB. Please reduce its file size before uploading.');
      return;
    }

    try {
      const url = await readFileAsDataUrl(file);
      onUploadSprite(selectedId, url);
    } catch {
      setUploadError('Could not read the selected file.');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await processSpriteFile(file);
  };

  const handleSpriteDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await processSpriteFile(file);
  };

  const handleGridKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 4 : 1;
    let dx = 0;
    let dy = 0;
    if (e.key === 'ArrowLeft') dx = -step;
    else if (e.key === 'ArrowRight') dx = step;
    else if (e.key === 'ArrowUp') dy = -step;
    else if (e.key === 'ArrowDown') dy = step;
    else return;
    e.preventDefault();
    onHotspotChange(selectedId, {
      x: Math.max(0, Math.min(SPRITE_SIZE - 1, effectiveHotspot.x + dx)),
      y: Math.max(0, Math.min(SPRITE_SIZE - 1, effectiveHotspot.y + dy)),
    });
  };

  const handleAnimFramesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError('');
    const fileList = e.target.files;
    e.target.value = '';
    if (!fileList || fileList.length === 0) return;

    const existing = animConfig?.frames ?? [];
    const remainingSlots = Math.max(0, 16 - existing.length);
    if (remainingSlots === 0) {
      setUploadError('Maximum of 16 frames per animated state.');
      return;
    }

    const files = Array.from(fileList).slice(0, remainingSlots);
    const nextUrls: string[] = [];

    for (const file of files) {
      if (!ALLOWED_MIME.includes(file.type)) {
        setUploadError('Some files are not valid PNG/SVG/WebP/GIF images.');
        continue;
      }
      if (file.size > 1_500_000) {
        setUploadError('Each frame must be smaller than 1.5 MB.');
        continue;
      }
      try {
        nextUrls.push(await readFileAsDataUrl(file));
      } catch {
        setUploadError('Could not read one of the frames.');
      }
    }

    if (nextUrls.length > 0) {
      const combined = [...existing, ...nextUrls];
      onAnimationChange(selectedId, {
        enabled: combined.length >= 2,
        fps: animConfig?.fps ?? 8,
        frames: combined,
      });
    }
  };

  const moveFrame = (index: number, delta: -1 | 1) => {
    if (!animConfig) return;
    const target = index + delta;
    if (target < 0 || target >= animConfig.frames.length) return;
    const next = [...animConfig.frames];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onAnimationChange(selectedId, { ...animConfig, frames: next });
  };

  const removeFrame = (index: number) => {
    if (!animConfig) return;
    const next = animConfig.frames.filter((_, i) => i !== index);
    if (next.length === 0) {
      onAnimationChange(selectedId, null);
    } else {
      onAnimationChange(selectedId, {
        ...animConfig,
        enabled: next.length >= 2 ? animConfig.enabled : false,
        frames: next,
      });
    }
  };

  const handleBullseyeClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const cx = r.width / 2;
    const cy = r.height / 2;
    const dx = Math.round(e.clientX - r.left - cx);
    const dy = Math.round(e.clientY - r.top - cy);
    const dist = Math.round(Math.hypot(dx, dy));
    setLastClickResult({ dx, dy, dist });
  };

  return (
    <div className="studio-panel-enter space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-[#D6336C]">
            Customize your pack
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#161115] sm:text-3xl">
            Sprites, animation (.ANI) & Hotspot
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#4B5563]">
            Upload a static PNG or SVG image, add multiple frames to export a real
            animated <strong>.ani</strong> cursor, and fine-tune the exact click point
            on the grid.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => onOpenDesktopBench()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#E8E1E5] bg-white px-3 py-2 text-xs font-medium text-[#161115] hover:bg-[#FAF7F8]"
          >
            <Target className="h-3.5 w-3.5 text-[#D6336C]" />
            Desktop Test Bench
          </button>

          {totalCustomCount > 0 && (
            <button
              type="button"
              onClick={onClearAllSprites}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#E8E1E5] bg-white px-3 py-2 text-xs font-medium text-[#B42318] hover:bg-[#FEF3F2]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove {totalCustomCount} image{totalCustomCount > 1 ? 's' : ''}
            </button>
          )}
        </div>
      </div>

      {/* Fast Pack Importers: Bulk Auto-Map & Sprite-Sheet Slicer */}
      <div ref={importToolsRef}>
        <BulkAndSheetTools
          activeTab={importToolTab}
          onTabChange={setImportToolTab}
          selectedStateId={selectedId}
          onBatchUploadSprites={onBatchUploadSprites}
          onApplySlicedAnimation={(stateId, config, hotspot) => {
            onAnimationChange(stateId, config);
            if (hotspot) onHotspotChange(stateId, hotspot);
            setSelectedId(stateId);
          }}
          onOpenDesktopBench={onOpenDesktopBench}
        />
      </div>

      {/* State selector strip */}
      <div
        role="group"
        aria-label="Select cursor state to edit sprite and hotspot"
        className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6"
      >
        {CURSOR_STATES.map((st) => {
          const isActive = st.id === selectedId;
          const stAnim = animations[st.id];
          const isStAni = Boolean(stAnim && stAnim.enabled && stAnim.frames.length >= 2);
          const hasImg = Boolean(customSprites[st.id]);
          const thumbSrc = isStAni ? stAnim!.frames[0] : customSprites[st.id];
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => {
                setSelectedId(st.id);
                setLastClickResult(null);
                setUploadError('');
                setAutoStatus(null);
              }}
              className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-colors ${
                isActive
                  ? 'border-[#D6336C] bg-[#FDEEF3] text-[#9D174D]'
                  : 'border-[#E8E1E5] bg-white text-[#374151] hover:border-[#D8CAD2]'
              }`}
            >
              <CursorSprite
                state={st.id}
                mode="mascot"
                size={26}
                frame={frame}
                customSrc={thumbSrc}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11px] font-semibold">
                  {st.order}. {st.shortLabel}
                </p>
                <p className="truncate font-mono text-[10px] opacity-70">
                  {isStAni ? `.ani (${stAnim!.frames.length})` : hasImg ? 'Custom' : 'Default'}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Sprite Cleanup & Styling Workshop */}
      <div ref={workshopRef}>
        <SpriteStylingWorkshop
          expanded={workshopOpen}
          onToggleExpanded={() => setWorkshopOpen((prev) => !prev)}
          selectedStateId={selectedId}
          customSprites={customSprites}
          animations={animations}
          onApplySingleSprite={(stateId, dataUrl, hotspot, updatedAnim) => {
            onUploadSprite(stateId, dataUrl);
            if (hotspot) onHotspotChange(stateId, hotspot);
            if (updatedAnim) onAnimationChange(stateId, updatedAnim);
          }}
          onApplyAllSprites={(sprites, hotspots, updatedAnims) => {
            onBatchUploadSprites(sprites, hotspots);
            if (updatedAnims) {
              for (const [id, anim] of Object.entries(updatedAnims) as [
                CursorStateId,
                StateAnimationConfig,
              ][]) {
                onAnimationChange(id, anim);
              }
            }
          }}
          onOpenDesktopBench={onOpenDesktopBench}
        />
      </div>

      {/* Main editor workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Magnified clickable 64x64 Hotspot Grid */}
        <div className="flex flex-col gap-4 rounded-2xl border border-[#E8E1E5] bg-white p-5 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#161115]">
                Hotspot Grid · {stateDef.labelEs}
              </h2>
              <p className="mt-0.5 text-xs text-[#6B7280]">
                Click, drag, or use arrow keys (Shift for 4px) to move the click point.
              </p>
            </div>
            {hasCustomHotspot && (
              <button
                type="button"
                onClick={() => onResetHotspot(selectedId)}
                className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#E8E1E5] px-2 py-1 text-[11px] font-medium text-[#4B5563] hover:bg-[#F9FAFB]"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] tabular-nums text-[#6B7280]">
              {hasCustomHotspot ? 'Calibrated' : 'Default'} ({effectiveHotspot.x},{' '}
              {effectiveHotspot.y}) · {SPRITE_SIZE}×{SPRITE_SIZE}
            </span>
            <div className="flex items-center gap-0.5 rounded-lg bg-[#F2F4F7] p-0.5">
              {(['grid', 'light', 'dark'] as const).map((bg) => (
                <button
                  key={bg}
                  type="button"
                  onClick={() => setGridBackdrop(bg)}
                  aria-label={`Use ${bg} canvas background`}
                  className={`rounded-md px-2 py-0.5 text-[10.5px] font-medium capitalize transition-colors ${
                    gridBackdrop === bg
                      ? 'bg-white text-[#161115] shadow-xs'
                      : 'text-[#6B7280] hover:text-[#161115]'
                  }`}
                >
                  {bg}
                </button>
              ))}
            </div>
          </div>

          <div
            ref={gridRef}
            tabIndex={0}
            role="application"
            aria-label={`Visual hotspot editor for ${stateDef.labelEs}. Use arrow keys to nudge the hotspot.`}
            onKeyDown={handleGridKeyDown}
            onPointerDown={(e) => {
              e.currentTarget.focus();
              setDraggingGrid(true);
              e.currentTarget.setPointerCapture(e.pointerId);
              updateHotspotFromPointer(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (!draggingGrid) return;
              updateHotspotFromPointer(e.clientX, e.clientY);
            }}
            onPointerUp={() => setDraggingGrid(false)}
            onPointerCancel={() => setDraggingGrid(false)}
            className={`${GRID_BACKDROP_CLASS[gridBackdrop]} relative mx-auto aspect-square w-full max-w-[264px] cursor-crosshair overflow-hidden rounded-xl border border-[#D8CAD2] touch-none select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D6336C]`}
          >
            <div className="pointer-events-none flex h-full w-full items-center justify-center">
              <CursorSprite
                state={selectedId}
                mode="mascot"
                size={264}
                frame={frame}
                customSrc={previewCustomSrc}
                showHotspot
                hotspot={effectiveHotspot}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="hotspot-x-input"
                className="flex items-center justify-between text-xs font-medium text-[#374151]"
              >
                <span>X Axis</span>
                <span className="font-mono tabular-nums text-[#D6336C]">
                  {effectiveHotspot.x} px
                </span>
              </label>
              <input
                id="hotspot-x-input"
                type="range"
                min={0}
                max={SPRITE_SIZE - 1}
                value={effectiveHotspot.x}
                onChange={(e) =>
                  onHotspotChange(selectedId, {
                    ...effectiveHotspot,
                    x: Number(e.target.value),
                  })
                }
                className="mt-1.5 h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-[#E8E1E5] accent-[#D6336C]"
              />
            </div>
            <div>
              <label
                htmlFor="hotspot-y-input"
                className="flex items-center justify-between text-xs font-medium text-[#374151]"
              >
                <span>Y Axis</span>
                <span className="font-mono tabular-nums text-[#D6336C]">
                  {effectiveHotspot.y} px
                </span>
              </label>
              <input
                id="hotspot-y-input"
                type="range"
                min={0}
                max={SPRITE_SIZE - 1}
                value={effectiveHotspot.y}
                onChange={(e) =>
                  onHotspotChange(selectedId, {
                    ...effectiveHotspot,
                    y: Number(e.target.value),
                  })
                }
                className="mt-1.5 h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-[#E8E1E5] accent-[#D6336C]"
              />
            </div>
          </div>

          <div className="flex flex-col gap-2 border-t border-[#F0E9ED] pt-3">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={autoBusy}
                onClick={handleAutoAdjustCurrent}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#D6336C] px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-[#BE185D] disabled:opacity-60"
              >
                <LocateFixed className="h-3.5 w-3.5 shrink-0" />
                Auto-adjust
              </button>
              <button
                type="button"
                disabled={autoBusy}
                onClick={handleAutoAdjustAll}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#F4C6D7] bg-[#FDEEF3] px-3 py-2 text-xs font-medium text-[#9D174D] transition-colors hover:bg-[#F9DCE6] disabled:opacity-60"
              >
                <Scan className="h-3.5 w-3.5 shrink-0" />
                Adjust all 12
              </button>
            </div>
            {autoStatus && (
              <p
                role="status"
                aria-live="polite"
                className="text-center font-mono text-[11px] font-medium text-[#9D174D]"
              >
                {autoStatus}
              </p>
            )}
          </div>
        </div>

        {/* Right: Static uploader + Multi-frame .ANI editor + Bullseye */}
        <div className="flex flex-col gap-5 lg:col-span-7">
          {/* Static Upload card */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={handleSpriteDrop}
            className={`rounded-2xl border p-5 transition-colors ${
              isDragOver
                ? 'border-dashed border-[#D6336C] bg-[#FDEEF3]/60'
                : 'border-[#E8E1E5] bg-white'
            }`}
          >
            <h2 className="text-sm font-semibold text-[#161115]">
              Custom image for “{stateDef.labelEs}”
            </h2>
            <p className="mt-1 text-xs text-[#6B7280]">
              Drag and drop a transparent PNG, SVG, WebP, or GIF here (max 1.5 MB), or
              choose a file. Saved locally in your browser and bundled when exporting.
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/svg+xml,image/webp,image/gif,image/jpeg"
              onChange={handleFileChange}
              className="sr-only"
              aria-label={`Upload custom image for ${stateDef.labelEs}`}
            />

            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#D6336C] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#BE185D]"
              >
                <Upload className="h-3.5 w-3.5" />
                {customSrc ? 'Replace image' : 'Upload PNG / SVG'}
              </button>

              {customSrc && (
                <button
                  type="button"
                  onClick={() => onClearSprite(selectedId)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E8E1E5] bg-white px-3.5 py-2 text-xs font-medium text-[#374151] hover:bg-[#F9FAFB]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Use default sprite
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setWorkshopOpen(true);
                  workshopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#F4C6D7] bg-[#FDEEF3] px-3.5 py-2 text-xs font-medium text-[#9D174D] hover:bg-[#F9DCE6]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Clean & style sprite
              </button>

              <button
                type="button"
                onClick={() => onTestOnDesktop(selectedId)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E8E1E5] bg-white px-3.5 py-2 text-xs font-medium text-[#161115] hover:bg-[#F9FAFB]"
              >
                <Crosshair className="h-3.5 w-3.5" />
                Test on desktop
              </button>
            </div>

            {uploadError && (
              <p className="mt-2 text-xs font-medium text-[#DC2626]">{uploadError}</p>
            )}
          </div>

          {/* Multi-frame .ANI Animation Editor */}
          <div className="rounded-2xl border border-[#E8E1E5] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Film className="h-4 w-4 text-[#D6336C]" />
                <h2 className="text-sm font-semibold text-[#161115]">
                  Frame-by-frame animation (.ANI)
                </h2>
              </div>

              {hasAnimFrames && animConfig!.frames.length >= 2 && (
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#374151]">
                  <input
                    type="checkbox"
                    checked={animConfig!.enabled}
                    onChange={(e) =>
                      onAnimationChange(selectedId, {
                        ...animConfig!,
                        enabled: e.target.checked,
                      })
                    }
                    className="h-3.5 w-3.5 rounded accent-[#D6336C]"
                  />
                  Export as .ani
                </label>
              )}
            </div>

            <p className="mt-1 text-xs text-[#6B7280]">
              Upload 2 or more PNG/SVG images in sequence to build a real{' '}
              <span className="font-mono">.ani</span> cursor compatible with Windows 10 and 11.
            </p>

            <input
              ref={animInputRef}
              type="file"
              multiple
              accept="image/png,image/svg+xml,image/webp,image/gif,image/jpeg"
              onChange={handleAnimFramesUpload}
              className="sr-only"
              aria-label={`Add animation frames for ${stateDef.labelEs}`}
            />

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => animInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#F4C6D7] bg-[#FDEEF3] px-3 py-1.5 text-xs font-medium text-[#9D174D] hover:bg-[#F9DCE6]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add frames
              </button>

              <button
                type="button"
                onClick={() => {
                  setImportToolTab('slicer');
                  importToolsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E8E1E5] bg-white px-3 py-1.5 text-xs font-medium text-[#161115] hover:bg-[#FAF7F8]"
              >
                <Scissors className="h-3.5 w-3.5 text-[#D6336C]" />
                Slice sprite sheet
              </button>

              {hasAnimFrames && (
                <button
                  type="button"
                  onClick={() => onAnimationChange(selectedId, null)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E8E1E5] px-2.5 py-1.5 text-xs font-medium text-[#B42318] hover:bg-[#FEF3F2]"
                >
                  <Trash2 className="h-3 w-3" />
                  Clear sequence
                </button>
              )}
            </div>

            {hasAnimFrames && animConfig && (
              <div className="mt-4 space-y-3">
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {animConfig.frames.map((src, idx) => (
                    <div
                      key={`${selectedId}-frame-${idx}`}
                      className={`group relative flex shrink-0 flex-col items-center rounded-xl border p-1.5 ${
                        isAnimActive && animPreviewIdx % animConfig.frames.length === idx
                          ? 'border-[#D6336C] bg-[#FDEEF3]'
                          : 'border-[#E8E1E5] bg-[#FAF7F8]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => removeFrame(idx)}
                        aria-label={`Remove frame ${idx + 1}`}
                        className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#161115] text-white opacity-85 hover:bg-[#DC2626]"
                      >
                        <X className="h-2.5 w-2.5" />
                      </button>
                      <img
                        src={src}
                        alt={`Frame ${idx + 1}`}
                        className="h-10 w-10 object-contain"
                      />
                      <div className="mt-1 flex items-center gap-0.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveFrame(idx, -1)}
                          aria-label="Move frame left"
                          className="rounded p-0.5 text-[#4B5563] hover:bg-[#E8E1E5] disabled:opacity-30"
                        >
                          <ChevronLeft className="h-3 w-3" />
                        </button>
                        <span className="font-mono text-[10px] tabular-nums text-[#6B7280]">
                          {idx + 1}
                        </span>
                        <button
                          type="button"
                          disabled={idx === animConfig.frames.length - 1}
                          onClick={() => moveFrame(idx, 1)}
                          aria-label="Move frame right"
                          className="rounded p-0.5 text-[#4B5563] hover:bg-[#E8E1E5] disabled:opacity-30"
                        >
                          <ChevronRight className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div>
                  <label
                    htmlFor="ani-fps-slider"
                    className="flex items-center justify-between text-xs font-medium text-[#374151]"
                  >
                    <span>Playback speed</span>
                    <span className="font-mono tabular-nums text-[#D6336C]">
                      {animConfig.fps} FPS · {fpsToJiffies(animConfig.fps)} jiffies
                    </span>
                  </label>
                  <input
                    id="ani-fps-slider"
                    type="range"
                    min={2}
                    max={24}
                    step={1}
                    value={animConfig.fps}
                    onChange={(e) =>
                      onAnimationChange(selectedId, {
                        ...animConfig,
                        fps: Number(e.target.value),
                      })
                    }
                    className="mt-1.5 h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-[#E8E1E5] accent-[#D6336C]"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Interactive Bullseye Accuracy Target */}
          <div className="flex flex-col gap-4 rounded-2xl border border-[#E8E1E5] bg-white p-5 sm:flex-row sm:items-center">
            <div
              onPointerEnter={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                setBullseyePos({ x: e.clientX - r.left, y: e.clientY - r.top });
              }}
              onPointerMove={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                setBullseyePos({ x: e.clientX - r.left, y: e.clientY - r.top });
              }}
              onPointerLeave={() => setBullseyePos(null)}
              onClick={handleBullseyeClick}
              style={{ width: BULLSEYE_SIZE, height: BULLSEYE_SIZE }}
              className="custom-cursor-stage relative mx-auto shrink-0 overflow-hidden rounded-xl border border-[#D8CAD2] bg-[#F8F9FB] sm:mx-0"
              data-testid="hotspot-bullseye"
            >
              <svg
                width={BULLSEYE_SIZE}
                height={BULLSEYE_SIZE}
                viewBox={`0 0 ${BULLSEYE_SIZE} ${BULLSEYE_SIZE}`}
                className="pointer-events-none"
                aria-hidden="true"
              >
                <line x1={BULLSEYE_SIZE / 2} y1="0" x2={BULLSEYE_SIZE / 2} y2={BULLSEYE_SIZE} stroke="#D8CAD2" strokeDasharray="3 3" />
                <line x1="0" y1={BULLSEYE_SIZE / 2} x2={BULLSEYE_SIZE} y2={BULLSEYE_SIZE / 2} stroke="#D8CAD2" strokeDasharray="3 3" />
                <circle cx={BULLSEYE_SIZE / 2} cy={BULLSEYE_SIZE / 2} r="62" fill="none" stroke="#D0D5DD" strokeWidth="1.5" />
                <circle cx={BULLSEYE_SIZE / 2} cy={BULLSEYE_SIZE / 2} r="36" fill="none" stroke="#98A2B3" strokeWidth="1.5" />
                <circle cx={BULLSEYE_SIZE / 2} cy={BULLSEYE_SIZE / 2} r="14" fill="#FDEEF3" stroke="#D6336C" strokeWidth="2" />
                <circle cx={BULLSEYE_SIZE / 2} cy={BULLSEYE_SIZE / 2} r="4" fill="#DC2626" />
              </svg>

              {bullseyePos && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 left-0 will-change-transform"
                  style={{
                    transform: `translate3d(${bullseyePos.x - effectiveHotspot.x}px, ${bullseyePos.y - effectiveHotspot.y}px, 0)`,
                  }}
                >
                  <CursorSprite
                    state={selectedId}
                    mode="mascot"
                    size={SPRITE_SIZE}
                    frame={frame}
                    customSrc={previewCustomSrc}
                  />
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#161115]">
                <Target className="h-4 w-4 text-[#D6336C]" />
                Live accuracy target
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#4B5563]">
                Move the cursor inside the target and click right on the red center dot
                to verify whether your current <em>hotspot</em> lines up with the pointer tip.
              </p>

              <div className="mt-4 rounded-xl bg-[#F7F5F6] px-3.5 py-3 text-xs">
                {lastClickResult ? (
                  <div>
                    <p
                      className={`font-semibold ${
                        lastClickResult.dist <= 6
                          ? 'text-[#027A48]'
                          : lastClickResult.dist <= 16
                            ? 'text-[#B54708]'
                            : 'text-[#B42318]'
                      }`}
                    >
                      {lastClickResult.dist <= 6
                        ? 'Excellent precision'
                        : lastClickResult.dist <= 16
                          ? 'Close to center'
                          : 'Offset detected'}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#4B5563]">
                      Distance: {lastClickResult.dist} px (Δx: {lastClickResult.dx}, Δy: {lastClickResult.dy})
                    </p>
                  </div>
                ) : (
                  <p className="text-[#6B7280]">
                    Click the target to measure your pixel offset.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
