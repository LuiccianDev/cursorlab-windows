# CursorLab Windows

Interactive Windows 11 desktop playground and configuration studio for designing, importing, calibrating hotspots, testing live click accuracy, and exporting native 12-state cursor packs (`.cur` / `.ani` / `.zip`) for Windows 10 and Windows 11.

Everything runs **100% client-side** in the browser with zero server uploads and zero third-party binary encoding dependencies.

---

## Core Workflow

CursorLab Windows connects cursor authoring and real-world OS testing into one continuous loop:

1. **Import & Author in Studio**
   - **Bulk Auto-Map (12)**: Drop multiple PNG, SVG, WebP, GIF, or JPEG files at once to auto-map them to the 12 Windows cursor states by registry name, numeric prefix, or creator aliases—complete with duplicate conflict warnings, per-file overrides, and optional auto-hotspot calibration.
   - **Grid & Horizontal-Strip Sprite-Sheet Slicer**: Slice sprite sheets into animated `.ani` frames (up to 16 frames, 2–24 FPS) using strip/grid presets or custom rows and columns, empty transparent cell skipping, a live numbered grid overlay, animated loop preview, and frame-1 hotspot detection.
   - **64×64 Hotspot Calibrator**: Click, drag, or nudge hotspots with keyboard arrows (`Shift + Arrow` for 4 px steps), toggle light/dark/grid backdrops, or run pixel-based auto-detection across all 12 states.

2. **Test Live on the Simulated Windows 11 Desktop**
   - **Lock & Sign-In Experience**: Opens with a Windows 11 Lock Screen and Sign-In card featuring a smooth 450 ms vertical curtain transition (including reverse locking from the Start Menu) and an editable local profile.
   - **Wallpaper-Adaptive Acrylic Glass**: Taskbar, Start Menu, Widgets drawer, floating Inspector, and context menu automatically adapt their Acrylic tint, border highlights, and accent tokens to match the active wallpaper.
   - **Cursor Test Bench & Live Pack Switcher**: Switch cursor packs straight from the Desktop Inspector or the **Cursor Test Bench** window, measure real click registration in the **Hotspot Click-Accuracy Arena** (Standard `±10 px` / Fine `±6 px`), and verify every cursor across the **All-12-States Live Sweep**.

3. **Export Native Windows 10/11 Packs**
   - Encodes standards-compliant static `.cur` and RIFF `ACON` `.ani` binaries directly in memory at `32`–`256 px`.
   - Packages all 12 cursors (mapped across all 17 Windows scheme slots), one-click `Install.bat` / `Install.ps1`, one-click `Uninstall.bat` / `Uninstall.ps1`, classic `Install.inf`, `README.txt`, and an editable `cursorlab-backup.json` into a native STORE-mode `.zip` archive.

---

## Quick Start

```bash
# Install dependencies
npm install

# Start the development server on http://localhost:3000
npm run dev

# Run TypeScript type checking
npm run lint

# Run the unit test suite (39 tests across 9 files)
bun test

# Build for production
npm run build
```

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| UI Framework | React 19 + TypeScript |
| Build Tool | Vite 8 |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`) + scoped `--acrylic-*` CSS tokens |
| Icons | Lucide React |
| Client Persistence | `IndexedDB` (packs, sprites, `.ani` frames) + `localStorage` (lightweight UI preferences) |
| Binary Encoding | Pure TypeScript (`Canvas 2D`, `Uint8Array`, `DataView`) — `.cur`, `.ani`, `.zip` |
| Tests | `node:test` + `node:assert/strict` executed with `bun test` |

---

## Documentation

Detailed guides live in [`docs/`](./docs/README.md):

| Guide | Topics Covered |
| --- | --- |
| [Documentation Hub](./docs/README.md) | Overview, workspace layout, development commands, and privacy model |
| [Architecture](./docs/architecture.md) | System diagram, two-stage storage, adaptive Acrylic theming, `WM_NCHITTEST` pointer detection, and normalized `64×64` hotspot math |
| [Customization & Export Pipeline](./docs/customization-and-export.md) | Bulk auto-mapping, sprite-sheet slicing, `.ani` jiffies math, `.cur`/`.ani`/`.zip` binary layouts, Test Bench verification, and JSON backups |
| [Cursor States & Win32 Mapping](./docs/cursor-states.md) | All 12 cursor states, registry keys, `OCR_*` constants, CSS equivalents, default hotspots, and 17-slot Windows scheme mapping |
| [Windows 10/11 Installation](./docs/windows-installation.md) | One-click `Install.bat`, manual `Install.inf`, uninstall/restore steps, DPI scaling, and troubleshooting FAQ |
| [Engineering & Agent Guidelines](./AGENTS.md) | Coding conventions, visual design & motion principles, architectural invariants, and testing rules |

---

## Privacy & Local-First Design

CursorLab Windows never sends cursor artwork, wallpapers, or profile data to an external server:

- **Preferences** (`wallpaperId`, `renderMode`, `cursorScale`, `frameMs`, `showHotspot`, `soundEnabled`, profile display name/avatar) are saved in `localStorage`.
- **Cursor Packs** (custom sprites, calibrated hotspots, and `.ani` frame arrays) are saved locally in `IndexedDB`.
- **Exports** generate `.cur`, `.ani`, Windows installer scripts, and `.zip` archives entirely inside the browser.
