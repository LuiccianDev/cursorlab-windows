import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileCode2,
  Loader2,
  Package,
  Upload,
} from 'lucide-react';
import {
  CURSOR_STATES,
  CursorFormat,
  CursorHotspot,
  CursorStateId,
  SPRITE_SIZE,
  getCursorSpriteUrl,
} from '../data/cursorStates';
import { encodeCurFramesToAni } from '../utils/aniEncoder';
import {
  encodePngToCur,
  generateInstallBat,
  generateInstallPs1,
  generateReadmeTxt,
  generateUninstallBat,
  generateUninstallPs1,
  generateWindowsInf,
  sanitizePackName,
} from '../utils/cursorExport';
import {
  CursorPack,
  PACK_BACKUP_FILENAME,
  StateAnimationConfig,
  parsePackBackup,
  serializePackBackup,
} from '../utils/packStorage';
import { getEffectiveHotspot } from '../utils/preferences';
import { buildZipArchive, readZipArchive, scaleHotspot } from '../utils/zipBuilder';
import {
  POSTER_FILENAME,
  PosterTheme,
  renderPackPosterPngBytes,
} from '../utils/posterGenerator';
import { CursorSprite } from './CursorSprite';
import { PackPosterCard } from './PackPosterCard';
import { WindowsInstallWizard } from './WindowsInstallWizard';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

async function dataUrlToPngBytes(
  dataUrl: string,
  exportSize: number,
): Promise<Uint8Array> {
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Could not load custom image'));
    img.src = dataUrl;
  });

  const canvas = document.createElement('canvas');
  canvas.width = exportSize;
  canvas.height = exportSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas context unavailable');

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const scale = Math.min(exportSize / img.width, exportSize / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, (exportSize - dw) / 2, (exportSize - dh) / 2, dw, dh);

  const pngBlob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/png'),
  );
  if (!pngBlob) throw new Error('Could not encode PNG');
  return new Uint8Array(await pngBlob.arrayBuffer());
}

const EXPORT_SIZES = [32, 48, 64, 96, 128, 256] as const;

type PreviewFileId =
  | 'Install.inf'
  | 'Install.bat'
  | 'Install.ps1'
  | 'Uninstall.bat'
  | 'Uninstall.ps1'
  | 'README.txt';

const PREVIEW_TABS: PreviewFileId[] = [
  'Install.inf',
  'Install.bat',
  'Install.ps1',
  'Uninstall.bat',
  'Uninstall.ps1',
  'README.txt',
];

interface InfGeneratorProps {
  embedded?: boolean;
  activePack?: CursorPack;
  onPackNameChange?: (name: string) => void;
  onImportPack?: (pack: CursorPack) => void;
  customSprites?: Partial<Record<CursorStateId, string>>;
  customHotspots?: Partial<Record<CursorStateId, CursorHotspot>>;
  animations?: Partial<Record<CursorStateId, StateAnimationConfig>>;
  onExportSuccess?: () => void;
}

export const InfGenerator: React.FC<InfGeneratorProps> = ({
  embedded = false,
  activePack,
  onPackNameChange,
  onImportPack,
  customSprites = {},
  customHotspots = {},
  animations = {},
  onExportSuccess,
}) => {
  const [localPackName, setLocalPackName] = useState('MyCursorPack');
  const packName = activePack?.name ?? localPackName;
  const setPackName = (val: string) => {
    if (onPackNameChange) onPackNameChange(val);
    else setLocalPackName(val);
  };

  const [exportSize, setExportSize] = useState<number>(64);
  const [activePreviewFile, setActivePreviewFile] = useState<PreviewFileId>('Install.inf');
  const [copied, setCopied] = useState(false);
  const [selectedExportId, setSelectedExportId] = useState<CursorStateId>('normal');
  const [exportStatus, setExportStatus] = useState<string>('');
  const [zipProgress, setZipProgress] = useState<number | null>(null);
  const [posterTheme, setPosterTheme] = useState<PosterTheme>('split');
  const [posterShowHotspots, setPosterShowHotspots] = useState(false);
  const [includePosterInZip, setIncludePosterInZip] = useState(true);

  const importInputRef = useRef<HTMLInputElement>(null);

  // Derive real export formats directly from whether each state has an active .ani sequence
  const effectiveFormats = useMemo(() => {
    const out = {} as Record<CursorStateId, CursorFormat>;
    for (const st of CURSOR_STATES) {
      const anim = animations[st.id];
      out[st.id] = anim && anim.enabled && anim.frames.length >= 2 ? 'ani' : 'cur';
    }
    return out;
  }, [animations]);

  const animatedStateLabels = useMemo(
    () =>
      CURSOR_STATES.filter((st) => effectiveFormats[st.id] === 'ani').map(
        (st) => `${st.fileBase}.ani (${animations[st.id]?.fps ?? 8} FPS)`,
      ),
    [effectiveFormats, animations],
  );

  const infContent = useMemo(
    () => generateWindowsInf({ packName, formats: effectiveFormats }),
    [packName, effectiveFormats],
  );

  const installBatContent = useMemo(
    () => generateInstallBat(packName),
    [packName],
  );

  const installPs1Content = useMemo(
    () => generateInstallPs1({ packName, formats: effectiveFormats }),
    [packName, effectiveFormats],
  );

  const uninstallBatContent = useMemo(
    () => generateUninstallBat(packName),
    [packName],
  );

  const uninstallPs1Content = useMemo(
    () => generateUninstallPs1(packName),
    [packName],
  );

  const readmeContent = useMemo(
    () => generateReadmeTxt(packName, exportSize, animatedStateLabels),
    [packName, exportSize, animatedStateLabels],
  );

  const previewContentMap: Record<PreviewFileId, string> = {
    'Install.inf': infContent,
    'Install.bat': installBatContent,
    'Install.ps1': installPs1Content,
    'Uninstall.bat': uninstallBatContent,
    'Uninstall.ps1': uninstallPs1Content,
    'README.txt': readmeContent,
  };

  const activePreviewContent = previewContentMap[activePreviewFile];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activePreviewContent);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadPreviewFile = () => {
    const blob = new Blob([activePreviewContent], { type: 'text/plain;charset=utf-8' });
    triggerDownload(blob, activePreviewFile);
    onExportSuccess?.();
  };

  const handleDownloadSingle = async () => {
    const stateDef = CURSOR_STATES.find((s) => s.id === selectedExportId);
    if (!stateDef) return;
    const anim = animations[selectedExportId];
    const isAni = Boolean(anim && anim.enabled && anim.frames.length >= 2);
    const hotspot = scaleHotspot(
      getEffectiveHotspot(selectedExportId, customHotspots),
      SPRITE_SIZE,
      exportSize,
    );

    try {
      if (isAni && anim) {
        const curFrames: Uint8Array[] = [];
        for (const frameUrl of anim.frames) {
          const pngBytes = await dataUrlToPngBytes(frameUrl, exportSize);
          curFrames.push(
            encodePngToCur(pngBytes, exportSize, exportSize, hotspot.x, hotspot.y),
          );
        }
        const aniBytes = encodeCurFramesToAni(curFrames, { fps: anim.fps });
        const buf = new ArrayBuffer(aniBytes.byteLength);
        new Uint8Array(buf).set(aniBytes);
        triggerDownload(
          new Blob([buf], { type: 'application/octet-stream' }),
          `${stateDef.fileBase}.ani`,
        );
        setExportStatus(
          `Downloaded ${stateDef.fileBase}.ani (${curFrames.length} frames, ${anim.fps} FPS)`,
        );
      } else {
        const spriteSrc = customSprites[selectedExportId] || getCursorSpriteUrl(selectedExportId);
        const pngBytes = await dataUrlToPngBytes(spriteSrc, exportSize);
        const curBytes = encodePngToCur(
          pngBytes,
          exportSize,
          exportSize,
          hotspot.x,
          hotspot.y,
        );
        const curBuffer = new ArrayBuffer(curBytes.byteLength);
        new Uint8Array(curBuffer).set(curBytes);
        triggerDownload(
          new Blob([curBuffer], { type: 'application/octet-stream' }),
          `${stateDef.fileBase}.cur`,
        );
        setExportStatus(
          `Downloaded ${stateDef.fileBase}.cur (${exportSize}×${exportSize}, hotspot ${hotspot.x},${hotspot.y})`,
        );
      }
      onExportSuccess?.();
    } catch {
      setExportStatus('Could not generate the file in this browser.');
    }
  };

  const handleDownloadZip = async () => {
    const safeName = sanitizePackName(packName);
    setZipProgress(0);
    setExportStatus('');

    try {
      const encoder = new TextEncoder();
      const entries: { name: string; data: Uint8Array }[] = [];

      for (let i = 0; i < CURSOR_STATES.length; i++) {
        const st = CURSOR_STATES[i];
        const anim = animations[st.id];
        const isAni = Boolean(anim && anim.enabled && anim.frames.length >= 2);
        const hotspot = scaleHotspot(
          getEffectiveHotspot(st.id, customHotspots),
          SPRITE_SIZE,
          exportSize,
        );

        if (isAni && anim) {
          const curFrames: Uint8Array[] = [];
          for (const frameUrl of anim.frames) {
            const pngBytes = await dataUrlToPngBytes(frameUrl, exportSize);
            curFrames.push(
              encodePngToCur(pngBytes, exportSize, exportSize, hotspot.x, hotspot.y),
            );
          }
          const aniBytes = encodeCurFramesToAni(curFrames, { fps: anim.fps });
          entries.push({ name: `${st.fileBase}.ani`, data: aniBytes });
        } else {
          const spriteSrc = customSprites[st.id] || getCursorSpriteUrl(st.id);
          const pngBytes = await dataUrlToPngBytes(spriteSrc, exportSize);
          const curBytes = encodePngToCur(
            pngBytes,
            exportSize,
            exportSize,
            hotspot.x,
            hotspot.y,
          );
          entries.push({ name: `${st.fileBase}.cur`, data: curBytes });
        }

        setZipProgress(Math.round(((i + 1) / CURSOR_STATES.length) * 100));
      }

      entries.push({ name: 'Install.inf', data: encoder.encode(infContent) });
      entries.push({ name: 'Install.bat', data: encoder.encode(installBatContent) });
      entries.push({ name: 'Install.ps1', data: encoder.encode(installPs1Content) });
      entries.push({ name: 'Uninstall.bat', data: encoder.encode(uninstallBatContent) });
      entries.push({ name: 'Uninstall.ps1', data: encoder.encode(uninstallPs1Content) });
      entries.push({
        name: 'README.txt',
        data: encoder.encode(generateReadmeTxt(packName, exportSize, animatedStateLabels)),
      });

      const backupPack: CursorPack = activePack ?? {
        id: 'exported',
        name: safeName,
        updatedAt: Date.now(),
        customSprites,
        customHotspots,
        animations,
      };
      entries.push({
        name: PACK_BACKUP_FILENAME,
        data: encoder.encode(serializePackBackup({ ...backupPack, name: safeName })),
      });

      if (includePosterInZip) {
        try {
          const posterBytes = await renderPackPosterPngBytes({
            packName: safeName,
            exportSize,
            theme: posterTheme,
            showHotspots: posterShowHotspots,
            customSprites,
            customHotspots,
            animations,
          });
          entries.push({ name: POSTER_FILENAME, data: posterBytes });
        } catch {
          // Keep ZIP packaging resilient even if poster rendering fails
        }
      }

      const zipBytes = buildZipArchive(entries);
      const zipBuffer = new ArrayBuffer(zipBytes.byteLength);
      new Uint8Array(zipBuffer).set(zipBytes);
      triggerDownload(
        new Blob([zipBuffer], { type: 'application/zip' }),
        `${safeName}.zip`,
      );

      const aniCount = animatedStateLabels.length;
      const curCount = CURSOR_STATES.length - aniCount;
      setExportStatus(
        `Downloaded ${safeName}.zip (${curCount} .cur, ${aniCount} .ani, installers${
          includePosterInZip ? `, ${POSTER_FILENAME}` : ''
        } & editable backup)`,
      );
      onExportSuccess?.();
    } catch {
      setExportStatus('An error occurred while packaging the .ZIP archive.');
    } finally {
      setZipProgress(null);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onImportPack) return;

    try {
      if (file.name.toLowerCase().endsWith('.zip')) {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const entries = readZipArchive(bytes);
        const backupBytes = entries.get(PACK_BACKUP_FILENAME);
        if (!backupBytes) {
          setExportStatus(
            `This .ZIP does not contain ${PACK_BACKUP_FILENAME}. Upload a CursorLab .ZIP or backup .JSON file.`,
          );
          return;
        }
        const jsonText = new TextDecoder().decode(backupBytes);
        const restored = parsePackBackup(jsonText);
        if (!restored) {
          setExportStatus('The backup file inside this .ZIP is not valid.');
          return;
        }
        onImportPack(restored);
        setExportStatus(`Pack imported successfully: “${restored.name}”`);
        onExportSuccess?.();
      } else {
        const text = await file.text();
        const restored = parsePackBackup(text);
        if (!restored) {
          setExportStatus('Could not read the JSON backup file.');
          return;
        }
        onImportPack(restored);
        setExportStatus(`Pack imported successfully: “${restored.name}”`);
        onExportSuccess?.();
      }
    } catch {
      setExportStatus('Failed to import the backup file.');
    }
  };

  const safeName = sanitizePackName(packName);
  const customCount = Object.keys(customSprites).length;
  const calibratedCount = Object.keys(customHotspots).length;
  const selectedIsAni = effectiveFormats[selectedExportId] === 'ani';

  return (
    <section
      id="generador"
      className={embedded ? 'studio-panel-enter py-1' : 'scroll-mt-20 border-t border-[#E8E1E5] py-16'}
    >
      <input
        ref={importInputRef}
        type="file"
        accept=".zip,.json,application/zip,application/json"
        onChange={handleImportFile}
        className="sr-only"
        aria-label="Import CursorLab .ZIP or .JSON backup"
      />

      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div className="min-w-0 max-w-2xl">
          <p className="text-xs font-medium text-[#D6336C]">
            Ready for Windows 10 / 11
          </p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-[#161115] sm:text-3xl">
            .ZIP, .ANI & One-Click Windows Installer
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">
            Bundles all 12 static (<strong>.cur</strong>) and animated (<strong>.ani</strong>)
            cursors with <span className="font-mono text-[0.92em]">Install.bat</span>,{' '}
            <span className="font-mono text-[0.92em]">Uninstall.bat</span>,{' '}
            <span className="font-mono text-[0.92em]">Install.inf</span>, and an editable
            backup.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 self-start lg:flex-nowrap lg:self-auto">
          {onImportPack && (
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-[#D0D5DD] bg-white px-4 py-2.5 text-xs font-semibold text-[#161115] whitespace-nowrap transition-colors hover:bg-[#F9FAFB]"
            >
              <Upload className="h-4 w-4" />
              Import .ZIP
            </button>
          )}
          <button
            type="button"
            disabled={zipProgress !== null}
            onClick={handleDownloadZip}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#D6336C] px-4 py-2.5 text-xs font-semibold text-white whitespace-nowrap shadow-sm transition-colors hover:bg-[#BE185D] disabled:opacity-70"
          >
            {zipProgress !== null ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Packaging {zipProgress}%...
              </>
            ) : (
              <>
                <Package className="h-4 w-4" />
                Download pack (.ZIP)
              </>
            )}
          </button>
        </div>
      </div>

      {exportStatus && (
        <div
          role="status"
          aria-live="polite"
          className="mt-4 rounded-xl border border-[#F4C6D7] bg-[#FDEEF3] px-4 py-2.5 font-mono text-xs text-[#9D174D]"
        >
          {exportStatus}
        </div>
      )}

      {/* Pack readiness summary strip */}
      <dl className="mt-6 grid grid-cols-2 gap-4 rounded-2xl border border-[#E8E1E5] bg-white px-5 py-4 sm:grid-cols-4">
        <div>
          <dt className="text-[11px] text-[#6B7280]">Cursor states</dt>
          <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#161115]">
            12 / 12 ready
          </dd>
        </div>
        <div>
          <dt className="text-[11px] text-[#6B7280]">Custom sprites</dt>
          <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#161115]">
            {customCount} uploaded
          </dd>
        </div>
        <div>
          <dt className="text-[11px] text-[#6B7280]">Animated (.ani)</dt>
          <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#161115]">
            {animatedStateLabels.length} active
          </dd>
        </div>
        <div>
          <dt className="text-[11px] text-[#6B7280]">Calibrated hotspots</dt>
          <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#161115]">
            {calibratedCount} adjusted
          </dd>
        </div>
      </dl>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Settings & single file export */}
        <div className="flex flex-col gap-5 rounded-2xl border border-[#E8E1E5] bg-white p-5 lg:col-span-5">
          <div>
            <label
              htmlFor="pack-name-input"
              className="block text-xs font-semibold text-[#161115]"
            >
              Windows pack name
            </label>
            <input
              id="pack-name-input"
              type="text"
              value={packName}
              onChange={(e) => setPackName(e.target.value)}
              placeholder="e.g. MyCursorPack"
              className="mt-1.5 w-full rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-sm text-[#161115] focus:border-[#D6336C] focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-[#6B7280]">
              Install path:{' '}
              <span className="font-mono">%LOCALAPPDATA%\CursorLab\Cursors\{safeName}</span>
              {customCount > 0 ? ` · ${customCount} custom` : ''}
              {animatedStateLabels.length > 0 ? ` · ${animatedStateLabels.length} .ani` : ''}
            </p>
          </div>

          <div className="border-t border-[#F1ECEF] pt-4">
            <span className="block text-xs font-semibold text-[#161115]">
              Export resolution
            </span>
            <div className="mt-2 grid grid-cols-3 gap-1.5 sm:grid-cols-6">
              {EXPORT_SIZES.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setExportSize(sz)}
                  className={`rounded-lg border px-2 py-1.5 font-mono text-xs font-medium tabular-nums transition-colors ${
                    exportSize === sz
                      ? 'border-[#D6336C] bg-[#D6336C] text-white'
                      : 'border-[#E8E1E5] bg-white text-[#374151] hover:bg-[#F9FAFB]'
                  }`}
                >
                  {sz}px
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-[#F1ECEF] pt-4">
            <p className="mb-2 text-xs font-semibold text-[#161115]">
              Format per state in .ZIP
            </p>
            <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
              {CURSOR_STATES.map((st) => {
                const fmt = effectiveFormats[st.id];
                const anim = animations[st.id];
                return (
                  <div
                    key={st.id}
                    className="flex items-center justify-between rounded-lg bg-[#F8F9FB] px-2.5 py-1.5 text-xs"
                  >
                    <span className="truncate font-medium text-[#374151]">
                      {st.order}. {st.labelEs}
                    </span>
                    <span
                      className={`shrink-0 rounded px-2 py-0.5 font-mono text-[10px] font-medium ${
                        fmt === 'ani'
                          ? 'bg-[#D6336C] text-white'
                          : 'border border-[#E8E1E5] bg-white text-[#4B5563]'
                      }`}
                    >
                      {fmt === 'ani' ? `.ani (${anim?.frames.length}f)` : '.cur'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="border-t border-[#F1ECEF] pt-4">
            <label
              htmlFor="export-cur-select"
              className="block text-xs font-semibold text-[#161115]"
            >
              Download single state ({exportSize}×{exportSize})
            </label>
            <div className="mt-2 flex items-center gap-2">
              <div className="hotspot-grid-bg flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#E8E1E5]">
                <CursorSprite
                  state={selectedExportId}
                  mode="mascot"
                  size={38}
                  customSrc={
                    selectedIsAni
                      ? animations[selectedExportId]?.frames[0]
                      : customSprites[selectedExportId]
                  }
                />
              </div>
              <select
                id="export-cur-select"
                value={selectedExportId}
                onChange={(e) => setSelectedExportId(e.target.value as CursorStateId)}
                className="min-w-0 flex-1 rounded-lg border border-[#D0D5DD] bg-white px-2.5 py-2 text-xs text-[#161115] focus:border-[#D6336C] focus:outline-none"
              >
                {CURSOR_STATES.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.order}. {st.labelEs} ({effectiveFormats[st.id].toUpperCase()})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleDownloadSingle}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#E8E1E5] bg-white px-3 py-2 text-xs font-medium text-[#161115] whitespace-nowrap transition-colors hover:bg-[#F9FAFB]"
              >
                <Download className="h-3.5 w-3.5" />
                {selectedIsAni ? '.ANI' : '.CUR'}
              </button>
            </div>
          </div>
        </div>

        {/* Right: Tabbed installer script preview */}
        <div className="flex flex-col overflow-hidden rounded-2xl border border-[#232428] bg-[#171115] lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-3 py-2 sm:flex-nowrap">
            <div
              role="tablist"
              aria-label="Preview generated installer scripts"
              className="flex min-w-0 items-center gap-0.5 overflow-x-auto"
            >
              {PREVIEW_TABS.map((file) => {
                const active = activePreviewFile === file;
                return (
                  <button
                    key={file}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setActivePreviewFile(file);
                      setCopied(false);
                    }}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1.5 font-mono text-[11px] font-medium whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-white/14 text-white'
                        : 'text-white/55 hover:bg-white/8 hover:text-white/85'
                    }`}
                  >
                    {active && <FileCode2 className="h-3 w-3 shrink-0 text-[#FBCFE8]" />}
                    {file}
                  </button>
                );
              })}
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-medium whitespace-nowrap text-white transition-colors hover:bg-white/10"
              >
                {copied ? (
                  <Check className="h-3 w-3 text-[#86EFAC]" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={handleDownloadPreviewFile}
                className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-medium whitespace-nowrap text-white transition-colors hover:bg-white/18"
              >
                <Download className="h-3 w-3" />
                Save
              </button>
            </div>
          </div>

          <pre className="max-h-[460px] flex-1 overflow-auto p-4 font-mono text-[11.5px] leading-relaxed whitespace-pre-wrap break-all text-[#E4E7F5]">
            <code>{activePreviewContent}</code>
          </pre>
        </div>
      </div>

      <PackPosterCard
        packName={packName}
        exportSize={exportSize}
        customSprites={customSprites}
        customHotspots={customHotspots}
        animations={animations}
        posterTheme={posterTheme}
        onPosterThemeChange={setPosterTheme}
        showHotspots={posterShowHotspots}
        onToggleShowHotspots={setPosterShowHotspots}
        includeInZip={includePosterInZip}
        onToggleIncludeInZip={setIncludePosterInZip}
        onDownloadComplete={(filename) => {
          setExportStatus(`Downloaded ${filename} (1200×820 showcase poster)`);
          onExportSuccess?.();
        }}
      />

      <WindowsInstallWizard packName={safeName} />
    </section>
  );
};
