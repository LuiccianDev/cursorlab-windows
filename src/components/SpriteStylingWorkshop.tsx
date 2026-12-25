import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Crop,
  Eraser,
  FlipHorizontal2,
  FlipVertical2,
  Layers,
  Loader2,
  Palette,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  Target,
} from 'lucide-react';
import {
  CURSOR_STATES,
  CursorHotspot,
  CursorStateId,
  getCursorSpriteUrl,
  getCursorStateById,
} from '../data/cursorStates';
import { detectHotspotFromUrl } from '../utils/hotspotDetector';
import { StateAnimationConfig } from '../utils/packStorage';
import {
  BgRemoveMode,
  DEFAULT_SPRITE_EFFECTS,
  ShadowPreset,
  SpriteEffectSettings,
  hasActiveSpriteEffects,
  processSpriteEffectsFromUrl,
  rgbToHex,
} from '../utils/spriteEffects';

type PreviewBackdrop = 'grid' | 'light' | 'dark';

const BACKDROP_CLASS: Record<PreviewBackdrop, string> = {
  grid: 'hotspot-grid-bg',
  light: 'preview-light-bg',
  dark: 'preview-dark-bg',
};

const OUTLINE_SWATCHES = [
  { label: 'White', hex: '#FFFFFF' },
  { label: 'Ink', hex: '#161115' },
  { label: 'Rose', hex: '#D6336C' },
  { label: 'Slate', hex: '#334155' },
];

const SHADOW_PRESETS: { id: ShadowPreset; label: string }[] = [
  { id: 'none', label: 'Off' },
  { id: 'subtle', label: 'Subtle' },
  { id: 'medium', label: 'Medium' },
  { id: 'crisp', label: 'Crisp' },
];

interface SpriteStylingWorkshopProps {
  expanded: boolean;
  onToggleExpanded: () => void;
  selectedStateId: CursorStateId;
  customSprites: Partial<Record<CursorStateId, string>>;
  animations: Partial<Record<CursorStateId, StateAnimationConfig>>;
  onApplySingleSprite: (
    stateId: CursorStateId,
    dataUrl: string,
    hotspot?: CursorHotspot,
    updatedAnim?: StateAnimationConfig,
  ) => void;
  onApplyAllSprites: (
    sprites: Partial<Record<CursorStateId, string>>,
    hotspots?: Partial<Record<CursorStateId, CursorHotspot>>,
    updatedAnims?: Partial<Record<CursorStateId, StateAnimationConfig>>,
  ) => void;
  onOpenDesktopBench: (focusStateId?: CursorStateId) => void;
}

export const SpriteStylingWorkshop: React.FC<SpriteStylingWorkshopProps> = ({
  expanded,
  onToggleExpanded,
  selectedStateId,
  customSprites,
  animations,
  onApplySingleSprite,
  onApplyAllSprites,
  onOpenDesktopBench,
}) => {
  const [settings, setSettings] = useState<SpriteEffectSettings>(DEFAULT_SPRITE_EFFECTS);
  const [backdrop, setBackdrop] = useState<PreviewBackdrop>('grid');
  const [styledPreviewUrl, setStyledPreviewUrl] = useState<string | null>(null);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [applyBusy, setApplyBusy] = useState<'single' | 'all' | null>(null);
  const [applyToAniFrames, setApplyToAniFrames] = useState(true);
  const [redetectHotspot, setRedetectHotspot] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const originalImgRef = useRef<HTMLImageElement>(null);

  const stateDef = getCursorStateById(selectedStateId);
  const activeAnim = animations[selectedStateId];
  const hasAniFrames = Boolean(activeAnim && activeAnim.frames.length >= 2);
  const sourceUrl =
    (hasAniFrames && activeAnim?.enabled ? activeAnim.frames[0] : customSprites[selectedStateId]) ||
    getCursorSpriteUrl(selectedStateId);

  const hasChanges = hasActiveSpriteEffects(settings);
  const geometryChanged =
    settings.trimAndCenter || settings.flipH || settings.flipV || settings.rotateDeg !== 0;

  // Auto-enable hotspot re-detection if user turns on geometry transforms
  useEffect(() => {
    if (geometryChanged) {
      setRedetectHotspot(true);
    }
  }, [geometryChanged]);

  // Live debounced preview rendering
  useEffect(() => {
    if (!expanded) return;
    if (!hasChanges) {
      setStyledPreviewUrl(sourceUrl);
      setPreviewBusy(false);
      return;
    }

    let cancelled = false;
    setPreviewBusy(true);
    const timer = window.setTimeout(() => {
      processSpriteEffectsFromUrl(sourceUrl, settings)
        .then((url) => {
          if (!cancelled) setStyledPreviewUrl(url);
        })
        .catch(() => {
          if (!cancelled) setStyledPreviewUrl(sourceUrl);
        })
        .finally(() => {
          if (!cancelled) setPreviewBusy(false);
        });
    }, 90);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [expanded, sourceUrl, settings, hasChanges]);

  const updateSetting = <K extends keyof SpriteEffectSettings>(
    key: K,
    value: SpriteEffectSettings[K],
  ) => {
    setStatusNotice(null);
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const handleReset = () => {
    setSettings(DEFAULT_SPRITE_EFFECTS);
    setRedetectHotspot(false);
    setStatusNotice(null);
  };

  const handleSampleOriginalPixel = (e: React.MouseEvent<HTMLDivElement>) => {
    const img = originalImgRef.current;
    if (!img || !img.complete || img.naturalWidth === 0) return;
    const rect = img.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / rect.width;
    const ry = (e.clientY - rect.top) / rect.height;
    if (rx < 0 || rx > 1 || ry < 0 || ry > 1) return;

    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.drawImage(img, 0, 0);
    const px = Math.min(img.naturalWidth - 1, Math.max(0, Math.floor(rx * img.naturalWidth)));
    const py = Math.min(img.naturalHeight - 1, Math.max(0, Math.floor(ry * img.naturalHeight)));
    const data = ctx.getImageData(px, py, 1, 1).data;
    if (data[3] < 10) return;

    const hex = rgbToHex(data[0], data[1], data[2]);
    setSettings((prev) => ({ ...prev, removeBg: true, bgColor: hex }));
    setStatusNotice(`Sampled background key ${hex} from original sprite.`);
  };

  const handleApplyCurrent = async () => {
    if (!hasChanges) return;
    setApplyBusy('single');
    setStatusNotice(null);
    try {
      const processedMain = await processSpriteEffectsFromUrl(sourceUrl, settings);
      let nextHotspot: CursorHotspot | undefined;
      if (redetectHotspot) {
        try {
          nextHotspot = await detectHotspotFromUrl(selectedStateId, processedMain);
        } catch {
          // Keep existing hotspot if detection fails
        }
      }

      let updatedAnim: StateAnimationConfig | undefined;
      if (hasAniFrames && activeAnim && applyToAniFrames) {
        const processedFrames = await Promise.all(
          activeAnim.frames.map((f) => processSpriteEffectsFromUrl(f, settings)),
        );
        updatedAnim = { ...activeAnim, frames: processedFrames };
      }

      onApplySingleSprite(selectedStateId, processedMain, nextHotspot, updatedAnim);
      setSettings(DEFAULT_SPRITE_EFFECTS);
      setRedetectHotspot(false);
      setStatusNotice(
        updatedAnim
          ? `Styled “${stateDef.labelEs}” and all ${updatedAnim.frames.length} .ani frames.`
          : `Styled “${stateDef.labelEs}”${nextHotspot ? ` and calibrated hotspot (${nextHotspot.x}, ${nextHotspot.y})` : ''}.`,
      );
    } catch {
      setStatusNotice('Could not apply styling to the current sprite.');
    } finally {
      setApplyBusy(null);
    }
  };

  const handleApplyAll12 = async () => {
    if (!hasChanges) return;
    setApplyBusy('all');
    setStatusNotice(null);
    try {
      const nextSprites: Partial<Record<CursorStateId, string>> = {};
      const nextHotspots: Partial<Record<CursorStateId, CursorHotspot>> = {};
      const nextAnims: Partial<Record<CursorStateId, StateAnimationConfig>> = {};
      let aniStatesProcessed = 0;

      for (const st of CURSOR_STATES) {
        const src = customSprites[st.id] || getCursorSpriteUrl(st.id);
        const processed = await processSpriteEffectsFromUrl(src, settings);
        nextSprites[st.id] = processed;

        if (redetectHotspot) {
          try {
            nextHotspots[st.id] = await detectHotspotFromUrl(st.id, processed);
          } catch {
            // Skip hotspot override on error
          }
        }

        const stAnim = animations[st.id];
        if (stAnim && stAnim.frames.length >= 2 && applyToAniFrames) {
          const processedFrames = await Promise.all(
            stAnim.frames.map((f) => processSpriteEffectsFromUrl(f, settings)),
          );
          nextAnims[st.id] = { ...stAnim, frames: processedFrames };
          aniStatesProcessed++;
        }
      }

      onApplyAllSprites(
        nextSprites,
        Object.keys(nextHotspots).length > 0 ? nextHotspots : undefined,
        Object.keys(nextAnims).length > 0 ? nextAnims : undefined,
      );
      setSettings(DEFAULT_SPRITE_EFFECTS);
      setRedetectHotspot(false);
      setStatusNotice(
        `Applied style recipe across all 12 cursor states${
          aniStatesProcessed > 0 ? ` (+ ${aniStatesProcessed} animated sequence${aniStatesProcessed > 1 ? 's' : ''})` : ''
        }.`,
      );
    } catch {
      setStatusNotice('Could not apply styling across all 12 states.');
    } finally {
      setApplyBusy(null);
    }
  };

  return (
    <div
      className="rounded-2xl border border-[#E8E1E5] bg-white"
      data-testid="sprite-styling-workshop"
    >
      {/* Header bar */}
      <button
        type="button"
        onClick={onToggleExpanded}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#FAF7F8]"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FDEEF3] text-[#D6336C]">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[#161115]">
                Sprite Cleanup & Styling Workshop
              </span>
              <span className="font-mono text-[10.5px] text-[#6B7280]">
                {stateDef.order}. {stateDef.shortLabel}
              </span>
              {hasChanges && (
                <span className="rounded bg-[#FDEEF3] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#9D174D]">
                  Unsaved preview
                </span>
              )}
            </div>
            <p className="truncate text-[11px] text-[#6B7280]">
              Remove backgrounds, add contrast outlines & drop shadows, recolor hue/tone, or batch-style all 12 states.
            </p>
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#E8E1E5] bg-white px-2.5 py-1 text-[11px] font-medium text-[#374151]">
          {expanded ? (
            <>
              Hide
              <ChevronUp className="h-3.5 w-3.5" />
            </>
          ) : (
            <>
              Open workshop
              <ChevronDown className="h-3.5 w-3.5" />
            </>
          )}
        </span>
      </button>

      {expanded && (
        <div className="border-t border-[#F0E9ED] p-4 sm:p-5">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left: Before / After Live Preview & Quick Transforms */}
            <div className="flex flex-col gap-3 lg:col-span-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#161115]">
                  Live Before / After
                </span>
                <div className="flex items-center gap-0.5 rounded-lg bg-[#F2F4F7] p-0.5">
                  {(['grid', 'light', 'dark'] as const).map((bg) => (
                    <button
                      key={bg}
                      type="button"
                      onClick={() => setBackdrop(bg)}
                      className={`rounded-md px-2 py-0.5 text-[10.5px] font-medium capitalize transition-colors ${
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

              <div className="grid grid-cols-2 gap-3">
                {/* Original (click-to-sample background color) */}
                <div className="flex flex-col gap-1">
                  <div
                    onClick={handleSampleOriginalPixel}
                    title="Click any pixel on the original image to sample its color for background removal"
                    className={`${BACKDROP_CLASS[backdrop]} relative flex aspect-square cursor-crosshair items-center justify-center overflow-hidden rounded-xl border border-[#D8CAD2] p-3`}
                  >
                    <img
                      ref={originalImgRef}
                      src={sourceUrl}
                      alt={`Original ${stateDef.labelEs}`}
                      crossOrigin="anonymous"
                      className="max-h-full max-w-full object-contain select-none"
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10.5px] text-[#6B7280]">
                    <span className="font-medium text-[#374151]">Original</span>
                    <span>Click to pick bg</span>
                  </div>
                </div>

                {/* Styled preview */}
                <div className="flex flex-col gap-1">
                  <div
                    className={`${BACKDROP_CLASS[backdrop]} relative flex aspect-square items-center justify-center overflow-hidden rounded-xl border border-[#D6336C]/45 p-3`}
                  >
                    {styledPreviewUrl && (
                      <img
                        src={styledPreviewUrl}
                        alt={`Styled preview ${stateDef.labelEs}`}
                        className="max-h-full max-w-full object-contain select-none"
                      />
                    )}
                    {previewBusy && (
                      <div className="absolute right-2 bottom-2 rounded-md bg-white/90 p-1 shadow-xs">
                        <Loader2 className="h-3 w-3 animate-spin text-[#D6336C]" />
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-between text-[10.5px] text-[#6B7280]">
                    <span className="font-semibold text-[#9D174D]">Styled preview</span>
                    <span className="font-mono tabular-nums">256 px</span>
                  </div>
                </div>
              </div>

              {/* Transform quick buttons */}
              <div className="rounded-xl border border-[#EAECF0] bg-[#FAF7F8] p-2.5">
                <span className="block text-[10.5px] font-semibold text-[#4B5563]">
                  Geometry & framing
                </span>
                <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
                  <button
                    type="button"
                    aria-pressed={settings.flipH}
                    onClick={() => updateSetting('flipH', !settings.flipH)}
                    className={`inline-flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors ${
                      settings.flipH
                        ? 'border-[#D6336C] bg-[#FDEEF3] text-[#9D174D]'
                        : 'border-[#E8E1E5] bg-white text-[#374151] hover:bg-[#F9FAFB]'
                    }`}
                  >
                    <FlipHorizontal2 className="h-3.5 w-3.5 shrink-0" />
                    Flip H
                  </button>
                  <button
                    type="button"
                    aria-pressed={settings.flipV}
                    onClick={() => updateSetting('flipV', !settings.flipV)}
                    className={`inline-flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors ${
                      settings.flipV
                        ? 'border-[#D6336C] bg-[#FDEEF3] text-[#9D174D]'
                        : 'border-[#E8E1E5] bg-white text-[#374151] hover:bg-[#F9FAFB]'
                    }`}
                  >
                    <FlipVertical2 className="h-3.5 w-3.5 shrink-0" />
                    Flip V
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateSetting(
                        'rotateDeg',
                        (((settings.rotateDeg + 90) % 360) as 0 | 90 | 180 | 270),
                      )
                    }
                    className={`inline-flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors ${
                      settings.rotateDeg !== 0
                        ? 'border-[#D6336C] bg-[#FDEEF3] text-[#9D174D]'
                        : 'border-[#E8E1E5] bg-white text-[#374151] hover:bg-[#F9FAFB]'
                    }`}
                  >
                    <RotateCw className="h-3.5 w-3.5 shrink-0" />
                    {settings.rotateDeg === 0 ? '90°' : `${settings.rotateDeg}°`}
                  </button>
                  <button
                    type="button"
                    aria-pressed={settings.trimAndCenter}
                    onClick={() => updateSetting('trimAndCenter', !settings.trimAndCenter)}
                    className={`inline-flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors ${
                      settings.trimAndCenter
                        ? 'border-[#D6336C] bg-[#FDEEF3] text-[#9D174D]'
                        : 'border-[#E8E1E5] bg-white text-[#374151] hover:bg-[#F9FAFB]'
                    }`}
                  >
                    <Crop className="h-3.5 w-3.5 shrink-0" />
                    Trim
                  </button>
                </div>
              </div>
            </div>

            {/* Right: Cleanup, Outline, Shadow & HSL Recolor Controls */}
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:col-span-7">
              {/* 1. Background Remover */}
              <div className="rounded-xl border border-[#E8E1E5] bg-[#FAF7F8] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#161115]">
                    <input
                      type="checkbox"
                      checked={settings.removeBg}
                      onChange={(e) => updateSetting('removeBg', e.target.checked)}
                      className="h-3.5 w-3.5 rounded accent-[#D6336C]"
                    />
                    <Eraser className="h-3.5 w-3.5 text-[#D6336C]" />
                    Background remover
                  </label>
                </div>

                <div className="mt-3 space-y-2.5">
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['edge', 'global'] as BgRemoveMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => {
                          updateSetting('removeBg', true);
                          updateSetting('bgMode', mode);
                        }}
                        className={`rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${
                          settings.bgMode === mode && settings.removeBg
                            ? 'border-[#D6336C] bg-[#FDEEF3] text-[#9D174D]'
                            : 'border-[#E8E1E5] bg-white text-[#4B5563]'
                        }`}
                      >
                        {mode === 'edge' ? 'Edge flood-fill' : 'Global color'}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        updateSetting('removeBg', true);
                        updateSetting('bgColor', 'auto');
                      }}
                      className={`rounded-md border px-2 py-1 text-[10.5px] font-medium ${
                        settings.bgColor === 'auto'
                          ? 'border-[#D6336C] bg-[#FDEEF3] text-[#9D174D]'
                          : 'border-[#E8E1E5] bg-white text-[#4B5563]'
                      }`}
                    >
                      Auto corners
                    </button>
                    <label className="inline-flex items-center gap-1.5 text-[10.5px] font-mono text-[#4B5563]">
                      <input
                        type="color"
                        aria-label="Pick background color to remove"
                        value={settings.bgColor === 'auto' ? '#FFFFFF' : settings.bgColor}
                        onChange={(e) => {
                          updateSetting('removeBg', true);
                          updateSetting('bgColor', e.target.value.toUpperCase());
                        }}
                        className="h-5 w-6 cursor-pointer rounded border border-[#D0D5DD] bg-white"
                      />
                      <span>{settings.bgColor === 'auto' ? 'Auto' : settings.bgColor}</span>
                    </label>
                  </div>

                  <div>
                    <label
                      htmlFor="bg-tolerance-slider"
                      className="flex items-center justify-between text-[11px] text-[#374151]"
                    >
                      <span>Tolerance</span>
                      <span className="font-mono tabular-nums text-[#D6336C]">
                        {settings.bgTolerance}%
                      </span>
                    </label>
                    <input
                      id="bg-tolerance-slider"
                      type="range"
                      min={2}
                      max={80}
                      value={settings.bgTolerance}
                      onChange={(e) => {
                        updateSetting('removeBg', true);
                        updateSetting('bgTolerance', Number(e.target.value));
                      }}
                      className="mt-1 h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-[#E8E1E5] accent-[#D6336C]"
                    />
                  </div>

                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-[#4B5563]">
                    <input
                      type="checkbox"
                      checked={settings.bgFeather}
                      onChange={(e) => updateSetting('bgFeather', e.target.checked)}
                      className="h-3.5 w-3.5 rounded accent-[#D6336C]"
                    />
                    Soft edge anti-aliasing
                  </label>
                </div>
              </div>

              {/* 2. Contrast Outline & Drop Shadow */}
              <div className="rounded-xl border border-[#E8E1E5] bg-[#FAF7F8] p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#161115]">
                  <Layers className="h-3.5 w-3.5 text-[#D6336C]" />
                  Contrast outline & shadow
                </div>

                <div className="mt-3 space-y-3">
                  <div>
                    <span className="block text-[11px] text-[#374151]">Outline thickness</span>
                    <div className="mt-1.5 grid grid-cols-5 gap-1">
                      {[0, 1, 2, 3, 4].map((w) => (
                        <button
                          key={w}
                          type="button"
                          onClick={() => updateSetting('outlineWidth', w)}
                          className={`rounded-md border py-1 font-mono text-[10.5px] font-medium transition-colors ${
                            settings.outlineWidth === w
                              ? 'border-[#D6336C] bg-[#D6336C] text-white'
                              : 'border-[#E8E1E5] bg-white text-[#4B5563] hover:bg-[#F9FAFB]'
                          }`}
                        >
                          {w === 0 ? 'Off' : `${w}px`}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {OUTLINE_SWATCHES.map((sw) => (
                        <button
                          key={sw.hex}
                          type="button"
                          title={`Outline color: ${sw.label}`}
                          aria-label={`Set outline color to ${sw.label}`}
                          onClick={() => {
                            if (settings.outlineWidth === 0) updateSetting('outlineWidth', 2);
                            updateSetting('outlineColor', sw.hex);
                          }}
                          style={{ backgroundColor: sw.hex }}
                          className={`h-5 w-5 rounded-md border ${
                            settings.outlineColor.toUpperCase() === sw.hex
                              ? 'border-[#D6336C] ring-2 ring-[#D6336C]/30'
                              : 'border-[#CBD5E1]'
                          }`}
                        />
                      ))}
                    </div>
                    <label className="inline-flex items-center gap-1 font-mono text-[10.5px] text-[#4B5563]">
                      <input
                        type="color"
                        aria-label="Custom outline color"
                        value={settings.outlineColor}
                        onChange={(e) => {
                          if (settings.outlineWidth === 0) updateSetting('outlineWidth', 2);
                          updateSetting('outlineColor', e.target.value.toUpperCase());
                        }}
                        className="h-5 w-6 cursor-pointer rounded border border-[#D0D5DD] bg-white"
                      />
                      <span>{settings.outlineColor}</span>
                    </label>
                  </div>

                  <div className="border-t border-[#EAE3E7] pt-2.5">
                    <span className="block text-[11px] text-[#374151]">Drop shadow</span>
                    <div className="mt-1.5 grid grid-cols-4 gap-1">
                      {SHADOW_PRESETS.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => updateSetting('shadowPreset', p.id)}
                          className={`rounded-md border py-1 text-[10.5px] font-medium transition-colors ${
                            settings.shadowPreset === p.id
                              ? 'border-[#D6336C] bg-[#FDEEF3] text-[#9D174D]'
                              : 'border-[#E8E1E5] bg-white text-[#4B5563] hover:bg-[#F9FAFB]'
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* 3. Hue & Tone Recolor (spans both columns cleanly) */}
              <div className="rounded-xl border border-[#E8E1E5] bg-[#FAF7F8] p-3.5 sm:col-span-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#161115]">
                    <Palette className="h-3.5 w-3.5 text-[#D6336C]" />
                    Hue & tone recolor
                  </div>
                  {(settings.hueShift !== 0 ||
                    settings.saturation !== 0 ||
                    settings.brightness !== 0) && (
                    <button
                      type="button"
                      onClick={() =>
                        setSettings((prev) => ({
                          ...prev,
                          hueShift: 0,
                          saturation: 0,
                          brightness: 0,
                        }))
                      }
                      className="text-[10.5px] font-medium text-[#9D174D] hover:underline"
                    >
                      Reset tone
                    </button>
                  )}
                </div>

                <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="hue-shift-slider"
                      className="flex items-center justify-between text-[11px] text-[#374151]"
                    >
                      <span>Hue</span>
                      <span className="font-mono tabular-nums text-[#D6336C]">
                        {settings.hueShift > 0 ? `+${settings.hueShift}°` : `${settings.hueShift}°`}
                      </span>
                    </label>
                    <input
                      id="hue-shift-slider"
                      type="range"
                      min={-180}
                      max={180}
                      step={5}
                      value={settings.hueShift}
                      onChange={(e) => updateSetting('hueShift', Number(e.target.value))}
                      className="mt-1 h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-[#E8E1E5] accent-[#D6336C]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="sat-shift-slider"
                      className="flex items-center justify-between text-[11px] text-[#374151]"
                    >
                      <span>Saturation</span>
                      <span className="font-mono tabular-nums text-[#D6336C]">
                        {settings.saturation > 0
                          ? `+${settings.saturation}%`
                          : `${settings.saturation}%`}
                      </span>
                    </label>
                    <input
                      id="sat-shift-slider"
                      type="range"
                      min={-100}
                      max={100}
                      step={5}
                      value={settings.saturation}
                      onChange={(e) => updateSetting('saturation', Number(e.target.value))}
                      className="mt-1 h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-[#E8E1E5] accent-[#D6336C]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="bright-shift-slider"
                      className="flex items-center justify-between text-[11px] text-[#374151]"
                    >
                      <span>Brightness</span>
                      <span className="font-mono tabular-nums text-[#D6336C]">
                        {settings.brightness > 0
                          ? `+${settings.brightness}%`
                          : `${settings.brightness}%`}
                      </span>
                    </label>
                    <input
                      id="bright-shift-slider"
                      type="range"
                      min={-40}
                      max={40}
                      step={2}
                      value={settings.brightness}
                      onChange={(e) => updateSetting('brightness', Number(e.target.value))}
                      className="mt-1 h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-[#E8E1E5] accent-[#D6336C]"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Apply bar */}
          <div className="mt-4 flex flex-col justify-between gap-3 border-t border-[#F0E9ED] pt-3.5 sm:flex-row sm:items-center">
            <div className="flex flex-wrap items-center gap-3 text-[11.5px] text-[#4B5563]">
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={redetectHotspot}
                  onChange={(e) => setRedetectHotspot(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-[#D6336C]"
                />
                Re-detect hotspot after apply
              </label>

              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={applyToAniFrames}
                  onChange={(e) => setApplyToAniFrames(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-[#D6336C]"
                />
                Include .ani frames
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!hasChanges || applyBusy !== null}
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E8E1E5] bg-white px-3 py-1.5 text-xs font-medium text-[#4B5563] hover:bg-[#F9FAFB] disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>

              <button
                type="button"
                disabled={!hasChanges || applyBusy !== null}
                onClick={handleApplyAll12}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#F4C6D7] bg-[#FDEEF3] px-3 py-1.5 text-xs font-semibold text-[#9D174D] transition-colors hover:bg-[#F9DCE6] disabled:opacity-50"
              >
                {applyBusy === 'all' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                )}
                Apply to all 12 states
              </button>

              <button
                type="button"
                disabled={!hasChanges || applyBusy !== null}
                onClick={handleApplyCurrent}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#D6336C] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#BE185D] disabled:opacity-50"
              >
                {applyBusy === 'single' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Check className="h-3.5 w-3.5" />
                )}
                Apply to {stateDef.shortLabel}
              </button>
            </div>
          </div>

          {statusNotice && (
            <div
              role="status"
              aria-live="polite"
              className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F4C6D7] bg-[#FDEEF3] px-3.5 py-2 text-xs text-[#9D174D]"
            >
              <span className="font-medium">{statusNotice}</span>
              <button
                type="button"
                onClick={() => onOpenDesktopBench(selectedStateId)}
                className="inline-flex items-center gap-1 font-semibold underline-offset-2 hover:underline"
              >
                <Target className="h-3.5 w-3.5" />
                Verify on Desktop Bench →
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
