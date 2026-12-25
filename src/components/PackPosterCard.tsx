import React, { useEffect, useState } from 'react';
import { Crosshair, Download, Image as ImageIcon, Loader2 } from 'lucide-react';
import { CursorHotspot, CursorStateId } from '../data/cursorStates';
import { sanitizePackName } from '../utils/cursorExport';
import { StateAnimationConfig } from '../utils/packStorage';
import {
  POSTER_FILENAME,
  PosterTheme,
  renderPackPosterDataUrl,
  renderPackPosterPngBytes,
} from '../utils/posterGenerator';

interface PackPosterCardProps {
  packName: string;
  exportSize: number;
  customSprites: Partial<Record<CursorStateId, string>>;
  customHotspots: Partial<Record<CursorStateId, CursorHotspot>>;
  animations: Partial<Record<CursorStateId, StateAnimationConfig>>;
  posterTheme: PosterTheme;
  onPosterThemeChange: (theme: PosterTheme) => void;
  showHotspots: boolean;
  onToggleShowHotspots: (show: boolean) => void;
  includeInZip: boolean;
  onToggleIncludeInZip: (include: boolean) => void;
  onDownloadComplete?: (filename: string) => void;
}

const POSTER_THEMES: { id: PosterTheme; label: string }[] = [
  { id: 'split', label: 'Split Contrast' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
];

export const PackPosterCard: React.FC<PackPosterCardProps> = ({
  packName,
  exportSize,
  customSprites,
  customHotspots,
  animations,
  posterTheme,
  onPosterThemeChange,
  showHotspots,
  onToggleShowHotspots,
  includeInZip,
  onToggleIncludeInZip,
  onDownloadComplete,
}) => {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setRendering(true);
    const timer = window.setTimeout(() => {
      renderPackPosterDataUrl({
        packName,
        exportSize,
        theme: posterTheme,
        showHotspots,
        customSprites,
        customHotspots,
        animations,
      })
        .then((url) => {
          if (!cancelled) setPreviewUrl(url);
        })
        .catch(() => {
          if (!cancelled) setPreviewUrl(null);
        })
        .finally(() => {
          if (!cancelled) setRendering(false);
        });
    }, 120);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    packName,
    exportSize,
    posterTheme,
    showHotspots,
    customSprites,
    customHotspots,
    animations,
  ]);

  const handleDownloadPoster = async () => {
    setDownloading(true);
    try {
      const pngBytes = await renderPackPosterPngBytes({
        packName,
        exportSize,
        theme: posterTheme,
        showHotspots,
        customSprites,
        customHotspots,
        animations,
      });
      const buf = new ArrayBuffer(pngBytes.byteLength);
      new Uint8Array(buf).set(pngBytes);
      const blob = new Blob([buf], { type: 'image/png' });
      const filename = `${sanitizePackName(packName)}-poster.png`;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      onDownloadComplete?.(filename);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="mt-6 rounded-2xl border border-[#E8E1E5] bg-white p-5"
      data-testid="pack-poster-card"
    >
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex items-start gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FDEEF3] text-[#D6336C]">
            <ImageIcon className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[#161115]">
              12-Cursor Preview Poster (.PNG)
            </h3>
            <p className="mt-0.5 text-xs text-[#6B7280]">
              Export a clean 1200×820 showcase sheet of all 12 cursors to share your pack or inspect contrast on light and dark backgrounds.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={downloading}
          onClick={handleDownloadPoster}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 self-start rounded-xl bg-[#D6336C] px-4 py-2 text-xs font-semibold whitespace-nowrap text-white shadow-xs transition-colors hover:bg-[#BE185D] disabled:opacity-60 sm:self-auto"
        >
          {downloading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Exporting...
            </>
          ) : (
            <>
              <Download className="h-3.5 w-3.5" />
              Download Poster (.PNG)
            </>
          )}
        </button>
      </div>

      {/* Controls row */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#F0E9ED] bg-[#FAF7F8] px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold text-[#4B5563]">Theme</span>
          <div className="flex items-center gap-1 rounded-lg bg-white p-0.5 border border-[#E8E1E5]">
            {POSTER_THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onPosterThemeChange(t.id)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  posterTheme === t.id
                    ? 'bg-[#D6336C] text-white'
                    : 'text-[#4B5563] hover:text-[#161115]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-[11.5px] text-[#374151]">
          <label className="inline-flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={showHotspots}
              onChange={(e) => onToggleShowHotspots(e.target.checked)}
              className="h-3.5 w-3.5 rounded accent-[#D6336C]"
            />
            <Crosshair className="h-3.5 w-3.5 text-[#D6336C]" />
            Show hotspots
          </label>

          <label className="inline-flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={includeInZip}
              onChange={(e) => onToggleIncludeInZip(e.target.checked)}
              className="h-3.5 w-3.5 rounded accent-[#D6336C]"
            />
            Bundle <span className="font-mono text-[11px]">{POSTER_FILENAME}</span> in .ZIP
          </label>
        </div>
      </div>

      {/* Live preview frame */}
      <div className="relative mt-4 overflow-hidden rounded-xl border border-[#E8E1E5] bg-[#F7F4F6]">
        {previewUrl ? (
          <img
            src={previewUrl}
            alt={`Preview poster for ${packName}`}
            className="block w-full h-auto"
          />
        ) : (
          <div className="flex h-48 items-center justify-center text-xs text-[#6B7280]">
            Rendering 12-cursor poster preview...
          </div>
        )}
        {rendering && (
          <div className="pointer-events-none absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-lg border border-[#E8E1E5] bg-white/92 px-2.5 py-1 text-[11px] font-medium text-[#374151] shadow-xs">
            <Loader2 className="h-3 w-3 animate-spin text-[#D6336C]" />
            Updating preview
          </div>
        )}
      </div>
    </div>
  );
};
