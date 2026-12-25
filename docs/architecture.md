# Architecture

CursorLab Windows is a client-side React + TypeScript application built on Vite and Tailwind CSS v4. It requires no backend database or user account to design, calibrate, and export Windows cursor packs.

## System Overview

```text
┌────────────────────────────────────────────────────────────────────────┐
│                              Browser Storage                           │
│   localStorage (UI preferences)      IndexedDB (cursorlab-packs-db)    │
│   • wallpaperId, renderMode          • Multi-pack library              │
│   • cursorScale, frameMs             • Custom sprites (data URLs)      │
│   • showHotspot, soundEnabled        • Custom hotspots (64×64 coords)  │
│   • profileName, profileAvatar       • .ani frame sequences + FPS      │
│   • activePackId                                                       │
└───────────────────────────────┬────────────────────────────────────────┘
                                │
                                ▼
┌────────────────────────────────────────────────────────────────────────┐
│                               App.tsx                                  │
│   • Hydrates packs from IndexedDB on boot                              │
│   • Manages sessionPhase ('locked' → 'signin' → 'signing-in' →         │
│     'unlocking' → 'unlocked' and reverse 'locking' curtain drop)       │
│   • Manages detectedState / lockedStateId / animation frame tick       │
│   • Switches between 'desktop' and 'config' views (Esc returns)        │
└───────────────────┬────────────────────────────────┬───────────────────┘
                    │                                │
                    ▼                                ▼
┌─────────────────────────────────┐  ┌───────────────────────────────────┐
│      WindowsDesktopView         │  │         ConfigStudioView          │
│  • 450 ms Lock curtain overlay  │  │  • Sidebar + active pack switcher │
│  • Adaptive Acrylic chrome      │  │  • 12 States + Detail Inspector   │
│  • Clean desktop on arrival     │  │  • Bulk Auto-Map & Sheet Slicer   │
│  • Cursor Test Bench window     │  │  • Sprites, .ani & Hotspot Grid   │
│  • Draggable/resizable windows  │  │  • Pointer & Wallpapers           │
│  • Inspector + Pack Switcher    │  │  • How It Works & Export Wizard   │
└───────────────┬─────────────────┘  └─────────────────┬─────────────────┘
                │                                      │
                │  Live Desktop ↔ Studio loop          ▼
                │  (benchRequested / initialImportTool)
                │                    ┌───────────────────────────────────┐
                └───────────────────▶│   Zero-Dependency Binary Engine   │
                                     │   • spriteImport (bulk & slicer)  │
                                     │   • Canvas resize → PNG bytes     │
                                     │   • encodePngToCur (.cur)         │
                                     │   • encodeCurFramesToAni (.ani)   │
                                     │   • generateWindowsInf / .ps1/.bat│
                                     │   • buildZipArchive (.zip STORE)  │
                                     └───────────────────────────────────┘
```

## Two-Stage Storage Strategy

To avoid `localStorage` quota errors caused by base64 animation frames:

1. **`localStorage` (`cursorlab-windows-prefs-v3`)**: Stores only small scalar preferences (`wallpaperId`, `renderMode`, `cursorScale`, `frameMs`, `showHotspot`, `widgetCollapsed`, `soundEnabled`, `profileName`, `profileAvatar`, optional `customWallpaperDataUrl`), plus `cursorlab-pack-active-id-v1` for the selected pack ID. When saving preferences, `customSprites` and `customHotspots` are deliberately stripped to `{}`.
2. **`IndexedDB` (`cursorlab-packs-db`, object store `packs`)**: Stores full `CursorPack` records keyed by `id`, including custom sprite data URLs, calibrated hotspot overrides, and multi-frame `.ani` sequences (up to 16 frames per state, 1.5 MB max per uploaded file).

## Wallpaper-Adaptive Acrylic Glassmorphism

Every built-in wallpaper in `src/data/wallpapers.ts` declares a `WallpaperAcrylicTheme` resolved by `getAcrylicTheme(wallpaperId, hasCustomWallpaper)` (falling back to the Crimson Chains palette for custom uploaded wallpapers):

- `WindowsDesktopView` binds the resolved palette onto scoped `--acrylic-*` CSS custom properties on the desktop stage container.
- `.acrylic-panel`, `.acrylic-bar-dark`, `.acrylic-bar-light`, `.acrylic-chip-*`, `.acrylic-accent-btn`, `.acrylic-accent-soft`, and `.acrylic-input` in `src/index.css` style the **Taskbar**, **Start Menu**, **Widgets Drawer**, **Floating Inspector**, and **Context Menu** with cohesive backdrop blur and subtle edge highlights that adapt automatically as wallpapers change.

## Connected Studio ↔ Desktop Testing Loop

`App.tsx` coordinates two lightweight handoff signals so authoring and verification stay one click apart:

- **Studio → Desktop Test Bench (`benchRequested`)**: Clicking **Desktop Test Bench** (or the post-import shortcut in Bulk Auto-Map / Sprite-Sheet Slicer) clears any locked cursor state, optionally primes `detectedState` with the freshly sliced state, ensures the custom pointer isn't disabled, switches to `desktop`, and opens `CursorTestBenchWindow`.
- **Desktop Test Bench → Studio Importers (`initialImportTool`)**: Clicking **Bulk import** or **Slice .ani sheet** inside `CursorTestBenchWindow` switches to `config` on the `Sprites & Hotspot` tab and opens the requested importer tab directly.
- **Live Pack Switching**: Both the Desktop **Inspector** and **Cursor Test Bench** expose the full IndexedDB pack list so you can compare packs live across windows and click targets without leaving the desktop.

## State Detection on the Desktop Playground

The simulated desktop mirrors how Windows decides which cursor to display:

- Each interactive element declares a `data-cursor-state="<id>"` attribute (for example `text` on inputs, `link` on buttons, `move` on window title bars, `handwrite` on the drawing canvas).
- On pointer movement, `handleStagePointerMove` reads the nearest `[data-cursor-state]` ancestor and updates `detectedState`.
- On window bodies, `detectResizeEdge` runs a 10 px border hit-test (mirroring Win32 `WM_NCHITTEST`) and maps corners to `resize-diag` and edges to `resize-h`.
- If the user clicks a state card to lock it (`lockedStateId`), the locked state overrides hover detection until unlocked.

## Normalized Hotspot Coordinate System

All internal hotspots are stored on a normalized **`64 × 64 px`** canvas (`SPRITE_SIZE = 64`), clamped to `[0, 63]`:

- **On screen (desktop preview)**: Scaled by `cursorScale / SPRITE_SIZE` and applied via compositor-only `transform: translate3d(x - hx * ratio, y - hy * ratio, 0)`.
- **During export**: `scaleHotspot(hotspot, 64, exportSize)` scales coordinates proportionally to the chosen output size (`32`, `48`, `64`, `96`, `128`, or `256 px`) and clamps to `[0, exportSize - 1]`.

Because hotspots are normalized, changing your preview size or export resolution never breaks click alignment.

## Motion & Accessibility

- Animations only drive GPU-composited properties (`transform`, `opacity`), including the 450 ms Lock/Sign-In vertical curtain lift (`unlocking`) and reverse drop (`locking`).
- `prefers-reduced-motion: reduce` halts the preview frame timer and disables CSS transitions/animations globally in `src/index.css`.
- The Hotspot Grid supports full keyboard control (`ArrowLeft`, `ArrowRight`, `ArrowUp`, `ArrowDown`, plus `Shift` for 4 px steps).
- Interactive buttons, tabs, and accordions expose semantic roles (`tablist`, `tab`, `checkbox`, `aria-expanded`, `aria-pressed`) and visible focus outlines.
