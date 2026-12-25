import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CursorHotspot, CursorStateId } from './data/cursorStates';
import {
  CursorPack,
  DEFAULT_PACK_ID,
  StateAnimationConfig,
  createDefaultPack,
  createPackId,
  deletePackFromDb,
  loadActivePackId,
  loadAllPacks,
  saveActivePackId,
  savePackToDb,
} from './utils/packStorage';
import {
  CursorPreferences,
  loadPreferences,
  savePreferences,
} from './utils/preferences';
import { playUiSound } from './utils/soundEffects';
import { ConfigTabId, WindowsDesktopView } from './components/WindowsDesktopView';
import { ConfigStudioView } from './components/ConfigStudioView';
import { ImportToolTab } from './components/BulkAndSheetTools';
import { SessionPhase } from './components/WindowsLockScreen';

type AppView = 'desktop' | 'config';

export default function App() {
  const [view, setView] = useState<AppView>('desktop');
  const [configTab, setConfigTab] = useState<ConfigTabId>('estados');
  const [prefs, setPrefs] = useState<CursorPreferences>(() => loadPreferences());
  const [packs, setPacks] = useState<CursorPack[]>(() => [
    createDefaultPack({
      id: DEFAULT_PACK_ID,
      name: 'MyCursorPack',
      customSprites: prefs.customSprites,
      customHotspots: prefs.customHotspots,
    }),
  ]);
  const [activePackId, setActivePackId] = useState<string>(() => loadActivePackId());
  const [packsHydrated, setPacksHydrated] = useState(false);

  const [detectedState, setDetectedState] = useState<CursorStateId>('normal');
  const [lockedStateId, setLockedStateId] = useState<CursorStateId | null>(null);
  const [frame, setFrame] = useState(0);
  const [tourRequested, setTourRequested] = useState(false);
  const [benchRequested, setBenchRequested] = useState(false);
  const [initialImportTool, setInitialImportTool] = useState<ImportToolTab | null>(null);
  const [sessionPhase, setSessionPhase] = useState<SessionPhase>('locked');

  const activePack = useMemo<CursorPack>(() => {
    return packs.find((p) => p.id === activePackId) ?? packs[0];
  }, [packs, activePackId]);

  const activeStateId: CursorStateId = lockedStateId ?? detectedState;

  // Hydrate multi-pack library from IndexedDB on boot
  useEffect(() => {
    let alive = true;
    loadAllPacks().then((stored) => {
      if (!alive) return;
      if (stored.length > 0) {
        setPacks(stored);
        setActivePackId((prev) =>
          stored.some((p) => p.id === prev) ? prev : stored[0].id,
        );
      } else {
        const seed = createDefaultPack({
          id: DEFAULT_PACK_ID,
          name: 'MyCursorPack',
          customSprites: prefs.customSprites,
          customHotspots: prefs.customHotspots,
        });
        void savePackToDb(seed);
      }
      setPacksHydrated(true);
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Save lightweight preferences (never bloat localStorage with animation frames)
  useEffect(() => {
    savePreferences({
      ...prefs,
      customSprites: {},
      customHotspots: {},
    });
  }, [
    prefs.wallpaperId,
    prefs.renderMode,
    prefs.cursorScale,
    prefs.frameMs,
    prefs.showHotspot,
    prefs.widgetCollapsed,
    prefs.soundEnabled,
    prefs.profileName,
    prefs.profileAvatar,
    prefs.customWallpaperDataUrl,
  ]);

  useEffect(() => {
    if (packsHydrated) saveActivePackId(activePack.id);
  }, [activePack.id, packsHydrated]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (media.matches) return;
    const timer = window.setInterval(() => {
      setFrame((prev) => (prev + 1) % 4);
    }, prefs.frameMs);
    return () => window.clearInterval(timer);
  }, [prefs.frameMs]);

  useEffect(() => {
    if (view !== 'config') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setView('desktop');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [view]);

  const updatePref = useCallback(
    <K extends keyof CursorPreferences>(key: K, value: CursorPreferences[K]) => {
      setPrefs((prev) => ({ ...prev, [key]: value }));
    },
    [],
  );

  const mutateActivePack = useCallback(
    (updater: (pack: CursorPack) => CursorPack) => {
      setPacks((prev) => {
        const idx = prev.findIndex((p) => p.id === activePackId);
        const targetIdx = idx === -1 ? 0 : idx;
        const nextPack = { ...updater(prev[targetIdx]), updatedAt: Date.now() };
        void savePackToDb(nextPack);
        const next = [...prev];
        next[targetIdx] = nextPack;
        return next;
      });
    },
    [activePackId],
  );

  const handleOpenConfig = useCallback(
    (tab: ConfigTabId = 'estados', importTool?: ImportToolTab) => {
      setConfigTab(tab);
      setInitialImportTool(importTool ?? null);
      setView('config');
    },
    [],
  );

  const handleSelectStateForDesktop = useCallback((id: CursorStateId) => {
    setLockedStateId(id);
    setPrefs((prev) =>
      prev.renderMode === 'disabled' ? { ...prev, renderMode: 'mascot' } : prev,
    );
    setView('desktop');
  }, []);

  const handleOpenDesktopBench = useCallback((focusStateId?: CursorStateId) => {
    setLockedStateId(null);
    if (focusStateId) {
      setDetectedState(focusStateId);
    }
    setPrefs((prev) =>
      prev.renderMode === 'disabled' ? { ...prev, renderMode: 'mascot' } : prev,
    );
    setBenchRequested(true);
    setView('desktop');
  }, []);

  const handleStartTourOnDesktop = useCallback(() => {
    setTourRequested(true);
    setView('desktop');
  }, []);

  const handleUploadSprite = useCallback(
    (stateId: CursorStateId, dataUrl: string) => {
      setPrefs((prev) =>
        prev.renderMode === 'disabled' ? { ...prev, renderMode: 'mascot' } : prev,
      );
      mutateActivePack((p) => ({
        ...p,
        customSprites: { ...p.customSprites, [stateId]: dataUrl },
      }));
    },
    [mutateActivePack],
  );

  const handleBatchUploadSprites = useCallback(
    (
      sprites: Partial<Record<CursorStateId, string>>,
      hotspots?: Partial<Record<CursorStateId, CursorHotspot>>,
    ) => {
      setPrefs((prev) =>
        prev.renderMode === 'disabled' ? { ...prev, renderMode: 'mascot' } : prev,
      );
      mutateActivePack((p) => ({
        ...p,
        customSprites: { ...p.customSprites, ...sprites },
        customHotspots: hotspots ? { ...p.customHotspots, ...hotspots } : p.customHotspots,
      }));
      playUiSound('success', prefs.soundEnabled);
    },
    [mutateActivePack, prefs.soundEnabled],
  );

  const handleClearSprite = useCallback(
    (stateId: CursorStateId) => {
      mutateActivePack((p) => {
        const next = { ...p.customSprites };
        delete next[stateId];
        return { ...p, customSprites: next };
      });
    },
    [mutateActivePack],
  );

  const handleClearAllSprites = useCallback(() => {
    mutateActivePack((p) => ({ ...p, customSprites: {} }));
  }, [mutateActivePack]);

  const handleHotspotChange = useCallback(
    (stateId: CursorStateId, hotspot: CursorHotspot) => {
      mutateActivePack((p) => ({
        ...p,
        customHotspots: { ...p.customHotspots, [stateId]: hotspot },
      }));
    },
    [mutateActivePack],
  );

  const handleHotspotBatchChange = useCallback(
    (hotspots: Partial<Record<CursorStateId, CursorHotspot>>) => {
      mutateActivePack((p) => ({
        ...p,
        customHotspots: { ...p.customHotspots, ...hotspots },
      }));
    },
    [mutateActivePack],
  );

  const handleResetHotspot = useCallback(
    (stateId: CursorStateId) => {
      mutateActivePack((p) => {
        const next = { ...p.customHotspots };
        delete next[stateId];
        return { ...p, customHotspots: next };
      });
    },
    [mutateActivePack],
  );

  const handleAnimationChange = useCallback(
    (stateId: CursorStateId, config: StateAnimationConfig | null) => {
      mutateActivePack((p) => {
        const next = { ...p.animations };
        if (config === null) delete next[stateId];
        else next[stateId] = config;
        return { ...p, animations: next };
      });
    },
    [mutateActivePack],
  );

  const handleRenamePack = useCallback(
    (name: string) => {
      mutateActivePack((p) => ({ ...p, name }));
    },
    [mutateActivePack],
  );

  const handleCreatePack = useCallback(() => {
    const newPack = createDefaultPack({
      id: createPackId(),
      name: `Pack ${packs.length + 1}`,
    });
    setPacks((prev) => [newPack, ...prev]);
    setActivePackId(newPack.id);
    void savePackToDb(newPack);
    playUiSound('click', prefs.soundEnabled);
  }, [packs.length, prefs.soundEnabled]);

  const handleDeletePack = useCallback(
    (id: string) => {
      setPacks((prev) => {
        if (prev.length <= 1) return prev;
        const remaining = prev.filter((p) => p.id !== id);
        if (activePackId === id) setActivePackId(remaining[0].id);
        void deletePackFromDb(id);
        return remaining;
      });
      playUiSound('click', prefs.soundEnabled);
    },
    [activePackId, prefs.soundEnabled],
  );

  const handleImportPack = useCallback((pack: CursorPack) => {
    setPacks((prev) => [pack, ...prev]);
    setActivePackId(pack.id);
    void savePackToDb(pack);
  }, []);

  if (view === 'config') {
    return (
      <ConfigStudioView
        activeTab={configTab}
        onTabChange={setConfigTab}
        onBackToDesktop={() => setView('desktop')}
        onStartTourOnDesktop={handleStartTourOnDesktop}
        activeStateId={activeStateId}
        lockedStateId={lockedStateId}
        onSelectStateForDesktop={handleSelectStateForDesktop}
        renderMode={prefs.renderMode}
        onRenderModeChange={(m) => updatePref('renderMode', m)}
        cursorScale={prefs.cursorScale}
        onCursorScaleChange={(s) => updatePref('cursorScale', s)}
        frameMs={prefs.frameMs}
        onFrameMsChange={(ms) => updatePref('frameMs', ms)}
        showHotspot={prefs.showHotspot}
        onToggleHotspot={() => updatePref('showHotspot', !prefs.showHotspot)}
        widgetCollapsed={prefs.widgetCollapsed}
        onWidgetCollapsedChange={(c) => updatePref('widgetCollapsed', c)}
        soundEnabled={prefs.soundEnabled}
        onToggleSound={() => updatePref('soundEnabled', !prefs.soundEnabled)}
        wallpaperId={prefs.wallpaperId}
        onWallpaperChange={(id) => updatePref('wallpaperId', id)}
        customWallpaperUrl={prefs.customWallpaperDataUrl}
        onUploadWallpaper={(url) => updatePref('customWallpaperDataUrl', url)}
        onClearWallpaper={() => updatePref('customWallpaperDataUrl', undefined)}
        packs={packs}
        activePack={activePack}
        onSwitchPack={(id) => setActivePackId(id)}
        onCreatePack={handleCreatePack}
        onDeletePack={handleDeletePack}
        onRenamePack={handleRenamePack}
        onImportPack={handleImportPack}
        customSprites={activePack.customSprites}
        customHotspots={activePack.customHotspots}
        animations={activePack.animations}
        onUploadSprite={handleUploadSprite}
        onBatchUploadSprites={handleBatchUploadSprites}
        onClearSprite={handleClearSprite}
        onClearAllSprites={handleClearAllSprites}
        onHotspotChange={handleHotspotChange}
        onHotspotBatchChange={handleHotspotBatchChange}
        onResetHotspot={handleResetHotspot}
        onAnimationChange={handleAnimationChange}
        onOpenDesktopBench={handleOpenDesktopBench}
        initialImportTool={initialImportTool}
        onExportSuccess={() => playUiSound('success', prefs.soundEnabled)}
        frame={frame}
      />
    );
  }

  return (
    <WindowsDesktopView
      detectedState={detectedState}
      activeStateId={activeStateId}
      onDetectedStateChange={setDetectedState}
      lockedStateId={lockedStateId}
      onSelectLock={setLockedStateId}
      renderMode={prefs.renderMode}
      onRenderModeChange={(m) => updatePref('renderMode', m)}
      cursorScale={prefs.cursorScale}
      showHotspot={prefs.showHotspot}
      onToggleHotspot={() => updatePref('showHotspot', !prefs.showHotspot)}
      frame={frame}
      wallpaperId={prefs.wallpaperId}
      onWallpaperChange={(id) => updatePref('wallpaperId', id)}
      customWallpaperUrl={prefs.customWallpaperDataUrl}
      onClearCustomWallpaper={() => updatePref('customWallpaperDataUrl', undefined)}
      widgetCollapsed={prefs.widgetCollapsed}
      onWidgetCollapsedChange={(c) => updatePref('widgetCollapsed', c)}
      soundEnabled={prefs.soundEnabled}
      onToggleSound={() => updatePref('soundEnabled', !prefs.soundEnabled)}
      sessionPhase={sessionPhase}
      onSessionPhaseChange={setSessionPhase}
      profileName={prefs.profileName}
      profileAvatar={prefs.profileAvatar}
      onProfileChange={({ name, avatar }) => {
        setPrefs((prev) => ({
          ...prev,
          profileName: name,
          profileAvatar: avatar,
        }));
      }}
      packs={packs}
      activePackId={activePack.id}
      onSwitchPack={(id) => setActivePackId(id)}
      customSprites={activePack.customSprites}
      customHotspots={activePack.customHotspots}
      animations={activePack.animations}
      tourRequested={tourRequested}
      onTourConsumed={() => setTourRequested(false)}
      benchRequested={benchRequested}
      onBenchConsumed={() => setBenchRequested(false)}
      onOpenConfig={handleOpenConfig}
    />
  );
}
