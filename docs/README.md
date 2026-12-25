# CursorLab Windows — Documentation

Welcome to the CursorLab Windows documentation. CursorLab is a client-side playground and configuration studio for previewing, customizing, calibrating hotspots, and exporting native 12-state custom cursor packs for Windows 10 and Windows 11.

Everything runs directly in the browser with zero server uploads and zero external binary encoding dependencies.

## Documentation Index

| Guide | What it covers |
| --- | --- |
| [Project Overview](../README.md) | Repository overview, core workflow, quick start, and tech stack |
| [Engineering & Agent Guidelines](../AGENTS.md) | Architectural invariants, visual design craft, motion rules, and test conventions |
| [Architecture](./architecture.md) | App views, component structure, adaptive Acrylic theming, two-stage persistence, coordinate math, and export pipeline |
| [Cursor States & Win32 Mapping](./cursor-states.md) | Complete reference for all 12 states, registry keys, `OCR_*` constants, CSS equivalents, default hotspots, and the 17-slot Windows scheme |
| [Customization & Export Pipeline](./customization-and-export.md) | Bulk filename auto-mapping, grid/strip sprite-sheet slicing, `.ani` encoding, auto hotspot detection, Test Bench verification, `.cur`/`.zip` formats, and backups |
| [Windows 10/11 Installation](./windows-installation.md) | One-click `Install.bat`, manual `Install.inf`, uninstall/restore steps, DPI scaling, and troubleshooting FAQ |

## Quick Overview

CursorLab Windows provides two interconnected views:

1. **Windows 11 Lock, Sign-In & Desktop (`desktop` view)**:
   - Opens with a full-screen Lock Screen (live clock & date) that reveals the Sign-In card with an editable local profile (display name + avatar preset or photo upload), lifting with a smooth 450 ms vertical curtain transition onto a clean desktop with no auto-opened windows. A **Lock** button in the Start Menu plays the reverse curtain drop without losing open windows.
   - Applies wallpaper-adaptive **Acrylic glassmorphism** across the Taskbar, Start Menu, Widgets drawer, Inspector, and context menu.
   - Includes a live **Pack Switcher** in the Inspector and the **Cursor Test Bench** window (Hotspot Click-Accuracy Arena + All-12-States Live Sweep + direct links back to Studio's Bulk and Sprite-Sheet importers).
2. **CursorLab Config Studio (`config` view)**: A structured workspace with five sections:
   - **12 States**: Filterable state catalog paired with a live detail inspector (usage, Win32 mapping, shared slot notes, hover preview pad).
   - **Sprites & Hotspot**: **Bulk auto-map (12)** multi-file importer with filename matching and conflict overrides, **Grid & Horizontal-Strip Sprite-Sheet Slicer** for `.ani` animations, single-file PNG/SVG/WebP/GIF upload, frame-by-frame `.ani` sequence editor, magnified 64×64 hotspot grid with keyboard arrow nudging, auto-detection, and direct launch to the Desktop Test Bench.
   - **Pointer & Wallpapers**: Pointer mode (Character / Classic / Off), visual cursor scale, `.ani` preview speed, hotspot crosshair toggle, sound toggle, and built-in or custom wallpapers.
   - **How It Works**: Explanation of the native Windows cursor pipeline, `.ZIP` contents breakdown, approach comparison table, and reference video.
   - **Export & Install**: Resolution selector (`32`–`256 px`), full script preview (`Install.inf`, `Install.bat`, `Install.ps1`, `Uninstall.bat`, `Uninstall.ps1`, `README.txt`), `.ZIP` / `.JSON` import/export, interactive step-by-step installation wizard, and troubleshooting FAQ.

## Local Development

```bash
# Install dependencies
npm install

# Start the Vite dev server on port 3000
npm run dev

# Type-check with TypeScript
npm run lint

# Run unit tests (39 tests across 9 suites)
bun test

# Build for production
npm run build
```

## Project Layout

```text
├── README.md                      # Repository overview and quick start
├── AGENTS.md                      # Engineering, design, and agent guidelines
├── docs/                          # Modular Markdown documentation
├── public/                        # Static assets (default cursor PNGs, wallpapers, video)
├── src/
│   ├── App.tsx                    # Top-level state, pack library hydration, Desktop ↔ Studio loop
│   ├── index.css                  # Tailwind v4 tokens, Acrylic glass classes, backdrop grids, reduced motion
│   ├── data/
│   │   ├── cursorStates.ts        # 12-state definitions, Win32 constants, hotspots
│   │   ├── wallpapers.ts          # Built-in desktop wallpapers & adaptive Acrylic theme tokens
│   │   └── wallpapers.test.ts     # Unit tests for wallpaper Acrylic palettes
│   ├── components/
│   │   ├── WindowsDesktopView.tsx # Full-screen interactive desktop playground & pack switcher
│   │   ├── WindowsLockScreen.tsx  # Windows 11 Lock & Sign-In screen (450 ms vertical curtain)
│   │   ├── CursorTestBenchWindow.tsx # Desktop Hotspot Click-Accuracy Arena & All-12-States Live Sweep
│   │   ├── ConfigStudioView.tsx   # Configuration studio shell & sidebar
│   │   ├── StateCatalogGrid.tsx   # 12-state catalog + detail inspector panel
│   │   ├── HotspotEditorPanel.tsx # Sprite uploader, .ani editor, hotspot grid, bullseye
│   │   ├── BulkAndSheetTools.tsx  # Bulk filename auto-mapper & grid/strip sprite-sheet slicer
│   │   ├── TechGuideSection.tsx   # Windows pipeline guide & .ZIP contents table
│   │   ├── InfGenerator.tsx       # Pack export, script previewer, backup import
│   │   ├── WindowsInstallWizard.tsx # Step-by-step setup wizard & troubleshooting FAQ
│   │   ├── CursorSprite.tsx       # Renders mascot/classic/custom cursor + hotspot overlay
│   │   ├── DesktopWallpaper.tsx   # Wallpaper renderer
│   │   └── WidgetsSidebar.tsx     # Desktop Acrylic widgets drawer (weather, notes, clock)
│   └── utils/
│       ├── spriteImport.ts        # Filename auto-mapping, sprite-sheet cell slicing, alpha check
│       ├── cursorExport.ts        # .cur encoder, .inf/.ps1/.bat/README generators, window math
│       ├── aniEncoder.ts          # RIFF ACON .ani binary encoder & jiffy conversion
│       ├── zipBuilder.ts          # Zero-dependency STORE-mode ZIP builder/reader
│       ├── hotspotDetector.ts     # Pixel-based automatic hotspot detection
│       ├── packStorage.ts         # IndexedDB multi-pack store & JSON backup serializer
│       ├── preferences.ts         # Lightweight localStorage workspace preferences
│       ├── widgetsData.ts         # Open-Meteo WMO mapping, quick notes, saved city parsing
│       ├── soundEffects.ts        # Optional Web Audio UI click feedback
│       └── *.test.ts              # Unit tests (node:test + node:assert/strict via bun test)
```

## Privacy & Offline Design

CursorLab stores all data strictly on your device:

- Lightweight UI preferences live in `localStorage`.
- Cursor packs, uploaded sprites, and `.ani` frame sequences live in `IndexedDB`.
- Exporting `.cur`, `.ani`, installer scripts, and `.zip` archives runs entirely inside your browser via Canvas and `Uint8Array` / `DataView`.
