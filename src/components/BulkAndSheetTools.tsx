import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Film,
  FolderUp,
  Grid3x3,
  Loader2,
  Play,
  Scissors,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  CURSOR_STATES,
  CursorHotspot,
  CursorStateId,
  getCursorStateById,
} from '../data/cursorStates';
import { fpsToJiffies } from '../utils/aniEncoder';
import { detectHotspotFromUrl } from '../utils/hotspotDetector';
import { StateAnimationConfig } from '../utils/packStorage';
import {
  MAX_ANI_FRAMES,
  SliceSpriteSheetResult,
  autoMapFilenames,
  sliceSpriteSheetFromUrl,
} from '../utils/spriteImport';

export type ImportToolTab = 'bulk' | 'slicer';

interface BulkItem {
  id: string;
  filename: string;
  dataUrl: string;
  assignedStateId: CursorStateId | null;
  autoMatched: boolean;
  duplicateWarning: boolean;
}

interface BulkAndSheetToolsProps {
  activeTab: ImportToolTab | null;
  onTabChange: (tab: ImportToolTab | null) => void;
  selectedStateId: CursorStateId;
  onBatchUploadSprites: (
    sprites: Partial<Record<CursorStateId, string>>,
    hotspots?: Partial<Record<CursorStateId, CursorHotspot>>,
  ) => void;
  onApplySlicedAnimation: (
    stateId: CursorStateId,
    config: StateAnimationConfig,
    hotspot?: CursorHotspot,
  ) => void;
  onOpenDesktopBench: (focusStateId?: CursorStateId) => void;
}

const ALLOWED_MIME = ['image/png', 'image/svg+xml', 'image/webp', 'image/gif', 'image/jpeg'];
const MAX_SINGLE_BYTES = 1_500_000;
const MAX_SHEET_BYTES = 4_000_000;

const SHEET_PRESETS: { label: string; cols: number; rows: number }[] = [
  { label: '4×1 Strip', cols: 4, rows: 1 },
  { label: '6×1 Strip', cols: 6, rows: 1 },
  { label: '8×1 Strip', cols: 8, rows: 1 },
  { label: '2×2 Grid', cols: 2, rows: 2 },
  { label: '4×2 Grid', cols: 4, rows: 2 },
  { label: '4×4 Grid', cols: 4, rows: 4 },
];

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

export const BulkAndSheetTools: React.FC<BulkAndSheetToolsProps> = ({
  activeTab,
  onTabChange,
  selectedStateId,
  onBatchUploadSprites,
  onApplySlicedAnimation,
  onOpenDesktopBench,
}) => {
  // Bulk uploader state
  const [bulkItems, setBulkItems] = useState<BulkItem[]>([]);
  const [bulkDragOver, setBulkDragOver] = useState(false);
  const [bulkAutoHotspot, setBulkAutoHotspot] = useState(true);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkError, setBulkError] = useState('');
  const [bulkNotice, setBulkNotice] = useState<string | null>(null);
  const bulkInputRef = useRef<HTMLInputElement>(null);

  // Sprite-sheet slicer state
  const [sheetTargetId, setSheetTargetId] = useState<CursorStateId>(selectedStateId);
  const [sheetUrl, setSheetUrl] = useState<string | null>(null);
  const [sheetFilename, setSheetFilename] = useState('');
  const [sheetCols, setSheetCols] = useState(4);
  const [sheetRows, setSheetRows] = useState(1);
  const [sheetMaxFrames, setSheetMaxFrames] = useState(8);
  const [sheetFps, setSheetFps] = useState(8);
  const [sheetSkipEmpty, setSheetSkipEmpty] = useState(true);
  const [sheetAutoHotspot, setSheetAutoHotspot] = useState(true);
  const [sheetPreviewBg, setSheetPreviewBg] = useState<'grid' | 'light' | 'dark'>('grid');
  const [sheetDragOver, setSheetDragOver] = useState(false);
  const [sheetResult, setSheetResult] = useState<SliceSpriteSheetResult | null>(null);
  const [sheetSlicing, setSheetSlicing] = useState(false);
  const [sheetApplying, setSheetApplying] = useState(false);
  const [sheetError, setSheetError] = useState('');
  const [sheetNotice, setSheetNotice] = useState<string | null>(null);
  const [previewFrameIdx, setPreviewFrameIdx] = useState(0);
  const sheetInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (activeTab === 'slicer') {
      setSheetTargetId(selectedStateId);
    }
  }, [activeTab, selectedStateId]);

  // Re-slice automatically whenever sheet or grid settings change
  useEffect(() => {
    if (!sheetUrl) {
      setSheetResult(null);
      return;
    }
    let alive = true;
    setSheetSlicing(true);
    setSheetError('');
    sliceSpriteSheetFromUrl(sheetUrl, {
      cols: sheetCols,
      rows: sheetRows,
      maxFrames: sheetMaxFrames,
      skipEmpty: sheetSkipEmpty,
    })
      .then((res) => {
        if (!alive) return;
        setSheetResult(res);
        setPreviewFrameIdx(0);
      })
      .catch(() => {
        if (!alive) return;
        setSheetError('Could not slice this sprite sheet. Try a PNG, WebP, or SVG image.');
        setSheetResult(null);
      })
      .finally(() => {
        if (alive) setSheetSlicing(false);
      });

    return () => {
      alive = false;
    };
  }, [sheetUrl, sheetCols, sheetRows, sheetMaxFrames, sheetSkipEmpty]);

  // Live animation loop for sliced preview
  useEffect(() => {
    if (!sheetResult || sheetResult.frames.length < 2) return;
    const ms = Math.max(40, Math.round(1000 / Math.max(2, sheetFps)));
    const id = window.setInterval(() => {
      setPreviewFrameIdx((prev) => (prev + 1) % sheetResult.frames.length);
    }, ms);
    return () => window.clearInterval(id);
  }, [sheetResult, sheetFps]);

  const bulkCounts = useMemo(() => {
    const stateUse = new Map<CursorStateId, number>();
    for (const item of bulkItems) {
      if (item.assignedStateId) {
        stateUse.set(item.assignedStateId, (stateUse.get(item.assignedStateId) ?? 0) + 1);
      }
    }
    const conflicts = new Set<CursorStateId>();
    for (const [id, count] of stateUse.entries()) {
      if (count > 1) conflicts.add(id);
    }
    return {
      assignedUnique: stateUse.size,
      conflicts,
    };
  }, [bulkItems]);

  const ingestBulkFiles = async (fileList: FileList | File[]) => {
    setBulkError('');
    setBulkNotice(null);
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const validFiles: File[] = [];
    const errors: string[] = [];

    for (const file of files) {
      if (!ALLOWED_MIME.includes(file.type)) {
        errors.push(`Skipped ${file.name} (unsupported type)`);
        continue;
      }
      if (file.size > MAX_SINGLE_BYTES) {
        errors.push(`Skipped ${file.name} (over 1.5 MB)`);
        continue;
      }
      validFiles.push(file);
    }

    if (errors.length > 0) {
      setBulkError(errors.slice(0, 2).join(' · '));
    }
    if (validFiles.length === 0) return;

    const mapped = autoMapFilenames(validFiles.map((f) => f.name));
    const alreadyUsed = new Set<CursorStateId>(
      bulkItems.map((b) => b.assignedStateId).filter(Boolean) as CursorStateId[],
    );

    const nextItems: BulkItem[] = [];
    for (let i = 0; i < validFiles.length; i++) {
      const file = validFiles[i];
      const match = mapped[i];
      try {
        const dataUrl = await readFileAsDataUrl(file);
        const canClaim =
          match.assignedStateId !== null && !alreadyUsed.has(match.assignedStateId);
        if (canClaim && match.assignedStateId) {
          alreadyUsed.add(match.assignedStateId);
        }
        nextItems.push({
          id: `${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
          filename: file.name,
          dataUrl,
          assignedStateId: canClaim ? match.assignedStateId : null,
          autoMatched: canClaim,
          duplicateWarning: Boolean(match.detectedStateId) && !canClaim,
        });
      } catch {
        setBulkError(`Could not read ${file.name}.`);
      }
    }

    if (nextItems.length > 0) {
      setBulkItems((prev) => [...prev, ...nextItems]);
    }
  };

  const handleApplyBulk = async () => {
    const activeEntries = bulkItems.filter((item) => item.assignedStateId !== null);
    if (activeEntries.length === 0) return;

    setBulkBusy(true);
    setBulkError('');
    try {
      const sprites: Partial<Record<CursorStateId, string>> = {};
      for (const item of activeEntries) {
        if (item.assignedStateId) {
          sprites[item.assignedStateId] = item.dataUrl;
        }
      }

      let hotspots: Partial<Record<CursorStateId, CursorHotspot>> | undefined;
      if (bulkAutoHotspot) {
        hotspots = {};
        const entries = Object.entries(sprites) as [CursorStateId, string][];
        await Promise.all(
          entries.map(async ([id, url]) => {
            try {
              hotspots![id] = await detectHotspotFromUrl(id, url);
            } catch {
              // Keep existing hotspot if image analysis fails
            }
          }),
        );
      }

      const appliedCount = Object.keys(sprites).length;
      onBatchUploadSprites(sprites, hotspots);
      setBulkItems([]);
      setBulkNotice(
        `Applied ${appliedCount} sprite${appliedCount === 1 ? '' : 's'}${
          bulkAutoHotspot ? ' with auto-calibrated hotspots' : ''
        } to your active pack.`,
      );
    } finally {
      setBulkBusy(false);
    }
  };

  const ingestSheetFile = async (file: File) => {
    setSheetError('');
    setSheetNotice(null);
    if (!ALLOWED_MIME.includes(file.type)) {
      setSheetError('Unsupported format. Please choose a PNG, WebP, SVG, or GIF sprite sheet.');
      return;
    }
    if (file.size > MAX_SHEET_BYTES) {
      setSheetError('Sprite sheet exceeds 4 MB. Please optimize its file size first.');
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      // Guess initial columns if it looks like a horizontal strip
      const probe = new Image();
      await new Promise<void>((resolve, reject) => {
        probe.onload = () => resolve();
        probe.onerror = () => reject(new Error('Image load failed'));
        probe.src = dataUrl;
      });
      if (probe.naturalHeight > 0 && probe.naturalWidth >= probe.naturalHeight * 2) {
        const guessedCols = Math.max(
          2,
          Math.min(MAX_ANI_FRAMES, Math.round(probe.naturalWidth / probe.naturalHeight)),
        );
        setSheetCols(guessedCols);
        setSheetRows(1);
        setSheetMaxFrames(guessedCols);
      }
      setSheetFilename(file.name);
      setSheetUrl(dataUrl);
    } catch {
      setSheetError('Could not load the selected sprite sheet.');
    }
  };

  const handleApplySlicedSheet = async () => {
    if (!sheetResult || sheetResult.frames.length < 2) return;
    setSheetApplying(true);
    try {
      let detectedHotspot: CursorHotspot | undefined;
      if (sheetAutoHotspot) {
        try {
          detectedHotspot = await detectHotspotFromUrl(
            sheetTargetId,
            sheetResult.frames[0],
          );
        } catch {
          detectedHotspot = undefined;
        }
      }
      onApplySlicedAnimation(
        sheetTargetId,
        {
          enabled: true,
          fps: sheetFps,
          frames: sheetResult.frames,
        },
        detectedHotspot,
      );
      const targetDef = getCursorStateById(sheetTargetId);
      setSheetNotice(
        `Applied ${sheetResult.frames.length} frames (${sheetFps} FPS) to ${targetDef.labelEs}.`,
      );
    } finally {
      setSheetApplying(false);
    }
  };

  const sheetPreviewBgClass =
    sheetPreviewBg === 'dark'
      ? 'preview-dark-bg'
      : sheetPreviewBg === 'light'
        ? 'preview-light-bg'
        : 'hotspot-grid-bg';

  const totalGridCells = Math.min(MAX_ANI_FRAMES, sheetCols * sheetRows);

  return (
    <section
      aria-label="Bulk upload and sprite-sheet slicer tools"
      className="rounded-2xl border border-[#E8E1E5] bg-white"
    >
      {/* Compact header bar with tool launchers */}
      <div className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-sm font-semibold text-[#161115]">
            Fast Pack Importers
          </h2>
          <p className="mt-0.5 text-xs text-[#6B7280]">
            Drop all 12 sprites at once by filename, or slice a horizontal strip / grid
            sprite sheet into a Windows <span className="font-mono">.ani</span> sequence.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Fast import mode"
          className="flex shrink-0 flex-wrap items-center gap-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'bulk'}
            onClick={() => onTabChange(activeTab === 'bulk' ? null : 'bulk')}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              activeTab === 'bulk'
                ? 'border-[#D6336C] bg-[#FDEEF3] text-[#9D174D]'
                : 'border-[#E8E1E5] bg-white text-[#374151] hover:bg-[#FAF7F8]'
            }`}
          >
            <FolderUp className="h-3.5 w-3.5" />
            Bulk auto-map (12)
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'slicer'}
            onClick={() => onTabChange(activeTab === 'slicer' ? null : 'slicer')}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              activeTab === 'slicer'
                ? 'border-[#D6336C] bg-[#FDEEF3] text-[#9D174D]'
                : 'border-[#E8E1E5] bg-white text-[#374151] hover:bg-[#FAF7F8]'
            }`}
          >
            <Scissors className="h-3.5 w-3.5" />
            Sprite-sheet slicer
          </button>
        </div>
      </div>

      {/* TAB 1: BULK AUTO-MAPPER */}
      {activeTab === 'bulk' && (
        <div className="border-t border-[#F0E9ED] p-5">
          <input
            ref={bulkInputRef}
            type="file"
            multiple
            accept="image/png,image/svg+xml,image/webp,image/gif,image/jpeg"
            onChange={(e) => {
              if (e.target.files) void ingestBulkFiles(e.target.files);
              e.target.value = '';
            }}
            className="sr-only"
            aria-label="Select multiple cursor sprites to auto-map"
          />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setBulkDragOver(true);
            }}
            onDragLeave={() => setBulkDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setBulkDragOver(false);
              if (e.dataTransfer.files) void ingestBulkFiles(e.dataTransfer.files);
            }}
            className={`flex flex-col items-center justify-between gap-3 rounded-xl border border-dashed px-4 py-5 text-center transition-colors sm:flex-row sm:text-left ${
              bulkDragOver
                ? 'border-[#D6336C] bg-[#FDEEF3]/60'
                : 'border-[#D8CAD2] bg-[#FAF7F8]'
            }`}
          >
            <div>
              <p className="text-xs font-semibold text-[#161115]">
                Drop multiple PNG, SVG, WebP, or GIF sprites here
              </p>
              <p className="mt-0.5 text-[11px] text-[#6B7280]">
                Recognizes prefixes (<span className="font-mono">01..12</span>), Windows keys (
                <span className="font-mono">Arrow</span>, <span className="font-mono">IBeam</span>,{' '}
                <span className="font-mono">AppStarting</span>, <span className="font-mono">Hand</span>
                ), and common names.
              </p>
            </div>
            <button
              type="button"
              onClick={() => bulkInputRef.current?.click()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#D6336C] px-3.5 py-2 text-xs font-medium whitespace-nowrap text-white transition-colors hover:bg-[#BE185D]"
            >
              <Upload className="h-3.5 w-3.5" />
              Select files
            </button>
          </div>

          {bulkError && (
            <p role="alert" className="mt-3 text-xs font-medium text-[#DC2626]">
              {bulkError}
            </p>
          )}

          {bulkNotice && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#A6F4C5] bg-[#ECFDF3] px-3.5 py-2.5 text-xs text-[#027A48]">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Check className="h-3.5 w-3.5 shrink-0" />
                {bulkNotice}
              </span>
              <button
                type="button"
                onClick={() => onOpenDesktopBench()}
                className="inline-flex items-center gap-1 rounded-md bg-[#027A48] px-2.5 py-1 text-[11px] font-medium whitespace-nowrap text-white hover:bg-[#05603A]"
              >
                Open Desktop Test Bench
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>
          )}

          {bulkItems.length > 0 && (
            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-mono text-[11px] tabular-nums text-[#6B7280]">
                  {bulkItems.length} staged · {bulkCounts.assignedUnique} unique state
                  {bulkCounts.assignedUnique === 1 ? '' : 's'} mapped
                  {bulkCounts.conflicts.size > 0
                    ? ` · ${bulkCounts.conflicts.size} duplicate slot${
                        bulkCounts.conflicts.size === 1 ? '' : 's'
                      }`
                    : ''}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setBulkItems([]);
                    setBulkError('');
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#B42318] hover:underline"
                >
                  <Trash2 className="h-3 w-3" />
                  Clear queue
                </button>
              </div>

              <div className="max-h-64 divide-y divide-[#F0E9ED] overflow-y-auto rounded-xl border border-[#E8E1E5]">
                {bulkItems.map((item) => {
                  const isConflict =
                    item.assignedStateId !== null &&
                    bulkCounts.conflicts.has(item.assignedStateId);
                  return (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center gap-3 px-3 py-2 text-xs sm:flex-nowrap"
                    >
                      <div className="hotspot-grid-bg flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E8E1E5]">
                        <img
                          src={item.dataUrl}
                          alt={item.filename}
                          className="h-7 w-7 object-contain"
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-[#161115]">
                          {item.filename}
                        </p>
                        <p
                          className={`text-[11px] ${
                            isConflict
                              ? 'font-medium text-[#B54708]'
                              : item.assignedStateId
                                ? 'text-[#027A48]'
                                : 'text-[#6B7280]'
                          }`}
                        >
                          {isConflict
                            ? 'Duplicate target — choose another slot or skip'
                            : item.assignedStateId
                              ? item.autoMatched
                                ? 'Auto-matched'
                                : 'Manually assigned'
                              : item.duplicateWarning
                                ? 'Duplicate filename match — skipped'
                                : 'Unrecognized name — pick a state'}
                        </p>
                      </div>

                      <select
                        aria-label={`Assign cursor state for ${item.filename}`}
                        value={item.assignedStateId ?? ''}
                        onChange={(e) => {
                          const next = (e.target.value || null) as CursorStateId | null;
                          setBulkItems((prev) =>
                            prev.map((row) =>
                              row.id === item.id
                                ? {
                                    ...row,
                                    assignedStateId: next,
                                    autoMatched: false,
                                    duplicateWarning: false,
                                  }
                                : row,
                            ),
                          );
                        }}
                        className="w-full rounded-lg border border-[#E8E1E5] bg-[#FAF7F8] px-2.5 py-1.5 text-xs text-[#161115] focus:border-[#D6336C] focus:outline-none sm:w-48"
                      >
                        <option value="">Skip (unassigned)</option>
                        {CURSOR_STATES.map((st) => (
                          <option key={st.id} value={st.id}>
                            {String(st.order).padStart(2, '0')}. {st.labelEs}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() =>
                          setBulkItems((prev) => prev.filter((r) => r.id !== item.id))
                        }
                        aria-label={`Remove ${item.filename}`}
                        className="rounded p-1 text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#161115]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#374151]">
                  <input
                    type="checkbox"
                    checked={bulkAutoHotspot}
                    onChange={(e) => setBulkAutoHotspot(e.target.checked)}
                    className="h-3.5 w-3.5 rounded accent-[#D6336C]"
                  />
                  Auto-detect hotspots on import
                </label>

                <button
                  type="button"
                  disabled={bulkBusy || bulkCounts.assignedUnique === 0}
                  onClick={() => void handleApplyBulk()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#D6336C] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#BE185D] disabled:opacity-50"
                >
                  {bulkBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Check className="h-3.5 w-3.5" />
                  )}
                  Apply {bulkCounts.assignedUnique} sprite
                  {bulkCounts.assignedUnique === 1 ? '' : 's'} to pack
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: SPRITE-SHEET SLICER (.ANI) */}
      {activeTab === 'slicer' && (
        <div className="border-t border-[#F0E9ED] p-5">
          <input
            ref={sheetInputRef}
            type="file"
            accept="image/png,image/svg+xml,image/webp,image/gif,image/jpeg"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void ingestSheetFile(file);
            }}
            className="sr-only"
            aria-label="Upload sprite sheet image to slice"
          />

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left: Sheet upload + Grid overlay preview */}
            <div className="space-y-3 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs font-medium text-[#374151]">
                  <span>Target state</span>
                  <select
                    value={sheetTargetId}
                    onChange={(e) => {
                      setSheetTargetId(e.target.value as CursorStateId);
                      setSheetNotice(null);
                    }}
                    className="rounded-lg border border-[#E8E1E5] bg-[#FAF7F8] px-2.5 py-1.5 text-xs font-medium text-[#161115] focus:border-[#D6336C] focus:outline-none"
                  >
                    {CURSOR_STATES.map((st) => (
                      <option key={st.id} value={st.id}>
                        {String(st.order).padStart(2, '0')}. {st.labelEs}
                      </option>
                    ))}
                  </select>
                </label>

                <button
                  type="button"
                  onClick={() => sheetInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E8E1E5] bg-white px-3 py-1.5 text-xs font-medium text-[#161115] hover:bg-[#FAF7F8]"
                >
                  <Upload className="h-3.5 w-3.5 text-[#D6336C]" />
                  {sheetUrl ? 'Replace sheet' : 'Choose sprite sheet'}
                </button>
              </div>

              {!sheetUrl ? (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setSheetDragOver(true);
                  }}
                  onDragLeave={() => setSheetDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setSheetDragOver(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) void ingestSheetFile(file);
                  }}
                  onClick={() => sheetInputRef.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      sheetInputRef.current?.click();
                    }
                  }}
                  className={`flex min-h-[176px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed p-6 text-center transition-colors ${
                    sheetDragOver
                      ? 'border-[#D6336C] bg-[#FDEEF3]/60'
                      : 'border-[#D8CAD2] bg-[#FAF7F8] hover:border-[#D6336C]'
                  }`}
                >
                  <Grid3x3 className="h-6 w-6 text-[#D6336C]" />
                  <p className="mt-2 text-xs font-semibold text-[#161115]">
                    Drop a horizontal strip or grid sprite sheet here
                  </p>
                  <p className="mt-1 text-[11px] text-[#6B7280]">
                    PNG, WebP, SVG, or GIF (max 4 MB) · Auto-detects strip columns
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-[#6B7280]">
                    <span className="truncate font-medium text-[#374151]">
                      {sheetFilename}
                    </span>
                    {sheetResult && (
                      <span className="shrink-0 font-mono tabular-nums">
                        {sheetResult.imageWidth}×{sheetResult.imageHeight} px · cell{' '}
                        {sheetResult.cellWidth}×{sheetResult.cellHeight}
                      </span>
                    )}
                  </div>

                  {/* Sheet image with live numbered slice grid overlay */}
                  <div className="hotspot-grid-bg overflow-auto rounded-xl border border-[#D8CAD2] p-3">
                    <div className="relative mx-auto inline-block max-w-full">
                      <img
                        src={sheetUrl}
                        alt="Uploaded sprite sheet preview"
                        className="block max-h-[220px] max-w-full object-contain"
                      />
                      <div
                        aria-hidden="true"
                        style={{
                          gridTemplateColumns: `repeat(${sheetCols}, minmax(0, 1fr))`,
                          gridTemplateRows: `repeat(${sheetRows}, minmax(0, 1fr))`,
                        }}
                        className="pointer-events-none absolute inset-0 grid"
                      >
                        {Array.from({ length: sheetCols * sheetRows }).map((_, idx) => {
                          const included = idx < Math.min(sheetMaxFrames, MAX_ANI_FRAMES);
                          return (
                            <div
                              key={idx}
                              className={`relative border border-[#D6336C]/70 ${
                                included ? 'bg-transparent' : 'bg-[#161115]/45'
                              }`}
                            >
                              <span
                                className={`absolute top-0.5 left-0.5 rounded px-1 font-mono text-[9px] leading-tight font-semibold tabular-nums ${
                                  included
                                    ? 'bg-[#D6336C] text-white'
                                    : 'bg-[#161115]/75 text-white/70'
                                }`}
                              >
                                {idx + 1}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Extracted filmstrip */}
                  {sheetResult && sheetResult.frames.length > 0 && (
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                      {sheetResult.frames.map((frameUrl, idx) => (
                        <div
                          key={idx}
                          className={`hotspot-grid-bg flex shrink-0 flex-col items-center rounded-lg border p-1 ${
                            previewFrameIdx % sheetResult.frames.length === idx
                              ? 'border-[#D6336C]'
                              : 'border-[#E8E1E5]'
                          }`}
                        >
                          <img
                            src={frameUrl}
                            alt={`Sliced frame ${idx + 1}`}
                            className="h-9 w-9 object-contain"
                          />
                          <span className="mt-0.5 font-mono text-[9.5px] tabular-nums text-[#6B7280]">
                            {idx + 1}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Right: Grid controls + Live Animated Preview */}
            <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#F0E9ED] bg-[#FAF7F8] p-4 lg:col-span-5">
              <div className="space-y-3">
                <div>
                  <p className="text-[11px] font-medium text-[#6B7280]">Quick layout</p>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {SHEET_PRESETS.map((preset) => {
                      const active =
                        sheetCols === preset.cols && sheetRows === preset.rows;
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => {
                            setSheetCols(preset.cols);
                            setSheetRows(preset.rows);
                            setSheetMaxFrames(
                              Math.min(MAX_ANI_FRAMES, preset.cols * preset.rows),
                            );
                          }}
                          className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                            active
                              ? 'border-[#D6336C] bg-[#FDEEF3] text-[#9D174D]'
                              : 'border-[#E8E1E5] bg-white text-[#374151] hover:border-[#D8CAD2]'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <label className="text-[11px] font-medium text-[#374151]">
                    Cols
                    <input
                      type="number"
                      min={1}
                      max={16}
                      value={sheetCols}
                      onChange={(e) => {
                        const v = Math.max(1, Math.min(16, Number(e.target.value) || 1));
                        setSheetCols(v);
                        setSheetMaxFrames(Math.min(MAX_ANI_FRAMES, v * sheetRows));
                      }}
                      className="mt-1 w-full rounded-lg border border-[#E8E1E5] bg-white px-2 py-1 font-mono text-xs tabular-nums text-[#161115] focus:border-[#D6336C] focus:outline-none"
                    />
                  </label>
                  <label className="text-[11px] font-medium text-[#374151]">
                    Rows
                    <input
                      type="number"
                      min={1}
                      max={16}
                      value={sheetRows}
                      onChange={(e) => {
                        const v = Math.max(1, Math.min(16, Number(e.target.value) || 1));
                        setSheetRows(v);
                        setSheetMaxFrames(Math.min(MAX_ANI_FRAMES, sheetCols * v));
                      }}
                      className="mt-1 w-full rounded-lg border border-[#E8E1E5] bg-white px-2 py-1 font-mono text-xs tabular-nums text-[#161115] focus:border-[#D6336C] focus:outline-none"
                    />
                  </label>
                  <label className="text-[11px] font-medium text-[#374151]">
                    Max frames
                    <input
                      type="number"
                      min={2}
                      max={Math.max(2, totalGridCells)}
                      value={sheetMaxFrames}
                      onChange={(e) =>
                        setSheetMaxFrames(
                          Math.max(
                            2,
                            Math.min(MAX_ANI_FRAMES, Number(e.target.value) || 2),
                          ),
                        )
                      }
                      className="mt-1 w-full rounded-lg border border-[#E8E1E5] bg-white px-2 py-1 font-mono text-xs tabular-nums text-[#161115] focus:border-[#D6336C] focus:outline-none"
                    />
                  </label>
                </div>

                <div>
                  <label
                    htmlFor="slicer-fps"
                    className="flex items-center justify-between text-[11px] font-medium text-[#374151]"
                  >
                    <span>Animation FPS</span>
                    <span className="font-mono tabular-nums text-[#D6336C]">
                      {sheetFps} FPS · {fpsToJiffies(sheetFps)} jiffies
                    </span>
                  </label>
                  <input
                    id="slicer-fps"
                    type="range"
                    min={2}
                    max={24}
                    step={1}
                    value={sheetFps}
                    onChange={(e) => setSheetFps(Number(e.target.value))}
                    className="mt-1 h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-[#E8E1E5] accent-[#D6336C]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-[#374151]">
                    <input
                      type="checkbox"
                      checked={sheetSkipEmpty}
                      onChange={(e) => setSheetSkipEmpty(e.target.checked)}
                      className="h-3.5 w-3.5 rounded accent-[#D6336C]"
                    />
                    Skip empty transparent cells
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-[#374151]">
                    <input
                      type="checkbox"
                      checked={sheetAutoHotspot}
                      onChange={(e) => setSheetAutoHotspot(e.target.checked)}
                      className="h-3.5 w-3.5 rounded accent-[#D6336C]"
                    />
                    Auto-detect hotspot from frame 1
                  </label>
                </div>

                {/* Live loop preview box */}
                <div className="rounded-xl border border-[#E8E1E5] bg-white p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#161115]">
                      <Play className="h-3 w-3 text-[#D6336C]" />
                      Loop preview
                    </span>
                    <div className="flex items-center gap-0.5 rounded-md bg-[#F2F4F7] p-0.5">
                      {(['grid', 'light', 'dark'] as const).map((bg) => (
                        <button
                          key={bg}
                          type="button"
                          onClick={() => setSheetPreviewBg(bg)}
                          className={`rounded px-1.5 py-0.5 text-[10px] font-medium capitalize ${
                            sheetPreviewBg === bg
                              ? 'bg-white text-[#161115] shadow-xs'
                              : 'text-[#6B7280]'
                          }`}
                        >
                          {bg}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-center gap-3">
                    <div
                      className={`${sheetPreviewBgClass} flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border border-[#E8E1E5]`}
                    >
                      {sheetSlicing ? (
                        <Loader2 className="h-4 w-4 animate-spin text-[#D6336C]" />
                      ) : sheetResult && sheetResult.frames.length > 0 ? (
                        <img
                          src={
                            sheetResult.frames[
                              previewFrameIdx % sheetResult.frames.length
                            ]
                          }
                          alt="Animated frame preview"
                          className="h-14 w-14 object-contain"
                        />
                      ) : (
                        <Film className="h-5 w-5 text-[#9CA3AF]" />
                      )}
                    </div>
                    <div className="min-w-0 text-[11px] text-[#4B5563]">
                      {sheetResult ? (
                        <>
                          <p className="font-mono font-semibold tabular-nums text-[#161115]">
                            {sheetResult.frames.length} frame
                            {sheetResult.frames.length === 1 ? '' : 's'} ready
                          </p>
                          <p className="mt-0.5 text-[#6B7280]">
                            {sheetResult.skippedEmpty > 0
                              ? `${sheetResult.skippedEmpty} blank cell${
                                  sheetResult.skippedEmpty === 1 ? '' : 's'
                                } skipped`
                              : `Sliced from ${sheetCols}×${sheetRows} grid`}
                          </p>
                        </>
                      ) : (
                        <p className="text-[#6B7280]">
                          Upload a sprite sheet to preview your live .ani loop.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                {sheetError && (
                  <p role="alert" className="text-xs font-medium text-[#DC2626]">
                    {sheetError}
                  </p>
                )}

                <button
                  type="button"
                  disabled={
                    sheetApplying ||
                    sheetSlicing ||
                    !sheetResult ||
                    sheetResult.frames.length < 2
                  }
                  onClick={() => void handleApplySlicedSheet()}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#D6336C] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#BE185D] disabled:opacity-50"
                >
                  {sheetApplying ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Scissors className="h-3.5 w-3.5" />
                  )}
                  Apply {sheetResult?.frames.length ?? 0} frames to{' '}
                  {getCursorStateById(sheetTargetId).shortLabel} (.ani)
                </button>

                {sheetNotice && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#A6F4C5] bg-[#ECFDF3] px-3 py-2 text-[11px] text-[#027A48]">
                    <span className="font-medium">{sheetNotice}</span>
                    <button
                      type="button"
                      onClick={() => onOpenDesktopBench(sheetTargetId)}
                      className="inline-flex items-center gap-1 font-semibold underline hover:text-[#05603A]"
                    >
                      Test on Desktop Bench
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
