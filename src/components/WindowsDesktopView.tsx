import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronUp,
  CloudSun,
  Copy,
  Crosshair,
  EyeOff,
  FileText,
  Folder,
  HelpCircle,
  LayoutGrid,
  Loader2,
  Lock,
  MessageSquare,
  Minus,
  PenTool,
  Play,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Square,
  Target,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  CURSOR_STATES,
  CursorHotspot,
  CursorStateId,
  SPRITE_SIZE,
  getCursorStateById,
} from '../data/cursorStates';
import {
  WALLPAPERS,
  WallpaperId,
  getAcrylicTheme,
  getWallpaperById,
} from '../data/wallpapers';
import {
  ResizeEdge,
  WindowRect,
  clampWindowRect,
  detectResizeEdge,
  edgeToCursorState,
  resizeWindowByEdge,
} from '../utils/cursorExport';
import { CursorPack, StateAnimationConfig } from '../utils/packStorage';
import { getEffectiveHotspot } from '../utils/preferences';
import { playUiSound } from '../utils/soundEffects';
import { ImportToolTab } from './BulkAndSheetTools';
import { CursorRenderMode, CursorSprite } from './CursorSprite';
import { CursorTestBenchWindow } from './CursorTestBenchWindow';
import { DesktopWallpaper } from './DesktopWallpaper';
import { WidgetsSidebar } from './WidgetsSidebar';
import {
  CURTAIN_DURATION_MS,
  CURTAIN_EASING,
  ProfileAvatar,
  SessionPhase,
  WindowsLockScreen,
} from './WindowsLockScreen';

export type ConfigTabId = 'estados' | 'hotspot' | 'apariencia' | 'guia' | 'generador';
type DesktopWindowId = 'explorer' | 'discord' | 'canvas' | 'notepad' | 'testbench';
type DesktopIconId = DesktopWindowId | 'config';

interface WindowsDesktopViewProps {
  detectedState: CursorStateId;
  activeStateId: CursorStateId;
  onDetectedStateChange: (id: CursorStateId) => void;
  lockedStateId: CursorStateId | null;
  onSelectLock: (id: CursorStateId | null) => void;
  renderMode: CursorRenderMode;
  onRenderModeChange: (mode: CursorRenderMode) => void;
  cursorScale: number;
  showHotspot: boolean;
  onToggleHotspot: () => void;
  frame: number;
  wallpaperId: WallpaperId;
  onWallpaperChange: (id: WallpaperId) => void;
  customWallpaperUrl?: string;
  onClearCustomWallpaper: () => void;
  widgetCollapsed: boolean;
  onWidgetCollapsedChange: (collapsed: boolean) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  sessionPhase: SessionPhase;
  onSessionPhaseChange: (phase: SessionPhase) => void;
  profileName: string;
  profileAvatar: string;
  onProfileChange: (next: { name: string; avatar: string }) => void;
  packs: CursorPack[];
  activePackId: string;
  onSwitchPack: (id: string) => void;
  customSprites: Partial<Record<CursorStateId, string>>;
  customHotspots: Partial<Record<CursorStateId, CursorHotspot>>;
  animations: Partial<Record<CursorStateId, StateAnimationConfig>>;
  tourRequested: boolean;
  onTourConsumed: () => void;
  benchRequested: boolean;
  onBenchConsumed: () => void;
  onOpenConfig: (tab?: ConfigTabId, importTool?: ImportToolTab) => void;
}

interface TourStep {
  xPct: number;
  yPct: number;
  state: CursorStateId;
  focusWindow: DesktopWindowId;
  caption: string;
}

const TOUR_STEPS: TourStep[] = [
  { xPct: 0.14, yPct: 0.42, state: 'normal', focusWindow: 'explorer', caption: 'Open desktop · Normal Select' },
  { xPct: 0.48, yPct: 0.19, state: 'move', focusWindow: 'explorer', caption: 'Title bar · Move' },
  { xPct: 0.72, yPct: 0.48, state: 'resize-h', focusWindow: 'explorer', caption: 'Window border · H-Resize' },
  { xPct: 0.52, yPct: 0.38, state: 'busy', focusWindow: 'explorer', caption: 'Loading folder · Busy (.ani)' },
  { xPct: 0.58, yPct: 0.25, state: 'text', focusWindow: 'discord', caption: 'Discord search · Text Select' },
  { xPct: 0.46, yPct: 0.55, state: 'link', focusWindow: 'discord', caption: 'Clickable link · Link Select' },
  { xPct: 0.54, yPct: 0.54, state: 'handwrite', focusWindow: 'canvas', caption: 'Signature pad · Handwriting' },
];

function computeInitialRects(vw: number, vh: number): Record<DesktopWindowId, WindowRect> {
  const isNarrow = vw < 640;
  const explorerW = isNarrow ? Math.min(vw - 24, 380) : Math.min(620, Math.max(500, Math.round(vw * 0.45)));
  const explorerH = isNarrow ? Math.min(vh - 150, 440) : Math.min(520, Math.max(430, Math.round(vh * 0.6)));

  const discordW = isNarrow ? Math.min(vw - 24, 360) : Math.min(500, Math.max(410, Math.round(vw * 0.36)));
  const discordH = isNarrow ? Math.min(vh - 160, 360) : Math.min(380, Math.max(320, Math.round(vh * 0.44)));

  const canvasW = isNarrow ? Math.min(vw - 24, 360) : Math.min(470, Math.max(380, Math.round(vw * 0.34)));
  const canvasH = isNarrow ? Math.min(vh - 170, 320) : Math.min(340, Math.max(290, Math.round(vh * 0.39)));

  const notepadW = isNarrow ? Math.min(vw - 24, 360) : Math.min(460, Math.max(370, Math.round(vw * 0.33)));
  const notepadH = isNarrow ? Math.min(vh - 170, 330) : Math.min(350, Math.max(290, Math.round(vh * 0.4)));

  const benchW = isNarrow ? Math.min(vw - 24, 390) : Math.min(720, Math.max(580, Math.round(vw * 0.54)));
  const benchH = isNarrow ? Math.min(vh - 140, 480) : Math.min(540, Math.max(430, Math.round(vh * 0.64)));

  return {
    explorer: clampWindowRect(
      {
        x: isNarrow ? 12 : Math.round((vw - explorerW) * 0.44),
        y: isNarrow ? 124 : Math.round((vh - 52 - explorerH) * 0.42),
        width: explorerW,
        height: explorerH,
      },
      vw,
      vh,
      240,
      200,
    ),
    discord: clampWindowRect(
      {
        x: isNarrow ? 12 : Math.round((vw - discordW) * 0.54),
        y: isNarrow ? 124 : Math.round((vh - 52 - discordH) * 0.48),
        width: discordW,
        height: discordH,
      },
      vw,
      vh,
      240,
      200,
    ),
    canvas: clampWindowRect(
      {
        x: isNarrow ? 12 : Math.round((vw - canvasW) * 0.5),
        y: isNarrow ? 124 : Math.round((vh - 52 - canvasH) * 0.52),
        width: canvasW,
        height: canvasH,
      },
      vw,
      vh,
      240,
      180,
    ),
    notepad: clampWindowRect(
      {
        x: isNarrow ? 12 : Math.round((vw - notepadW) * 0.58),
        y: isNarrow ? 124 : Math.round((vh - 52 - notepadH) * 0.45),
        width: notepadW,
        height: notepadH,
      },
      vw,
      vh,
      240,
      190,
    ),
    testbench: clampWindowRect(
      {
        x: isNarrow ? 12 : Math.round((vw - benchW) * 0.48),
        y: isNarrow ? 116 : Math.round((vh - 52 - benchH) * 0.44),
        width: benchW,
        height: benchH,
      },
      vw,
      vh,
      300,
      280,
    ),
  };
}

export const WindowsDesktopView: React.FC<WindowsDesktopViewProps> = ({
  detectedState,
  activeStateId,
  onDetectedStateChange,
  lockedStateId,
  onSelectLock,
  renderMode,
  onRenderModeChange,
  cursorScale,
  showHotspot,
  onToggleHotspot,
  frame,
  wallpaperId,
  onWallpaperChange,
  customWallpaperUrl,
  onClearCustomWallpaper,
  widgetCollapsed,
  onWidgetCollapsedChange,
  soundEnabled,
  onToggleSound,
  sessionPhase,
  onSessionPhaseChange,
  profileName,
  profileAvatar,
  onProfileChange,
  packs,
  activePackId,
  onSwitchPack,
  customSprites,
  customHotspots,
  animations,
  tourRequested,
  onTourConsumed,
  benchRequested,
  onBenchConsumed,
  onOpenConfig,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const cursorNodeRef = useRef<HTMLDivElement>(null);
  const drawCanvasRef = useRef<HTMLCanvasElement>(null);

  const wallpaper = getWallpaperById(wallpaperId);
  const isLightWp = !customWallpaperUrl && wallpaper.isLight;
  const acrylic = getAcrylicTheme(wallpaperId, Boolean(customWallpaperUrl));

  const [pointerInside, setPointerInside] = useState(false);
  const [selectedIcon, setSelectedIcon] = useState<DesktopIconId | null>(null);
  const [snapPreview, setSnapPreview] = useState(false);
  const [animFrameTick, setAnimFrameTick] = useState(0);
  const [notepadText, setNotepadText] = useState(
    'CursorLab Quick Notes\n\nHover here to test the text selection pointer (I-Beam).\nSelect a line, type, or edit freely.\n\nTip: On Windows 11 you can drag any window to the top edge to maximize it.',
  );
  const [notepadWrap, setNotepadWrap] = useState(true);
  const [openWindows, setOpenWindows] = useState<Record<DesktopWindowId, boolean>>({
    explorer: false,
    discord: false,
    canvas: false,
    notepad: false,
    testbench: false,
  });
  const [minimizedWindows, setMinimizedWindows] = useState<Record<DesktopWindowId, boolean>>({
    explorer: false,
    discord: false,
    canvas: false,
    notepad: false,
    testbench: false,
  });
  const [maximizedWindows, setMaximizedWindows] = useState<Record<DesktopWindowId, boolean>>({
    explorer: false,
    discord: false,
    canvas: false,
    notepad: false,
    testbench: false,
  });
  const [windowOrder, setWindowOrder] = useState<DesktopWindowId[]>([]);
  const [rects, setRects] = useState<Record<DesktopWindowId, WindowRect>>(() =>
    computeInitialRects(
      typeof window !== 'undefined' ? window.innerWidth : 1440,
      typeof window !== 'undefined' ? window.innerHeight : 900,
    ),
  );

  const [startOpen, setStartOpen] = useState(false);
  const [widgetsOpen, setWidgetsOpen] = useState(false);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
  const [simulatedMode, setSimulatedMode] = useState<'none' | 'working' | 'busy'>('none');
  const [searchQuery, setSearchQuery] = useState('Ai Hoshino');
  const [chatDraft, setChatDraft] = useState('');
  const [chatMessages, setChatMessages] = useState([
    { author: 'Sophia M.', time: '18:51', text: 'Looks super crisp when opening folders full screen.' },
    { author: 'Diego R.', time: '19:04', text: 'How did you make it switch when typing in search?' },
    { author: 'Camila T.', time: '19:12', text: 'It uses a native Windows cursor scheme (.cur & .ani).' },
  ]);
  const [precisionCoord, setPrecisionCoord] = useState({ x: 0, y: 0 });
  const [isDrawing, setIsDrawing] = useState(false);
  const [tourActive, setTourActive] = useState(false);
  const [tourIndex, setTourIndex] = useState(0);
  const [desktopRevealStarted, setDesktopRevealStarted] = useState(false);
  const [clockText, setClockText] = useState(() =>
    new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
  );

  const dragRef = useRef<{
    kind: 'move' | 'resize';
    windowId: DesktopWindowId;
    edge: ResizeEdge;
    startClientX: number;
    startClientY: number;
    startRect: WindowRect;
  } | null>(null);

  const lastStateRef = useRef<CursorStateId>(detectedState);
  lastStateRef.current = detectedState;

  const openWindowsRef = useRef(openWindows);
  openWindowsRef.current = openWindows;
  const minimizedWindowsRef = useRef(minimizedWindows);
  minimizedWindowsRef.current = minimizedWindows;

  const activeState = getCursorStateById(activeStateId);
  const activeHotspot = getEffectiveHotspot(activeStateId, customHotspots);
  const activeAnim = animations[activeStateId];
  const isActiveAnim = Boolean(activeAnim && activeAnim.enabled && activeAnim.frames.length >= 2);
  const activeCustomSrc = isActiveAnim
    ? activeAnim!.frames[animFrameTick % activeAnim!.frames.length]
    : customSprites[activeStateId];

  useEffect(() => {
    if (!isActiveAnim || !activeAnim) return;
    const ms = Math.max(40, Math.round(1000 / Math.max(1, activeAnim.fps)));
    const id = window.setInterval(() => {
      setAnimFrameTick((prev) => (prev + 1) % activeAnim.frames.length);
    }, ms);
    return () => window.clearInterval(id);
  }, [isActiveAnim, activeAnim]);

  // Real live clock
  useEffect(() => {
    const updateClock = () =>
      setClockText(
        new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      );
    updateClock();
    const id = window.setInterval(updateClock, 20000);
    return () => window.clearInterval(id);
  }, []);

  // Coordinate 450 ms vertical curtain settle timers & compositor desktop reveal
  useEffect(() => {
    if (sessionPhase !== 'unlocking' && sessionPhase !== 'locking') {
      setDesktopRevealStarted(false);
      return;
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      onSessionPhaseChange(sessionPhase === 'unlocking' ? 'unlocked' : 'locked');
      return;
    }

    let raf1 = 0;
    let raf2 = 0;
    if (sessionPhase === 'unlocking') {
      raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => {
          setDesktopRevealStarted(true);
        });
      });
    } else {
      setDesktopRevealStarted(false);
    }

    const timer = window.setTimeout(() => {
      onSessionPhaseChange(sessionPhase === 'unlocking' ? 'unlocked' : 'locked');
    }, CURTAIN_DURATION_MS + 48);

    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      window.clearTimeout(timer);
    };
  }, [sessionPhase, onSessionPhaseChange]);

  // Re-clamp windows whenever viewport aspect ratio changes
  useEffect(() => {
    const handleResize = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setRects((prev) => ({
        explorer: clampWindowRect(prev.explorer, vw, vh, 240, 200),
        discord: clampWindowRect(prev.discord, vw, vh, 240, 200),
        canvas: clampWindowRect(prev.canvas, vw, vh, 240, 180),
        notepad: clampWindowRect(prev.notepad, vw, vh, 240, 190),
        testbench: clampWindowRect(prev.testbench, vw, vh, 300, 280),
      }));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const bringToFront = useCallback(
    (id: DesktopWindowId, playOpenSound = false) => {
      const wasClosed = !openWindowsRef.current[id] || minimizedWindowsRef.current[id];
      setOpenWindows((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
      setMinimizedWindows((prev) => (!prev[id] ? prev : { ...prev, [id]: false }));
      setWindowOrder((prev) =>
        prev[prev.length - 1] === id ? prev : [...prev.filter((w) => w !== id), id],
      );
      setStartOpen(false);
      setContextMenu(null);
      if (playOpenSound && wasClosed) playUiSound('open', soundEnabled);
    },
    [soundEnabled],
  );

  const minimizeWindow = useCallback(
    (id: DesktopWindowId) => {
      setMinimizedWindows((prev) => ({ ...prev, [id]: true }));
      setWindowOrder((prev) => prev.filter((w) => w !== id));
      playUiSound('minimize', soundEnabled);
    },
    [soundEnabled],
  );

  const toggleMaximizeWindow = useCallback(
    (id: DesktopWindowId) => {
      setMaximizedWindows((prev) => {
        const next = !prev[id];
        playUiSound(next ? 'maximize' : 'minimize', soundEnabled);
        return { ...prev, [id]: next };
      });
      setWindowOrder((prev) => [...prev.filter((w) => w !== id), id]);
    },
    [soundEnabled],
  );

  const closeWindow = useCallback(
    (id: DesktopWindowId) => {
      setOpenWindows((prev) => ({ ...prev, [id]: false }));
      setMinimizedWindows((prev) => ({ ...prev, [id]: false }));
      setMaximizedWindows((prev) => ({ ...prev, [id]: false }));
      setWindowOrder((prev) => prev.filter((w) => w !== id));
      playUiSound('close', soundEnabled);
    },
    [soundEnabled],
  );

  const toggleWindowFromTaskbar = useCallback(
    (id: DesktopWindowId) => {
      const topId = windowOrder[windowOrder.length - 1];
      if (openWindows[id] && !minimizedWindows[id] && topId === id) {
        minimizeWindow(id);
      } else {
        bringToFront(id, true);
      }
    },
    [openWindows, minimizedWindows, windowOrder, minimizeWindow, bringToFront],
  );

  const setCursorPos = useCallback(
    (clientX: number, clientY: number) => {
      const stage = stageRef.current;
      const node = cursorNodeRef.current;
      if (!stage || !node) return;
      const bounds = stage.getBoundingClientRect();
      const x = clientX - bounds.left;
      const y = clientY - bounds.top;
      const ratio = cursorScale / SPRITE_SIZE;
      node.style.transform = `translate3d(${x - activeHotspot.x * ratio}px, ${
        y - activeHotspot.y * ratio
      }px, 0)`;
    },
    [activeHotspot.x, activeHotspot.y, cursorScale],
  );

  const setCursorLocalPos = useCallback(
    (x: number, y: number) => {
      const node = cursorNodeRef.current;
      if (!node) return;
      const ratio = cursorScale / SPRITE_SIZE;
      node.style.transform = `translate3d(${x - activeHotspot.x * ratio}px, ${
        y - activeHotspot.y * ratio
      }px, 0)`;
    },
    [activeHotspot.x, activeHotspot.y, cursorScale],
  );

  const emitState = useCallback(
    (next: CursorStateId) => {
      if (lastStateRef.current !== next) {
        lastStateRef.current = next;
        onDetectedStateChange(next);
      }
    },
    [onDetectedStateChange],
  );

  // Trigger demo tour if launched from CursorLab Config
  useEffect(() => {
    if (tourRequested) {
      onTourConsumed();
      setTourIndex(0);
      setTourActive(true);
      if (renderMode === 'disabled') onRenderModeChange('mascot');
    }
  }, [tourRequested, onTourConsumed, renderMode, onRenderModeChange]);

  // Open Desktop Cursor Test Bench when launched from Bulk / Sprite-Sheet Importers
  useEffect(() => {
    if (benchRequested) {
      onBenchConsumed();
      if (renderMode === 'disabled') onRenderModeChange('mascot');
      bringToFront('testbench', true);
    }
  }, [benchRequested, onBenchConsumed, renderMode, onRenderModeChange, bringToFront]);

  const tourCallbacksRef = useRef({ bringToFront, emitState, setCursorLocalPos });
  tourCallbacksRef.current = { bringToFront, emitState, setCursorLocalPos };

  // Auto-tour choreography
  useEffect(() => {
    if (!tourActive) return;
    const step = TOUR_STEPS[tourIndex];
    const stage = stageRef.current;
    if (stage) {
      setMaximizedWindows((prev) =>
        prev[step.focusWindow] ? { ...prev, [step.focusWindow]: false } : prev,
      );
      tourCallbacksRef.current.bringToFront(step.focusWindow);
      tourCallbacksRef.current.emitState(step.state);
      tourCallbacksRef.current.setCursorLocalPos(
        stage.clientWidth * step.xPct,
        stage.clientHeight * step.yPct,
      );
    }
    const timer = window.setInterval(() => {
      setTourIndex((prev) => (prev + 1) % TOUR_STEPS.length);
    }, 1750);
    return () => window.clearInterval(timer);
  }, [tourActive, tourIndex]);

  // Global drag / resize handler
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      const stage = stageRef.current;
      if (!drag || !stage) return;
      const boundsW = stage.clientWidth;
      const boundsH = stage.clientHeight;
      const dx = e.clientX - drag.startClientX;
      const dy = e.clientY - drag.startClientY;

      setRects((prev) => ({
        ...prev,
        [drag.windowId]:
          drag.kind === 'move'
            ? clampWindowRect(
                {
                  ...drag.startRect,
                  x: drag.startRect.x + dx,
                  y: drag.startRect.y + dy,
                },
                boundsW,
                boundsH,
              )
            : resizeWindowByEdge(
                drag.startRect,
                drag.edge,
                dx,
                dy,
                boundsW,
                boundsH,
              ),
      }));

      if (drag.kind === 'move') {
        emitState('move');
        setSnapPreview(e.clientY <= 12);
      } else {
        const mapped = edgeToCursorState(drag.edge);
        if (mapped) emitState(mapped);
      }
      setCursorPos(e.clientX, e.clientY);
    };

    const onUp = (e: PointerEvent) => {
      const drag = dragRef.current;
      dragRef.current = null;
      if (drag && drag.kind === 'move' && e.clientY <= 12) {
        setMaximizedWindows((prev) => ({ ...prev, [drag.windowId]: true }));
        playUiSound('maximize', soundEnabled);
      }
      setSnapPreview(false);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [emitState, setCursorPos, soundEnabled]);

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (tourActive) setTourActive(false);
    setCursorPos(e.clientX, e.clientY);
    if (dragRef.current) return;

    if (simulatedMode === 'busy') {
      emitState('busy');
      return;
    }

    const target = e.target as HTMLElement | null;
    const zoneEl = target?.closest('[data-cursor-state]') as HTMLElement | null;
    if (zoneEl) {
      emitState(zoneEl.dataset.cursorState as CursorStateId);
      return;
    }
    emitState(simulatedMode === 'working' ? 'working' : 'normal');
  };

  const handleWindowPointerMove = (
    e: React.PointerEvent<HTMLDivElement>,
    windowId: DesktopWindowId,
  ) => {
    if (dragRef.current || simulatedMode === 'busy' || maximizedWindows[windowId]) return;
    const rect = rects[windowId];
    const box = e.currentTarget.getBoundingClientRect();
    const edge = detectResizeEdge(
      e.clientX - box.left,
      e.clientY - box.top,
      rect.width,
      rect.height,
      10,
    );
    const edgeCursor = edgeToCursorState(edge);
    if (edgeCursor) {
      e.stopPropagation();
      emitState(edgeCursor);
      setCursorPos(e.clientX, e.clientY);
    }
  };

  const startWindowInteraction = (
    e: React.PointerEvent<HTMLDivElement>,
    windowId: DesktopWindowId,
    forceMove = false,
  ) => {
    if (tourActive) setTourActive(false);
    bringToFront(windowId);
    if (maximizedWindows[windowId]) return;

    const rect = rects[windowId];
    const box = e.currentTarget.getBoundingClientRect();
    const edge = forceMove
      ? 'none'
      : detectResizeEdge(
          e.clientX - box.left,
          e.clientY - box.top,
          rect.width,
          rect.height,
          10,
        );

    if (forceMove) {
      e.stopPropagation();
      dragRef.current = {
        kind: 'move',
        windowId,
        edge: 'none',
        startClientX: e.clientX,
        startClientY: e.clientY,
        startRect: rect,
      };
      emitState('move');
    } else if (edge !== 'none') {
      e.stopPropagation();
      dragRef.current = {
        kind: 'resize',
        windowId,
        edge,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startRect: rect,
      };
      const mapped = edgeToCursorState(edge);
      if (mapped) emitState(mapped);
    }
  };

  const handleDesktopContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    const menuW = 216;
    const menuH = 192;
    const x = Math.min(window.innerWidth - menuW - 8, Math.max(8, e.clientX));
    const y = Math.min(window.innerHeight - menuH - 56, Math.max(8, e.clientY));
    setStartOpen(false);
    setContextMenu({ x, y });
    playUiSound('click', soundEnabled);
  };

  const openIcon = (icon: DesktopIconId) => {
    if (icon === 'config') {
      playUiSound('open', soundEnabled);
      onOpenConfig('estados');
    } else {
      bringToFront(icon, true);
    }
  };

  const handleIconClick = (icon: DesktopIconId) => {
    setSelectedIcon(icon);
    playUiSound('click', soundEnabled);
  };

  const cycleWallpaper = () => {
    const idx = WALLPAPERS.findIndex((w) => w.id === wallpaperId);
    const next = WALLPAPERS[(idx + 1) % WALLPAPERS.length];
    onWallpaperChange(next.id);
    setContextMenu(null);
    playUiSound('click', soundEnabled);
  };

  const triggerTemporarySim = (mode: 'working' | 'busy') => {
    setSimulatedMode(mode);
    emitState(mode);
    playUiSound('click', soundEnabled);
    window.setTimeout(() => {
      setSimulatedMode((prev) => (prev === mode ? 'none' : prev));
    }, 3200);
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatDraft.trim();
    if (!text) return;
    setChatMessages((prev) => [
      ...prev.slice(-5),
      { author: 'You', time: 'Now', text },
    ]);
    setChatDraft('');
    playUiSound('click', soundEnabled);
  };

  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const r = canvas.getBoundingClientRect();
    ctx.strokeStyle = '#D6336C';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(e.clientX - r.left, e.clientY - r.top);
    setIsDrawing(true);
    emitState('handwrite');
  };

  const moveDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const r = canvas.getBoundingClientRect();
    ctx.lineTo(e.clientX - r.left, e.clientY - r.top);
    ctx.stroke();
  };

  const clearDraw = () => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    playUiSound('click', soundEnabled);
  };

  const resetDesktop = () => {
    setSimulatedMode('none');
    setTourActive(false);
    setStartOpen(false);
    setContextMenu(null);
    setSelectedIcon(null);
    setOpenWindows({ explorer: false, discord: false, canvas: false, notepad: false, testbench: false });
    setMinimizedWindows({ explorer: false, discord: false, canvas: false, notepad: false, testbench: false });
    setMaximizedWindows({ explorer: false, discord: false, canvas: false, notepad: false, testbench: false });
    setWindowOrder([]);
    setRects(computeInitialRects(window.innerWidth, window.innerHeight));
    onSelectLock(null);
    emitState('normal');
    playUiSound('click', soundEnabled);
  };

  const getWindowStyle = (id: DesktopWindowId): React.CSSProperties => {
    const idx = windowOrder.indexOf(id);
    const zIndex = idx === -1 ? 15 : 20 + idx * 2;
    if (maximizedWindows[id]) {
      return { left: 0, top: 0, width: '100%', height: 'calc(100% - 48px)', zIndex };
    }
    const r = rects[id];
    return { left: r.x, top: r.y, width: r.width, height: r.height, zIndex };
  };

  const topWindowId = windowOrder[windowOrder.length - 1];
  const hasMaximizedWindow = (
    ['explorer', 'discord', 'canvas', 'notepad', 'testbench'] as DesktopWindowId[]
  ).some((id) => openWindows[id] && !minimizedWindows[id] && maximizedWindows[id]);

  const customCursorVisible =
    renderMode !== 'disabled' && (pointerInside || tourActive);

  const shortcutLabelClass = isLightWp
    ? 'text-[#1E2433]'
    : 'text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.55)]';
  const getShortcutBg = (id: DesktopIconId) => {
    const isSel = selectedIcon === id;
    if (isLightWp) {
      return isSel
        ? 'bg-[#D6336C]/16 ring-1 ring-[#D6336C]/40'
        : 'hover:bg-[#1E2433]/8';
    }
    return isSel
      ? 'bg-white/20 ring-1 ring-white/45'
      : 'hover:bg-white/12';
  };
  const taskbarClass = isLightWp
    ? 'acrylic-bar-light text-[#161115]'
    : 'acrylic-bar-dark text-white';

  const desktopIcons: {
    id: DesktopIconId;
    label: string;
    mobileLabel: string;
    renderIcon: () => React.ReactNode;
  }[] = [
    {
      id: 'explorer',
      label: 'Cursors Folder',
      mobileLabel: 'Cursors',
      renderIcon: () => <Folder className="h-7 w-7 fill-[#F5C563] text-[#C88E1F] sm:h-8 sm:w-8" />,
    },
    {
      id: 'discord',
      label: 'Discord',
      mobileLabel: 'Discord',
      renderIcon: () => (
        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#5865F2] text-white shadow-sm sm:h-8 sm:w-8">
          <MessageSquare className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
        </div>
      ),
    },
    {
      id: 'canvas',
      label: 'Signature & Crosshair',
      mobileLabel: 'Signature',
      renderIcon: () => (
        <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-black/10 bg-white text-[#161115] shadow-sm sm:h-8 sm:w-8">
          <PenTool className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
        </div>
      ),
    },
    {
      id: 'notepad',
      label: 'Notepad',
      mobileLabel: 'Notes',
      renderIcon: () => (
        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0EA5E9] text-white shadow-sm sm:h-8 sm:w-8">
          <FileText className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
        </div>
      ),
    },
    {
      id: 'testbench',
      label: 'Test Bench',
      mobileLabel: 'Bench',
      renderIcon: () => (
        <div
          style={{ backgroundColor: 'var(--acrylic-accent)' }}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-white shadow-sm sm:h-8 sm:w-8"
        >
          <Target className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
        </div>
      ),
    },
    {
      id: 'config',
      label: 'CursorLab Config',
      mobileLabel: 'Config',
      renderIcon: () => (
        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#D6336C] text-white shadow-sm sm:h-8 sm:w-8">
          <SlidersHorizontal className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
        </div>
      ),
    },
  ];

  const renderWindowControls = (
    id: DesktopWindowId,
    label: string,
    isDark: boolean,
  ) => {
    const hoverBtn = isDark ? 'hover:bg-white/12 text-[#DBDEE1]' : 'hover:bg-[#E8E1E5] text-[#4B5563]';
    const isMax = maximizedWindows[id];
    return (
      <div className="flex items-center gap-0.5">
        <button
          type="button"
          data-cursor-state="link"
          onClick={(e) => {
            e.stopPropagation();
            minimizeWindow(id);
          }}
          aria-label={`Minimize ${label}`}
          className={`rounded p-1.5 transition-colors ${hoverBtn}`}
        >
          <Minus className="h-3 w-3" />
        </button>
        <button
          type="button"
          data-cursor-state="link"
          onClick={(e) => {
            e.stopPropagation();
            toggleMaximizeWindow(id);
          }}
          aria-label={`${isMax ? 'Restore' : 'Maximize'} ${label}`}
          className={`rounded p-1.5 transition-colors ${hoverBtn}`}
        >
          {isMax ? <Copy className="h-3 w-3" /> : <Square className="h-2.5 w-2.5" />}
        </button>
        <button
          type="button"
          data-cursor-state="link"
          onClick={(e) => {
            e.stopPropagation();
            closeWindow(id);
          }}
          aria-label={`Close ${label}`}
          className={`rounded p-1.5 transition-colors hover:bg-[#DC2626] hover:text-white ${
            isDark ? 'text-[#DBDEE1]' : 'text-[#4B5563]'
          }`}
        >
          <X className="h-3 w-3" />
        </button>
      </div>
    );
  };

  const showDesktopLayer =
    sessionPhase === 'unlocked' ||
    sessionPhase === 'unlocking' ||
    sessionPhase === 'locking';
  const showLockCurtain = sessionPhase !== 'unlocked';
  const isUnlockingStart = sessionPhase === 'unlocking' && !desktopRevealStarted;
  const isUnlockingEnd = sessionPhase === 'unlocking' && desktopRevealStarted;

  return (
    <div
      ref={stageRef}
      data-testid="windows-desktop-fullscreen"
      data-cursor-state-active={activeStateId}
      data-wallpaper={wallpaperId}
      onPointerEnter={(e) => {
        setPointerInside(true);
        setCursorPos(e.clientX, e.clientY);
      }}
      onPointerLeave={() => {
        if (!tourActive) setPointerInside(false);
      }}
      onPointerMove={handleStagePointerMove}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) {
          setStartOpen(false);
          setContextMenu(null);
          setSelectedIcon(null);
        }
      }}
      onContextMenu={handleDesktopContextMenu}
      style={{
        backgroundColor: wallpaper.bgColor,
        ['--acrylic-accent' as string]: acrylic.accent,
        ['--acrylic-accent-hover' as string]: acrylic.accentHover,
        ['--acrylic-accent-text' as string]: acrylic.accentText,
        ['--acrylic-accent-text-light' as string]: acrylic.accentTextLight,
        ['--acrylic-accent-soft' as string]: acrylic.accentSoft,
        ['--acrylic-accent-soft-hover' as string]: acrylic.accentSoftHover,
        ['--acrylic-accent-border' as string]: acrylic.accentBorder,
        ['--acrylic-accent-ring' as string]: acrylic.accentRing,
        ['--acrylic-surface-dark' as string]: acrylic.surfaceDark,
        ['--acrylic-surface-elevated' as string]: acrylic.surfaceElevated,
        ['--acrylic-surface-light' as string]: acrylic.surfaceLight,
        ['--acrylic-border-dark' as string]: acrylic.borderDark,
        ['--acrylic-border-light' as string]: acrylic.borderLight,
        ['--acrylic-edge-highlight' as string]: acrylic.edgeHighlight,
        ['--acrylic-edge-glow' as string]: acrylic.edgeGlow,
        ['--acrylic-input-bg' as string]: acrylic.inputBg,
      }}
      className={`relative h-dvh w-screen overflow-hidden select-none ${
        renderMode !== 'disabled' ? 'custom-cursor-stage' : ''
      }`}
    >
      {showDesktopLayer && (
        <div
          style={{
            transform: isUnlockingStart ? 'scale(0.985)' : 'scale(1)',
            opacity: isUnlockingStart ? 0.92 : 1,
            transition: isUnlockingEnd
              ? `transform ${CURTAIN_DURATION_MS}ms ${CURTAIN_EASING}, opacity ${CURTAIN_DURATION_MS}ms ${CURTAIN_EASING}`
              : 'none',
          }}
          className={`absolute inset-0 origin-center will-change-transform ${
            sessionPhase !== 'unlocked' ? 'pointer-events-none' : ''
          }`}
        >
      <DesktopWallpaper wallpaperId={wallpaperId} customWallpaperUrl={customWallpaperUrl} />

      {/* Snap-to-maximize preview overlay */}
      {snapPreview && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-2 right-2 bottom-14 left-2 z-[60] rounded-xl border-2 border-white/60 bg-white/15 backdrop-blur-xs transition-opacity"
        />
      )}

      {/* Desktop shortcuts (double-click or Enter to open) */}
      <nav
        aria-label="Desktop icons"
        className="absolute top-12 right-3 left-3 z-10 flex flex-row justify-between gap-1 sm:top-5 sm:right-auto sm:left-4 sm:flex-col sm:justify-start sm:gap-2.5"
      >
        {desktopIcons.map((icon) => (
          <button
            key={icon.id}
            type="button"
            data-cursor-state="link"
            title="Double-click to open"
            onClick={() => handleIconClick(icon.id)}
            onDoubleClick={() => openIcon(icon.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') openIcon(icon.id);
            }}
            className={`flex w-[76px] flex-col items-center gap-1 rounded-lg px-1.5 py-1.5 text-center transition-colors sm:w-[88px] sm:gap-1.5 sm:px-2 sm:py-2 ${getShortcutBg(icon.id)}`}
          >
            {icon.renderIcon()}
            <span className={`hidden text-[11px] leading-tight font-medium sm:inline ${shortcutLabelClass}`}>
              {icon.label}
            </span>
            <span className={`text-[10px] leading-tight font-medium sm:hidden ${shortcutLabelClass}`}>
              {icon.mobileLabel}
            </span>
          </button>
        ))}
      </nav>

      {/* Collapsible compact floating Hotspot & Disable widget */}
      {!widgetsOpen && (
      <div
        className={
          widgetCollapsed
            ? `absolute top-2.5 right-3 z-40 sm:right-4 ${
                hasMaximizedWindow ? 'sm:top-auto sm:bottom-14' : 'sm:top-4 sm:bottom-auto'
              }`
            : `absolute right-3 bottom-14 left-3 z-40 sm:right-4 sm:left-auto ${
                hasMaximizedWindow ? 'sm:top-auto sm:bottom-14' : 'sm:top-4 sm:bottom-auto'
              }`
        }
      >
        {widgetCollapsed ? (
          <button
            type="button"
            data-cursor-state="link"
            onClick={() => {
              playUiSound('click', soundEnabled);
              onWidgetCollapsedChange(false);
            }}
            aria-label="Show cursor inspector"
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium ${
              isLightWp
                ? 'acrylic-chip-light text-[#161115]'
                : 'acrylic-chip-dark text-white/92'
            }`}
          >
            <Crosshair
              className="h-3.5 w-3.5"
              style={{
                color: isLightWp
                  ? 'var(--acrylic-accent-text-light)'
                  : 'var(--acrylic-accent-text)',
              }}
            />
            <span>Inspector</span>
          </button>
        ) : (
          <aside
            aria-label="Compact cursor inspector"
            className="acrylic-panel w-full rounded-2xl p-3.5 text-white sm:w-[264px]"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/12 bg-white/95">
                  <CursorSprite
                    state={activeStateId}
                    mode={renderMode === 'classic' ? 'classic' : 'mascot'}
                    size={36}
                    frame={frame}
                    customSrc={activeCustomSrc}
                    showHotspot={showHotspot}
                    hotspot={activeHotspot}
                  />
                </div>
                <div className="min-w-0">
                  <p className="truncate font-mono text-[10px] tabular-nums text-white/60">
                    {String(activeState.order).padStart(2, '0')} · {activeState.registryKey} · ({activeHotspot.x},{activeHotspot.y})
                  </p>
                  <p className="truncate text-xs font-semibold text-white">
                    {activeState.labelEs}
                  </p>
                  {tourActive && (
                    <p
                      style={{ color: 'var(--acrylic-accent-text)' }}
                      className="truncate text-[10px]"
                    >
                      {TOUR_STEPS[tourIndex].caption}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                data-cursor-state="link"
                onClick={() => {
                  playUiSound('click', soundEnabled);
                  onWidgetCollapsedChange(true);
                }}
                aria-label="Hide inspector panel"
                title="Hide"
                className="rounded-md p-1 text-white/60 transition-colors hover:bg-white/10 hover:text-white"
              >
                <EyeOff className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Quick pack switcher inside Inspector */}
            <div className="mt-2.5 flex items-center gap-2">
              <label htmlFor="inspector-pack-select" className="shrink-0 text-[10.5px] font-medium text-white/60">
                Pack
              </label>
              <select
                id="inspector-pack-select"
                data-cursor-state="link"
                value={activePackId}
                onChange={(e) => {
                  playUiSound('click', soundEnabled);
                  onSwitchPack(e.target.value);
                }}
                className="acrylic-input min-w-0 flex-1 rounded-md px-2 py-1 text-[11px] font-medium text-white"
              >
                {packs.map((p) => (
                  <option key={p.id} value={p.id} className="bg-[#181016] text-white">
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div
              role="group"
              aria-label="Cursor mode"
              className="mt-2.5 grid grid-cols-3 gap-1 rounded-lg bg-white/10 p-1"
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
                  data-cursor-state="link"
                  onClick={() => {
                    playUiSound('click', soundEnabled);
                    onRenderModeChange(opt.id);
                  }}
                  className={`rounded-md px-1.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                    renderMode === opt.id
                      ? 'bg-white text-[#161115]'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="mt-2.5 flex items-center gap-1.5">
              <button
                type="button"
                data-cursor-state="link"
                onClick={() => {
                  playUiSound('click', soundEnabled);
                  onToggleHotspot();
                }}
                className={`flex-1 rounded-lg border px-2 py-1.5 text-[11px] font-medium whitespace-nowrap ${
                  showHotspot
                    ? 'acrylic-accent-soft text-white'
                    : 'border-white/12 bg-white/5 text-white/75 transition-colors hover:text-white'
                }`}
              >
                {showHotspot ? 'Hotspot: On' : 'Hotspot: Off'}
              </button>
              <button
                type="button"
                data-cursor-state="link"
                onClick={() => {
                  playUiSound('click', soundEnabled);
                  if (!tourActive) {
                    setTourIndex(0);
                    setTourActive(true);
                    if (renderMode === 'disabled') onRenderModeChange('mascot');
                  } else {
                    setTourActive(false);
                  }
                }}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap ${
                  tourActive
                    ? 'acrylic-accent-btn border-transparent'
                    : 'border-white/12 bg-white/5 text-white/85 transition-colors hover:bg-white/10'
                }`}
              >
                {tourActive ? <Square className="h-2.5 w-2.5" /> : <Play className="h-2.5 w-2.5" />}
                {tourActive ? 'Stop' : 'Demo'}
              </button>
              <button
                type="button"
                data-cursor-state="link"
                onClick={resetDesktop}
                aria-label="Reset desktop windows"
                className="rounded-lg border border-white/12 bg-white/5 p-1.5 text-white/75 transition-colors hover:bg-white/10 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              data-cursor-state="link"
              onClick={() => {
                playUiSound('open', soundEnabled);
                onOpenConfig('hotspot');
              }}
              className="acrylic-accent-btn mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-medium"
            >
              <SlidersHorizontal className="h-3 w-3" />
              Sprites, Hotspot & .ZIP
            </button>
          </aside>
        )}
      </div>
      )}

      {/* Subtle Help & Unavailable desktop test controls */}
      <div className="absolute right-4 bottom-16 z-10 hidden items-center gap-2 sm:flex">
        <button
          type="button"
          data-cursor-state="help"
          onClick={() => {
            playUiSound('open', soundEnabled);
            onOpenConfig('guia');
          }}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium backdrop-blur-sm transition-colors ${
            isLightWp
              ? 'border-[#1E2433]/15 bg-white/75 text-[#161115] hover:bg-white'
              : 'border-white/15 bg-black/30 text-white/90 hover:bg-black/45'
          }`}
        >
          <HelpCircle className="h-3.5 w-3.5" />
          Help (?)
        </button>
        <button
          type="button"
          data-cursor-state="unavailable"
          aria-disabled="true"
          onClick={(e) => {
            e.preventDefault();
            playUiSound('blocked', soundEnabled);
          }}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium backdrop-blur-sm ${
            isLightWp
              ? 'border-[#1E2433]/10 bg-white/50 text-[#6B7280]'
              : 'border-white/10 bg-black/20 text-white/55'
          }`}
        >
          <Lock className="h-3.5 w-3.5" />
          Read-only
        </button>
      </div>

      {/* Window 1: Windows 11 File Explorer */}
      {openWindows.explorer && !minimizedWindows.explorer && (
        <div
          onPointerMove={(e) => handleWindowPointerMove(e, 'explorer')}
          onPointerDown={(e) => startWindowInteraction(e, 'explorer', false)}
          style={getWindowStyle('explorer')}
          className={`absolute flex flex-col overflow-hidden border border-[#D0D5DD] bg-white shadow-2xl ${
            maximizedWindows.explorer ? 'rounded-none' : 'rounded-xl'
          }`}
        >
          <div
            data-cursor-state="move"
            onPointerDown={(e) => startWindowInteraction(e, 'explorer', true)}
            onDoubleClick={() => toggleMaximizeWindow('explorer')}
            className="flex h-10 shrink-0 items-center justify-between border-b border-[#EAECF0] bg-[#F3F4F8] px-3"
          >
            <div className="flex min-w-0 items-center gap-2 text-xs font-medium text-[#1F2937]">
              <Folder className="h-4 w-4 shrink-0 fill-[#F5C563] text-[#D89B2B]" />
              <span className="truncate">Desktop › Cursors Folder</span>
            </div>
            {renderWindowControls('explorer', 'Cursors Folder', false)}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 border-b border-[#EAECF0] bg-[#FAF7F8] px-3 py-2">
            <button
              type="button"
              data-cursor-state="working"
              onClick={() => triggerTemporarySim('working')}
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                simulatedMode === 'working'
                  ? 'bg-[#D6336C] text-white'
                  : 'border border-[#E8E1E5] bg-white text-[#374151] hover:bg-[#F3F4F6]'
              }`}
            >
              Simulate loading
            </button>
            <button
              type="button"
              data-cursor-state="busy"
              onClick={() => triggerTemporarySim('busy')}
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                simulatedMode === 'busy'
                  ? 'bg-[#D6336C] text-white'
                  : 'border border-[#E8E1E5] bg-white text-[#374151] hover:bg-[#F3F4F6]'
              }`}
            >
              Simulate busy
            </button>
            <button
              type="button"
              data-cursor-state="link"
              onClick={() => {
                playUiSound('open', soundEnabled);
                onOpenConfig('generador');
              }}
              className="ml-auto rounded-md border border-[#E8E1E5] bg-white px-2.5 py-1 text-[11px] font-medium whitespace-nowrap text-[#D6336C] hover:bg-[#FDEEF3]"
            >
              Export .ZIP →
            </button>
          </div>

          <div className="relative flex-1 overflow-y-auto p-3.5">
            {simulatedMode === 'busy' ? (
              <div
                data-cursor-state="busy"
                className="flex h-full flex-col items-center justify-center gap-3 text-center"
              >
                <CursorSprite
                  state="busy"
                  mode={renderMode === 'classic' ? 'classic' : 'mascot'}
                  size={86}
                  frame={frame}
                  customSrc={customSprites.busy}
                />
                <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4B5563]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#D6336C]" />
                  Processing .cur and .ani files...
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-3">
                {CURSOR_STATES.map((st) => {
                  const isLocked = lockedStateId === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      data-cursor-state={st.id}
                      onClick={() => {
                        playUiSound('click', soundEnabled);
                        onSelectLock(isLocked ? null : st.id);
                      }}
                      className={`flex flex-col items-center gap-1.5 rounded-xl border p-2.5 text-center transition-colors ${
                        isLocked
                          ? 'border-[#D6336C] bg-[#FDEEF3]'
                          : 'border-transparent hover:border-[#E8E1E5] hover:bg-[#FAF7F8]'
                      }`}
                    >
                      <CursorSprite
                        state={st.id}
                        mode={renderMode === 'classic' ? 'classic' : 'mascot'}
                        size={64}
                        frame={frame}
                        customSrc={customSprites[st.id]}
                      />
                      <span className="w-full truncate text-[11px] font-medium text-[#374151]">
                        {st.order}.{st.shortLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between border-t border-[#EAECF0] bg-[#FAF7F8] px-3 py-1.5 text-[10.5px] text-[#6B7280]">
            <span>12 items · Double-click title bar to maximize</span>
            <span className="font-mono tabular-nums">
              {maximizedWindows.explorer
                ? 'Maximized'
                : `${Math.round(rects.explorer.width)}×${Math.round(rects.explorer.height)}`}
            </span>
          </div>
        </div>
      )}

      {/* Window 2: Discord-like chat window */}
      {openWindows.discord && !minimizedWindows.discord && (
        <div
          onPointerMove={(e) => handleWindowPointerMove(e, 'discord')}
          onPointerDown={(e) => startWindowInteraction(e, 'discord', false)}
          style={getWindowStyle('discord')}
          className={`absolute flex flex-col overflow-hidden border border-[#232428] bg-[#313338] text-[#DBDEE1] shadow-2xl ${
            maximizedWindows.discord ? 'rounded-none' : 'rounded-xl'
          }`}
        >
          <div
            data-cursor-state="move"
            onPointerDown={(e) => startWindowInteraction(e, 'discord', true)}
            onDoubleClick={() => toggleMaximizeWindow('discord')}
            className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-[#1E1F22] bg-[#2B2D31] px-3"
          >
            <span className="truncate text-xs font-semibold text-white">
              #pc-setup · Discord
            </span>
            <div className="flex items-center gap-2">
              <div className="relative flex items-center" data-cursor-state="text">
                <label htmlFor="fs-discord-search" className="sr-only">
                  Search channel
                </label>
                <input
                  id="fs-discord-search"
                  data-cursor-state="text"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search..."
                  className="w-24 rounded bg-[#1E1F22] py-1 pr-6 pl-2 text-[11px] text-white placeholder-[#949BA4] focus:outline-1 focus:outline-[#D6336C] sm:w-36"
                />
                <Search className="pointer-events-none absolute right-1.5 h-3 w-3 text-[#949BA4]" />
              </div>
              {renderWindowControls('discord', 'Discord', true)}
            </div>
          </div>

          <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto p-3.5 text-xs">
            {chatMessages.map((msg, idx) => (
              <div key={`${msg.author}-${idx}`} className="flex items-start gap-2.5">
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#4E5058] text-[10px] font-semibold text-white">
                  {msg.author.slice(0, 1)}
                </div>
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2">
                    <span className="font-semibold text-white">{msg.author}</span>
                    <span className="text-[10px] text-[#949BA4]">{msg.time}</span>
                  </div>
                  <p className="mt-0.5 leading-snug text-[#DBDEE1]">{msg.text}</p>
                </div>
              </div>
            ))}
            <button
              type="button"
              data-cursor-state="link"
              onClick={() => {
                playUiSound('open', soundEnabled);
                onOpenConfig('generador');
              }}
              className="mt-1 self-start text-[11px] font-medium text-[#FBCFE8] underline decoration-[#FBCFE8]/50 underline-offset-2 hover:text-white"
            >
              Open .ZIP & Windows installer generator →
            </button>
          </div>

          <form onSubmit={handleChatSubmit} className="border-t border-[#232428] bg-[#313338] p-3">
            <label htmlFor="fs-discord-composer" className="sr-only">
              Write a test message
            </label>
            <input
              id="fs-discord-composer"
              data-cursor-state="text"
              type="text"
              value={chatDraft}
              onChange={(e) => setChatDraft(e.target.value)}
              placeholder="Hover here to test Text Select..."
              className="w-full rounded-lg bg-[#383A40] px-3 py-2 text-xs text-white placeholder-[#949BA4] focus:outline-1 focus:outline-[#D6336C]"
            />
          </form>
        </div>
      )}

      {/* Window 3: Precision & Handwriting Pad */}
      {openWindows.canvas && !minimizedWindows.canvas && (
        <div
          onPointerMove={(e) => handleWindowPointerMove(e, 'canvas')}
          onPointerDown={(e) => startWindowInteraction(e, 'canvas', false)}
          style={getWindowStyle('canvas')}
          className={`absolute flex flex-col overflow-hidden border border-[#D0D5DD] bg-white shadow-2xl ${
            maximizedWindows.canvas ? 'rounded-none' : 'rounded-xl'
          }`}
        >
          <div
            data-cursor-state="move"
            onPointerDown={(e) => startWindowInteraction(e, 'canvas', true)}
            onDoubleClick={() => toggleMaximizeWindow('canvas')}
            className="flex h-10 shrink-0 items-center justify-between border-b border-[#EAECF0] bg-[#F3F4F8] px-3"
          >
            <span className="text-xs font-medium text-[#1F2937]">
              Signature & Precision Crosshair
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-cursor-state="link"
                onClick={clearDraw}
                className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-[#4B5563] hover:bg-[#E8E1E5]"
              >
                <Trash2 className="h-3 w-3" /> Clear
              </button>
              {renderWindowControls('canvas', 'Signature & Crosshair', false)}
            </div>
          </div>

          <div className="grid flex-1 grid-cols-1 gap-3 p-3 sm:grid-cols-2">
            <div
              data-cursor-state="precision"
              onPointerMove={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                setPrecisionCoord({
                  x: Math.round(e.clientX - r.left),
                  y: Math.round(e.clientY - r.top),
                });
              }}
              className="hotspot-grid-bg flex flex-col items-center justify-center rounded-lg border border-dashed border-[#D8CAD2] p-3 text-center"
            >
              <span className="text-[11px] font-semibold text-[#161115]">
                Precision zone
              </span>
              <span className="mt-1 font-mono text-[11px] tabular-nums text-[#D6336C]">
                x: {precisionCoord.x} · y: {precisionCoord.y}
              </span>
            </div>
            <div
              data-cursor-state="handwrite"
              className="relative flex flex-col overflow-hidden rounded-lg border border-[#E8E1E5] bg-[#FFFCFE]"
            >
              <span className="pointer-events-none absolute top-1.5 left-2 text-[10px] font-medium text-[#6B7280]">
                Draw your signature here
              </span>
              <canvas
                ref={drawCanvasRef}
                data-cursor-state="handwrite"
                width={260}
                height={220}
                onPointerDown={startDraw}
                onPointerMove={moveDraw}
                onPointerUp={() => setIsDrawing(false)}
                onPointerLeave={() => setIsDrawing(false)}
                className="h-full w-full touch-none"
              />
            </div>
          </div>
        </div>
      )}

      {/* Window 4: Windows 11 Notepad */}
      {openWindows.notepad && !minimizedWindows.notepad && (
        <div
          onPointerMove={(e) => handleWindowPointerMove(e, 'notepad')}
          onPointerDown={(e) => startWindowInteraction(e, 'notepad', false)}
          style={getWindowStyle('notepad')}
          className={`absolute flex flex-col overflow-hidden border bg-white ${
            topWindowId === 'notepad'
              ? 'border-[#B9C2D0] shadow-2xl'
              : 'border-[#D8DEE6] opacity-95 shadow-lg'
          } ${maximizedWindows.notepad ? 'rounded-none' : 'rounded-xl'}`}
        >
          <div
            data-cursor-state="move"
            onPointerDown={(e) => startWindowInteraction(e, 'notepad', true)}
            onDoubleClick={() => toggleMaximizeWindow('notepad')}
            className="flex h-10 shrink-0 items-center justify-between border-b border-[#EAECF0] bg-[#F3F4F8] px-3"
          >
            <div className="flex min-w-0 items-center gap-2 text-xs font-medium text-[#1F2937]">
              <FileText className="h-4 w-4 shrink-0 text-[#0284C7]" />
              <span className="truncate">cursor-notes.txt · Notepad</span>
            </div>
            {renderWindowControls('notepad', 'Notepad', false)}
          </div>

          <div className="flex items-center justify-between border-b border-[#EAECF0] bg-[#FAF7F8] px-3 py-1.5 text-[11px] text-[#4B5563]">
            <span>File · Edit · Format</span>
            <button
              type="button"
              data-cursor-state="link"
              onClick={() => setNotepadWrap((prev) => !prev)}
              className="rounded px-2 py-0.5 font-medium hover:bg-[#E8E1E5]"
            >
              Word wrap: {notepadWrap ? 'On' : 'Off'}
            </button>
          </div>

          <textarea
            data-cursor-state="text"
            aria-label="Notepad text area"
            value={notepadText}
            onChange={(e) => setNotepadText(e.target.value)}
            wrap={notepadWrap ? 'soft' : 'off'}
            className="flex-1 resize-none bg-white p-3.5 font-mono text-xs leading-relaxed text-[#161115] focus:outline-none"
          />

          <div className="flex items-center justify-between border-t border-[#EAECF0] bg-[#F8F9FB] px-3 py-1 font-mono text-[10px] tabular-nums text-[#6B7280]">
            <span>
              {notepadText.split('\n').length} lines · {notepadText.length} characters
            </span>
            <span>UTF-8</span>
          </div>
        </div>
      )}

      {/* Window 5: Cursor Test Bench */}
      {openWindows.testbench && !minimizedWindows.testbench && (
        <CursorTestBenchWindow
          style={getWindowStyle('testbench')}
          maximized={maximizedWindows.testbench}
          isTop={topWindowId === 'testbench'}
          width={rects.testbench.width}
          height={rects.testbench.height}
          onPointerMove={(e) => handleWindowPointerMove(e, 'testbench')}
          onPointerDown={(e) => startWindowInteraction(e, 'testbench', false)}
          onTitlePointerDown={(e) => startWindowInteraction(e, 'testbench', true)}
          onToggleMaximize={() => toggleMaximizeWindow('testbench')}
          windowControls={renderWindowControls('testbench', 'Cursor Test Bench', false)}
          packs={packs}
          activePackId={activePackId}
          onSwitchPack={onSwitchPack}
          activeStateId={activeStateId}
          activeHotspot={activeHotspot}
          customSprites={customSprites}
          animations={animations}
          onOpenImporter={(mode) => onOpenConfig('hotspot', mode)}
          onPlaySound={(kind) => playUiSound(kind, soundEnabled)}
        />
      )}

      {/* Desktop Right-Click Context Menu */}
      {contextMenu && (
        <div
          role="menu"
          aria-label="Desktop context menu"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          className="acrylic-panel absolute z-[90] w-[216px] rounded-xl p-1.5 text-xs text-white"
        >
          <button
            type="button"
            role="menuitem"
            data-cursor-state="link"
            onClick={cycleWallpaper}
            className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-white/12"
          >
            <span>Next wallpaper</span>
            <span className="text-[10px] text-white/55">{wallpaper.name.split(' ')[0]}</span>
          </button>
          <button
            type="button"
            role="menuitem"
            data-cursor-state="link"
            onClick={() => {
              onToggleSound();
              setContextMenu(null);
            }}
            className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-white/12"
          >
            <span>Desktop sounds</span>
            <span className="text-[10px] text-white/55">
              {soundEnabled ? 'On' : 'Muted'}
            </span>
          </button>
          <button
            type="button"
            role="menuitem"
            data-cursor-state="link"
            onClick={resetDesktop}
            className="flex w-full items-center rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-white/12"
          >
            Reset windows
          </button>
          <div className="my-1 border-t border-white/10" />
          <button
            type="button"
            role="menuitem"
            data-cursor-state="link"
            onClick={() => {
              setContextMenu(null);
              playUiSound('open', soundEnabled);
              onOpenConfig('hotspot');
            }}
            style={{ color: 'var(--acrylic-accent-text)' }}
            className="flex w-full items-center rounded-lg px-2.5 py-2 text-left font-medium transition-colors hover:bg-white/12"
          >
            Edit sprites & hotspot
          </button>
        </div>
      )}

      {/* Compact Windows 11 Start Menu popover */}
      {startOpen && (
        <div
          role="dialog"
          aria-label="Start Menu"
          className="acrylic-panel absolute bottom-14 left-1/2 z-50 w-[300px] -translate-x-1/2 rounded-2xl p-4 text-white sm:w-[340px]"
        >
          <p className="text-[11px] font-semibold text-white/60">
            CursorLab apps
          </p>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <button
              type="button"
              data-cursor-state="link"
              onClick={() => {
                playUiSound('open', soundEnabled);
                onOpenConfig('estados');
              }}
              className="flex items-center gap-2 rounded-xl bg-white/10 p-2.5 text-left text-xs font-medium hover:bg-white/16"
            >
              <SlidersHorizontal
                className="h-4 w-4"
                style={{ color: 'var(--acrylic-accent-text)' }}
              />
              Settings
            </button>
            <button
              type="button"
              data-cursor-state="link"
              onClick={() => bringToFront('explorer', true)}
              className="flex items-center gap-2 rounded-xl bg-white/8 p-2.5 text-left text-xs font-medium hover:bg-white/16"
            >
              <Folder className="h-4 w-4 fill-[#F5C563] text-[#D89B2B]" />
              Cursors
            </button>
            <button
              type="button"
              data-cursor-state="link"
              onClick={() => bringToFront('discord', true)}
              className="flex items-center gap-2 rounded-xl bg-white/8 p-2.5 text-left text-xs font-medium hover:bg-white/16"
            >
              <MessageSquare className="h-4 w-4 text-[#A5B4FC]" />
              Discord
            </button>
            <button
              type="button"
              data-cursor-state="link"
              onClick={() => bringToFront('canvas', true)}
              className="flex items-center gap-2 rounded-xl bg-white/8 p-2.5 text-left text-xs font-medium hover:bg-white/16"
            >
              <PenTool
                className="h-4 w-4"
                style={{ color: 'var(--acrylic-accent-text)' }}
              />
              Signature
            </button>
            <button
              type="button"
              data-cursor-state="link"
              onClick={() => bringToFront('notepad', true)}
              className="flex items-center gap-2 rounded-xl bg-white/8 p-2.5 text-left text-xs font-medium hover:bg-white/16"
            >
              <FileText className="h-4 w-4 text-[#38BDF8]" />
              Notepad
            </button>
            <button
              type="button"
              data-cursor-state="link"
              onClick={() => bringToFront('testbench', true)}
              className="flex items-center gap-2 rounded-xl bg-white/10 p-2.5 text-left text-xs font-medium hover:bg-white/16"
            >
              <Target
                className="h-4 w-4"
                style={{ color: 'var(--acrylic-accent-text)' }}
              />
              Test Bench
            </button>
          </div>

          <p className="mt-4 text-[11px] font-semibold text-white/60">
            Quick wallpaper
          </p>
          <div className="mt-2 grid grid-cols-5 gap-2">
            {WALLPAPERS.map((wp) => (
              <button
                key={wp.id}
                type="button"
                data-cursor-state="link"
                onClick={() => {
                  playUiSound('click', soundEnabled);
                  onClearCustomWallpaper();
                  onWallpaperChange(wp.id);
                }}
                title={wp.name}
                aria-label={`Switch wallpaper to ${wp.name}`}
                style={{ background: wp.swatchCss }}
                className={`relative h-8 overflow-hidden rounded-lg border transition-transform ${
                  !customWallpaperUrl && wallpaperId === wp.id
                    ? 'acrylic-swatch-active'
                    : 'border-white/20 hover:scale-[1.03]'
                }`}
              >
                {wp.imageUrl && (
                  <img
                    src={wp.imageUrl}
                    alt=""
                    className="h-full w-full object-cover object-[center_20%]"
                  />
                )}
              </button>
            ))}
          </div>

          {/* Account & Lock action footer */}
          <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/12 pt-3">
            <div className="flex min-w-0 items-center gap-2">
              <ProfileAvatar
                name={profileName}
                avatar={profileAvatar}
                sizeClass="h-7 w-7"
                textClass="text-[11px]"
              />
              <span className="truncate text-xs font-medium text-white/90">
                {profileName}
              </span>
            </div>

            <button
              type="button"
              data-cursor-state="link"
              onClick={() => {
                playUiSound('minimize', soundEnabled);
                setStartOpen(false);
                setContextMenu(null);
                setWidgetsOpen(false);
                setTourActive(false);
                const reducedMotion = window.matchMedia(
                  '(prefers-reduced-motion: reduce)',
                ).matches;
                onSessionPhaseChange(reducedMotion ? 'locked' : 'locking');
              }}
              aria-label="Lock desktop session"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap text-white/90 transition-colors hover:bg-white/18"
            >
              <Lock className="h-3 w-3" />
              Lock
            </button>
          </div>
        </div>
      )}

      {/* Windows 11 full-width Acrylic Taskbar */}
      <footer
        className={`absolute right-0 bottom-0 left-0 z-40 flex h-12 items-center justify-center px-4 sm:justify-end ${taskbarClass}`}
      >
        <div className="flex items-center gap-1.5 sm:absolute sm:left-1/2 sm:-translate-x-1/2">
          <button
            type="button"
            data-cursor-state="link"
            onClick={() => {
              playUiSound('click', soundEnabled);
              setContextMenu(null);
              setStartOpen((prev) => !prev);
            }}
            aria-label="Open Start Menu"
            className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
              startOpen
                ? isLightWp
                  ? 'bg-[#161115]/12'
                  : 'bg-white/20'
                : isLightWp
                  ? 'hover:bg-[#161115]/8'
                  : 'hover:bg-white/10'
            }`}
          >
            <LayoutGrid className="h-4 w-4 text-[#60A5FA]" />
          </button>

          <button
            type="button"
            data-cursor-state="link"
            onClick={() => toggleWindowFromTaskbar('explorer')}
            aria-label="Toggle Cursors Folder"
            className={`relative flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
              isLightWp ? 'hover:bg-[#161115]/8' : 'hover:bg-white/10'
            }`}
          >
            <Folder className="h-[18px] w-[18px] fill-[#F5C563] text-[#C88E1F]" />
            {openWindows.explorer && (
              <span
                style={{
                  backgroundColor: isLightWp
                    ? 'var(--acrylic-accent)'
                    : 'var(--acrylic-accent-text)',
                }}
                className={`absolute bottom-1 h-0.5 rounded-full transition-all duration-150 ${
                  minimizedWindows.explorer ? 'w-1.5 opacity-60' : 'w-3.5'
                }`}
              />
            )}
          </button>

          <button
            type="button"
            data-cursor-state="link"
            onClick={() => toggleWindowFromTaskbar('discord')}
            aria-label="Toggle Discord"
            className={`relative flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
              isLightWp ? 'hover:bg-[#161115]/8' : 'hover:bg-white/10'
            }`}
          >
            <MessageSquare className="h-4 w-4 text-[#818CF8]" />
            {openWindows.discord && (
              <span
                style={{
                  backgroundColor: isLightWp
                    ? 'var(--acrylic-accent)'
                    : 'var(--acrylic-accent-text)',
                }}
                className={`absolute bottom-1 h-0.5 rounded-full transition-all duration-150 ${
                  minimizedWindows.discord ? 'w-1.5 opacity-60' : 'w-3.5'
                }`}
              />
            )}
          </button>

          <button
            type="button"
            data-cursor-state="link"
            onClick={() => toggleWindowFromTaskbar('canvas')}
            aria-label="Toggle Signature & Crosshair"
            className={`relative flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
              isLightWp ? 'hover:bg-[#161115]/8' : 'hover:bg-white/10'
            }`}
          >
            <PenTool
              className="h-4 w-4"
              style={{
                color: isLightWp
                  ? 'var(--acrylic-accent-text-light)'
                  : 'var(--acrylic-accent-text)',
              }}
            />
            {openWindows.canvas && (
              <span
                style={{
                  backgroundColor: isLightWp
                    ? 'var(--acrylic-accent)'
                    : 'var(--acrylic-accent-text)',
                }}
                className={`absolute bottom-1 h-0.5 rounded-full transition-all duration-150 ${
                  minimizedWindows.canvas ? 'w-1.5 opacity-60' : 'w-3.5'
                }`}
              />
            )}
          </button>

          <button
            type="button"
            data-cursor-state="link"
            onClick={() => toggleWindowFromTaskbar('notepad')}
            aria-label="Toggle Notepad"
            className={`relative flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
              isLightWp ? 'hover:bg-[#161115]/8' : 'hover:bg-white/10'
            }`}
          >
            <FileText className="h-4 w-4 text-[#38BDF8]" />
            {openWindows.notepad && (
              <span
                style={{
                  backgroundColor: isLightWp
                    ? 'var(--acrylic-accent)'
                    : 'var(--acrylic-accent-text)',
                }}
                className={`absolute bottom-1 h-0.5 rounded-full transition-all duration-150 ${
                  minimizedWindows.notepad ? 'w-1.5 opacity-60' : 'w-3.5'
                }`}
              />
            )}
          </button>

          <button
            type="button"
            data-cursor-state="link"
            onClick={() => toggleWindowFromTaskbar('testbench')}
            aria-label="Toggle Cursor Test Bench"
            className={`relative flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
              isLightWp ? 'hover:bg-[#161115]/8' : 'hover:bg-white/10'
            }`}
          >
            <Target
              className="h-4 w-4"
              style={{
                color: isLightWp
                  ? 'var(--acrylic-accent-text-light)'
                  : 'var(--acrylic-accent-text)',
              }}
            />
            {openWindows.testbench && (
              <span
                style={{
                  backgroundColor: isLightWp
                    ? 'var(--acrylic-accent)'
                    : 'var(--acrylic-accent-text)',
                }}
                className={`absolute bottom-1 h-0.5 rounded-full transition-all duration-150 ${
                  minimizedWindows.testbench ? 'w-1.5 opacity-60' : 'w-3.5'
                }`}
              />
            )}
          </button>

          <button
            type="button"
            data-cursor-state="link"
            onClick={() => {
              playUiSound('open', soundEnabled);
              onOpenConfig('estados');
            }}
            aria-label="Open CursorLab Config"
            style={{
              color: isLightWp ? 'var(--acrylic-accent-text-light)' : '#FFFFFF',
            }}
            className="acrylic-accent-soft ml-1 inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Config</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 font-mono text-[11px] tabular-nums opacity-90 sm:gap-2">
          <button
            type="button"
            data-cursor-state="link"
            onClick={() => {
              playUiSound('click', soundEnabled);
              setStartOpen(false);
              setContextMenu(null);
              setWidgetsOpen((prev) => !prev);
            }}
            aria-label={widgetsOpen ? 'Close Widgets panel' : 'Open Widgets panel'}
            aria-expanded={widgetsOpen}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2 font-sans text-[11px] font-medium transition-colors ${
              widgetsOpen
                ? 'acrylic-accent-btn'
                : isLightWp
                  ? 'bg-[#161115]/8 text-[#161115] hover:bg-[#161115]/14'
                  : 'bg-white/10 text-white hover:bg-white/18'
            }`}
          >
            <CloudSun
              className="h-3.5 w-3.5"
              style={{
                color: widgetsOpen
                  ? '#FFFFFF'
                  : isLightWp
                    ? 'var(--acrylic-accent-text-light)'
                    : 'var(--acrylic-accent-text)',
              }}
            />
            <span className="hidden md:inline">Widgets</span>
          </button>

          <div className="hidden items-center gap-2 sm:flex">
            <ChevronUp className="h-3.5 w-3.5 opacity-60" />
            <button
              type="button"
              data-cursor-state="link"
              onClick={onToggleSound}
              aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
              title={soundEnabled ? 'Audio on' : 'Audio muted'}
              className={`rounded-md p-1 transition-colors ${
                isLightWp ? 'hover:bg-[#161115]/10' : 'hover:bg-white/12'
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="h-3.5 w-3.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5 opacity-60" />
              )}
            </button>
            <span>{clockText}</span>
            <span>EN</span>
          </div>
        </div>
      </footer>

      <WidgetsSidebar
        open={widgetsOpen}
        onClose={() => setWidgetsOpen(false)}
        wallpaperId={wallpaperId}
        onWallpaperChange={onWallpaperChange}
        customWallpaperUrl={customWallpaperUrl}
        onClearCustomWallpaper={onClearCustomWallpaper}
        onSoundClick={() => playUiSound('click', soundEnabled)}
      />
        </div>
      )}

      {showLockCurtain && (
        <WindowsLockScreen
          phase={sessionPhase}
          onPhaseChange={onSessionPhaseChange}
          wallpaperId={wallpaperId}
          wallpaperBgColor={wallpaper.bgColor}
          customWallpaperUrl={customWallpaperUrl}
          isLightWallpaper={isLightWp}
          profileName={profileName}
          profileAvatar={profileAvatar}
          onProfileChange={onProfileChange}
          soundEnabled={soundEnabled}
          onToggleSound={onToggleSound}
          onPlaySound={(kind) => playUiSound(kind, soundEnabled)}
        />
      )}

      {/* GPU-accelerated live custom cursor overlay */}
      <div
        ref={cursorNodeRef}
        aria-hidden="true"
        className={`pointer-events-none absolute top-0 left-0 z-[100] will-change-transform transition-opacity duration-100 ${
          customCursorVisible ? 'opacity-100' : 'opacity-0'
        }`}
        style={{ transform: 'translate3d(420px, 260px, 0)' }}
      >
        <CursorSprite
          state={activeStateId}
          mode={renderMode === 'classic' ? 'classic' : 'mascot'}
          size={cursorScale}
          frame={frame}
          customSrc={activeCustomSrc}
          showHotspot={showHotspot}
          hotspot={activeHotspot}
        />
      </div>
    </div>
  );
};
