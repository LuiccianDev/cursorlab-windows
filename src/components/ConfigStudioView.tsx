import React from 'react';
import {
  ArrowLeft,
  BookOpen,
  Crosshair,
  FileCode2,
  FolderPlus,
  Grid2x2,
  Play,
  SlidersHorizontal,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  CursorHotspot,
  CursorStateId,
  getCursorStateById,
} from '../data/cursorStates';
import { WALLPAPERS, WallpaperId } from '../data/wallpapers';
import { CursorPack, StateAnimationConfig } from '../utils/packStorage';
import { getEffectiveHotspot } from '../utils/preferences';
import { CursorRenderMode, CursorSprite } from './CursorSprite';
import { StateCatalogGrid } from './StateCatalogGrid';
import { HotspotEditorPanel } from './HotspotEditorPanel';
import { ImportToolTab } from './BulkAndSheetTools';
import { TechGuideSection } from './TechGuideSection';
import { InfGenerator } from './InfGenerator';
import { ConfigTabId } from './WindowsDesktopView';

interface ConfigStudioViewProps {
  activeTab: ConfigTabId;
  onTabChange: (tab: ConfigTabId) => void;
  onBackToDesktop: () => void;
  onStartTourOnDesktop: () => void;
  activeStateId: CursorStateId;
  lockedStateId: CursorStateId | null;
  onSelectStateForDesktop: (id: CursorStateId) => void;
  renderMode: CursorRenderMode;
  onRenderModeChange: (mode: CursorRenderMode) => void;
  cursorScale: number;
  onCursorScaleChange: (scale: number) => void;
  frameMs: number;
  onFrameMsChange: (ms: number) => void;
  showHotspot: boolean;
  onToggleHotspot: () => void;
  widgetCollapsed: boolean;
  onWidgetCollapsedChange: (collapsed: boolean) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  wallpaperId: WallpaperId;
  onWallpaperChange: (id: WallpaperId) => void;
  customWallpaperUrl?: string;
  onUploadWallpaper: (dataUrl: string) => void;
  onClearWallpaper: () => void;
  packs: CursorPack[];
  activePack: CursorPack;
  onSwitchPack: (id: string) => void;
  onCreatePack: () => void;
  onDeletePack: (id: string) => void;
  onRenamePack: (name: string) => void;
  onImportPack: (pack: CursorPack) => void;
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
  onOpenDesktopBench: (focusStateId?: CursorStateId) => void;
  initialImportTool?: ImportToolTab | null;
  onExportSuccess: () => void;
  frame: number;
}

const NAV_ITEMS: {
  id: ConfigTabId;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'estados', label: '12 States', description: 'Interactions & Win32 map', icon: Grid2x2 },
  { id: 'hotspot', label: 'Sprites & Hotspot', description: 'Images, .ani & click point', icon: Crosshair },
  { id: 'apariencia', label: 'Pointer & Wallpapers', description: 'Size, speed & backdrop', icon: SlidersHorizontal },
  { id: 'guia', label: 'How It Works', description: 'Windows pipeline & video', icon: BookOpen },
  { id: 'generador', label: 'Export & Install', description: '.ZIP pack & setup wizard', icon: FileCode2 },
];

export const ConfigStudioView: React.FC<ConfigStudioViewProps> = ({
  activeTab,
  onTabChange,
  onBackToDesktop,
  onStartTourOnDesktop,
  activeStateId,
  lockedStateId,
  onSelectStateForDesktop,
  renderMode,
  onRenderModeChange,
  cursorScale,
  onCursorScaleChange,
  frameMs,
  onFrameMsChange,
  showHotspot,
  onToggleHotspot,
  widgetCollapsed,
  onWidgetCollapsedChange,
  soundEnabled,
  onToggleSound,
  wallpaperId,
  onWallpaperChange,
  customWallpaperUrl,
  onUploadWallpaper,
  onClearWallpaper,
  packs,
  activePack,
  onSwitchPack,
  onCreatePack,
  onDeletePack,
  onRenamePack,
  onImportPack,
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
  onOpenDesktopBench,
  initialImportTool,
  onExportSuccess,
  frame,
}) => {
  const activeState = getCursorStateById(activeStateId);
  const activeHotspot = getEffectiveHotspot(activeStateId, customHotspots);
  const currentTabMeta = NAV_ITEMS.find((t) => t.id === activeTab) ?? NAV_ITEMS[0];
  const wpInputRef = React.useRef<HTMLInputElement>(null);
  const [editingStateId, setEditingStateId] = React.useState<CursorStateId>(activeStateId);

  const customSpriteCount = Object.keys(customSprites).length;
  const animatedCount = Object.values(animations).filter(
    (a) => a && a.enabled && a.frames.length >= 2,
  ).length;
  const customHotspotCount = Object.keys(customHotspots).length;

  const handleEditStateFromCatalog = (id: CursorStateId) => {
    setEditingStateId(id);
    onTabChange('hotspot');
  };

  const handleWallpaperUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'].includes(file.type)) return;
    if (file.size > 2_000_000) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') onUploadWallpaper(reader.result);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="flex min-h-dvh w-full bg-[#F7F5F6] text-[#161115]">
      {/* Desktop Sidebar (256px) */}
      <aside className="hidden w-[256px] shrink-0 flex-col border-r border-[#E8E1E5] bg-white lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-[#F1ECEF] px-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#D6336C] text-white">
            <SlidersHorizontal className="h-4 w-4" />
          </div>
          <span className="text-sm font-bold tracking-tight whitespace-nowrap text-[#161115]">
            CursorLab Config
          </span>
        </div>

        {/* Active pack switcher */}
        <div className="border-b border-[#F1ECEF] px-4 py-3.5">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-medium text-[#6B7280]">
              Active pack ({packs.length})
            </span>
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={onCreatePack}
                title="Create new pack"
                aria-label="Create new pack"
                className="rounded p-1 text-[#D6336C] transition-colors hover:bg-[#FDEEF3]"
              >
                <FolderPlus className="h-3.5 w-3.5" />
              </button>
              {packs.length > 1 && (
                <button
                  type="button"
                  onClick={() => onDeletePack(activePack.id)}
                  title="Delete active pack"
                  aria-label="Delete active pack"
                  className="rounded p-1 text-[#B42318] transition-colors hover:bg-[#FEF3F2]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
          <select
            aria-label="Switch cursor pack"
            value={activePack.id}
            onChange={(e) => onSwitchPack(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-[#E8E1E5] bg-[#F8F9FB] px-2.5 py-1.5 text-xs font-medium text-[#161115] focus:border-[#D6336C] focus:outline-none"
          >
            {packs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <p className="mt-2 font-mono text-[10.5px] tabular-nums text-[#6B7280]">
            {customSpriteCount} custom · {animatedCount} .ani · {customHotspotCount} tuned
          </p>
        </div>

        <nav aria-label="Configuration sections" className="flex flex-1 flex-col gap-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                  active
                    ? 'bg-[#FDEEF3] text-[#9D174D]'
                    : 'text-[#4B5563] hover:bg-[#F7F5F6] hover:text-[#161115]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold">{item.label}</p>
                  <p className="truncate text-[11px] opacity-75">{item.description}</p>
                </div>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[#F1ECEF] p-3">
          <button
            type="button"
            onClick={onStartTourOnDesktop}
            className="mb-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#E8E1E5] bg-white px-3 py-2 text-xs font-medium text-[#374151] transition-colors hover:bg-[#F9FAFB]"
          >
            <Play className="h-3.5 w-3.5" />
            Run demo tour
          </button>
          <button
            type="button"
            onClick={onBackToDesktop}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#161115] px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-[#27303F]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to desktop
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#E8E1E5] bg-[#F7F5F6]/92 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2 text-sm">
            <span className="hidden text-[#6B7280] sm:inline">CursorLab Config</span>
            <span aria-hidden="true" className="hidden text-[#D8CAD2] sm:inline">/</span>
            <span className="truncate font-semibold text-[#161115]">
              {currentTabMeta.label}
            </span>
            <span aria-hidden="true" className="hidden text-[#D8CAD2] md:inline">·</span>
            <span className="hidden truncate font-mono text-xs text-[#6B7280] md:inline">
              {activePack.name}
            </span>
          </div>

          <button
            type="button"
            onClick={onBackToDesktop}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#161115] px-3.5 py-2 text-xs font-medium whitespace-nowrap text-white transition-colors hover:bg-[#27303F]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to desktop
          </button>
        </header>

        {/* Mobile/Tablet horizontal tab bar */}
        <div
          role="tablist"
          aria-label="Configuration tabs"
          className="flex items-center gap-1 overflow-x-auto border-b border-[#E8E1E5] bg-white px-4 py-2 lg:hidden"
        >
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={activeTab === item.id}
              onClick={() => onTabChange(item.id)}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                activeTab === item.id
                  ? 'bg-[#D6336C] text-white'
                  : 'text-[#4B5563] hover:bg-[#F3F4F6]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Active panel */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {activeTab === 'estados' && (
            <StateCatalogGrid
              lockedStateId={lockedStateId}
              selectedStateId={editingStateId}
              onSelectState={onSelectStateForDesktop}
              onEditState={handleEditStateFromCatalog}
              frame={frame}
              customSprites={customSprites}
              customHotspots={customHotspots}
              animations={animations}
              embedded
            />
          )}

          {activeTab === 'hotspot' && (
            <HotspotEditorPanel
              initialStateId={editingStateId}
              initialImportTool={initialImportTool}
              customSprites={customSprites}
              customHotspots={customHotspots}
              animations={animations}
              onUploadSprite={onUploadSprite}
              onBatchUploadSprites={onBatchUploadSprites}
              onClearSprite={onClearSprite}
              onClearAllSprites={onClearAllSprites}
              onHotspotChange={onHotspotChange}
              onHotspotBatchChange={onHotspotBatchChange}
              onResetHotspot={onResetHotspot}
              onAnimationChange={onAnimationChange}
              onTestOnDesktop={onSelectStateForDesktop}
              onOpenDesktopBench={onOpenDesktopBench}
              frame={frame}
            />
          )}

          {activeTab === 'apariencia' && (
            <div className="studio-panel-enter space-y-6">
              <div>
                <p className="text-xs font-medium text-[#D6336C]">
                  Workspace preferences
                </p>
                <h1 className="mt-1 text-2xl font-semibold tracking-tight text-balance text-[#161115] sm:text-3xl">
                  Pointer, audio & wallpapers
                </h1>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#4B5563]">
                  These preferences save automatically in your browser (localStorage) and
                  apply immediately across the full-screen Windows desktop preview.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="flex flex-col gap-5 rounded-2xl border border-[#E8E1E5] bg-white p-6 lg:col-span-6">
                  <div className="flex items-center gap-4 border-b border-[#F1ECEF] pb-5">
                    <div className="hotspot-grid-bg flex h-24 w-24 shrink-0 items-center justify-center rounded-xl border border-[#E8E1E5]">
                      <CursorSprite
                        state={activeState.id}
                        mode={renderMode === 'classic' ? 'classic' : 'mascot'}
                        size={Math.min(82, cursorScale + 12)}
                        frame={frame}
                        customSrc={customSprites[activeState.id]}
                        showHotspot={showHotspot}
                        hotspot={activeHotspot}
                      />
                    </div>
                    <div>
                      <p className="font-mono text-xs tabular-nums text-[#6B7280]">
                        {activeState.registryKey} · Hotspot ({activeHotspot.x}, {activeHotspot.y})
                      </p>
                      <h2 className="mt-0.5 text-base font-semibold text-[#161115]">
                        {activeState.labelEs}
                      </h2>
                      <p className="mt-1 text-xs text-[#4B5563]">
                        Live preview of your active mode and scale.
                      </p>
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-semibold text-[#161115]">
                      Pointer mode
                    </span>
                    <div
                      role="group"
                      aria-label="Select pointer mode"
                      className="mt-2 grid grid-cols-3 gap-1 rounded-lg bg-[#F2F4F7] p-1"
                    >
                      {(
                        [
                          { id: 'mascot', label: 'Character' },
                          { id: 'classic', label: 'Classic' },
                          { id: 'disabled', label: 'Off' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onRenderModeChange(opt.id)}
                          className={`rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                            renderMode === opt.id
                              ? 'bg-white text-[#161115] shadow-xs'
                              : 'text-[#6B7280] hover:text-[#161115]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between">
                      <label htmlFor="studio-scale" className="text-xs font-semibold text-[#161115]">
                        Visual cursor size
                      </label>
                      <span className="font-mono text-xs tabular-nums text-[#6B7280]">
                        {cursorScale} px
                      </span>
                    </div>
                    <input
                      id="studio-scale"
                      type="range"
                      min={36}
                      max={96}
                      step={4}
                      value={cursorScale}
                      onChange={(e) => onCursorScaleChange(Number(e.target.value))}
                      className="mt-2 h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-[#E8E1E5] accent-[#D6336C]"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between">
                      <label htmlFor="studio-fps" className="text-xs font-semibold text-[#161115]">
                        Animation speed (.ani)
                      </label>
                      <span className="font-mono text-xs tabular-nums text-[#6B7280]">
                        {frameMs} ms/frame
                      </span>
                    </div>
                    <input
                      id="studio-fps"
                      type="range"
                      min={100}
                      max={450}
                      step={25}
                      value={frameMs}
                      onChange={(e) => onFrameMsChange(Number(e.target.value))}
                      className="mt-2 h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-[#E8E1E5] accent-[#D6336C]"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <button
                      type="button"
                      onClick={onToggleHotspot}
                      className={`rounded-lg border px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                        showHotspot
                          ? 'border-[#D6336C] bg-[#FDEEF3] text-[#9D174D]'
                          : 'border-[#E8E1E5] bg-white text-[#374151] hover:bg-[#F9FAFB]'
                      }`}
                    >
                      {showHotspot ? 'Hotspot: On' : 'Hotspot: Off'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onWidgetCollapsedChange(!widgetCollapsed)}
                      className={`rounded-lg border px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                        !widgetCollapsed
                          ? 'border-[#D6336C] bg-[#FDEEF3] text-[#9D174D]'
                          : 'border-[#E8E1E5] bg-white text-[#374151] hover:bg-[#F9FAFB]'
                      }`}
                    >
                      {widgetCollapsed ? 'Panel: Hidden' : 'Panel: Visible'}
                    </button>
                    <button
                      type="button"
                      onClick={onToggleSound}
                      className={`rounded-lg border px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                        soundEnabled
                          ? 'border-[#D6336C] bg-[#FDEEF3] text-[#9D174D]'
                          : 'border-[#E8E1E5] bg-white text-[#374151] hover:bg-[#F9FAFB]'
                      }`}
                    >
                      {soundEnabled ? 'Audio: On' : 'Audio: Muted'}
                    </button>
                  </div>

                  <p className="mt-auto border-t border-[#F1ECEF] pt-3.5 text-[11.5px] leading-relaxed text-[#6B7280]">
                    Your packs, custom sprites, and animation frames are stored locally in
                    IndexedDB inside this browser. Export a{' '}
                    <span className="font-mono text-[#161115]">.ZIP</span> anytime for a
                    portable backup.
                  </p>
                </div>

                {/* Wallpaper gallery */}
                <div className="flex flex-col gap-4 rounded-2xl border border-[#E8E1E5] bg-white p-6 lg:col-span-6">
                  <div>
                    <h2 className="text-sm font-semibold text-[#161115]">
                      Desktop wallpaper
                    </h2>
                    <p className="mt-1 text-xs text-[#6B7280]">
                      Pick the backdrop that gives your cursor the best contrast.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {WALLPAPERS.map((wp) => {
                      const isSelected = !customWallpaperUrl && wallpaperId === wp.id;
                      const isFeatured = Boolean(wp.imageUrl);
                      return (
                        <button
                          key={wp.id}
                          type="button"
                          onClick={() => {
                            onClearWallpaper();
                            onWallpaperChange(wp.id);
                          }}
                          className={`group flex flex-col overflow-hidden rounded-xl border text-left transition-all ${
                            isFeatured ? 'sm:col-span-2' : ''
                          } ${
                            isSelected
                              ? 'border-[#D6336C] ring-2 ring-[#D6336C]/25'
                              : 'border-[#E8E1E5] hover:border-[#D8CAD2]'
                          }`}
                        >
                          <div
                            style={{ background: wp.swatchCss }}
                            className={`relative w-full overflow-hidden ${
                              isFeatured ? 'h-32' : 'h-20'
                            }`}
                          >
                            {wp.imageUrl && (
                              <img
                                src={wp.imageUrl}
                                alt={wp.name}
                                className="h-full w-full object-cover object-[center_22%] transition-transform duration-300 group-hover:scale-[1.03]"
                              />
                            )}
                          </div>
                          <div className="p-3">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-[#161115]">
                                {wp.name}
                              </span>
                              {isSelected && (
                                <span className="text-[11px] font-medium text-[#D6336C]">
                                  Active
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-[11px] leading-snug text-[#6B7280]">
                              {wp.description}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Custom wallpaper uploader */}
                  <div className="mt-1 border-t border-[#F1ECEF] pt-4">
                    <input
                      ref={wpInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      onChange={handleWallpaperUpload}
                      className="sr-only"
                      aria-label="Upload custom desktop wallpaper"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-[#161115]">
                          Your own desktop wallpaper
                        </p>
                        <p className="text-[11px] text-[#6B7280]">
                          JPG, PNG, WebP, or SVG (max 2 MB).
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {customWallpaperUrl && (
                          <button
                            type="button"
                            onClick={onClearWallpaper}
                            className="rounded-lg border border-[#E8E1E5] px-2.5 py-1.5 text-xs font-medium text-[#B42318] hover:bg-[#FEF3F2]"
                          >
                            Remove
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => wpInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-medium text-[#161115] hover:bg-[#F9FAFB]"
                        >
                          <Upload className="h-3.5 w-3.5" />
                          {customWallpaperUrl ? 'Change wallpaper' : 'Upload image'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'guia' && (
            <TechGuideSection
              embedded
              onOpenExport={() => onTabChange('generador')}
            />
          )}

          {activeTab === 'generador' && (
            <InfGenerator
              embedded
              activePack={activePack}
              onPackNameChange={onRenamePack}
              onImportPack={onImportPack}
              customSprites={customSprites}
              customHotspots={customHotspots}
              animations={animations}
              onExportSuccess={onExportSuccess}
            />
          )}
        </main>
      </div>
    </div>
  );
};
