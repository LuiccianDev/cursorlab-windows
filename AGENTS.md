# AGENTS.md — CursorLab Windows Engineering & Design Guidelines

This document defines the architectural invariants, visual design standards, coding conventions, and verification workflow for contributing to **CursorLab Windows** (both human engineers and AI coding assistants).

---

## 1. Product & Architectural Overview

CursorLab Windows is a **client-side React 19 + TypeScript + Vite + Tailwind CSS v4** application with two primary views coordinated by `src/App.tsx`:

- **`desktop` view (`WindowsDesktopView`)**: Simulated Windows 11 environment featuring the Lock & Sign-In screen (`WindowsLockScreen`), wallpaper-adaptive Acrylic glass surfaces, draggable/resizable windows (including `CursorTestBenchWindow`), Widgets drawer (`WidgetsSidebar`), Start Menu, floating Inspector, and hardware-style custom cursor rendering (`CursorSprite`).
- **`config` view (`ConfigStudioView`)**: Five-tab authoring studio covering the 12-state catalog (`StateCatalogGrid`), sprite & hotspot calibration (`HotspotEditorPanel` + `BulkAndSheetTools`), pointer/wallpaper preferences, technical pipeline reference (`TechGuideSection`), and native Windows export/installation (`InfGenerator` + `WindowsInstallWizard`).

### Core Architectural Invariants (Do Not Break)

1. **Two-Stage Browser Storage**
   - `localStorage` (`cursorlab-windows-prefs-v3`, `cursorlab-pack-active-id-v1`) stores **only lightweight scalar preferences**. Never write base64 sprites or animation frames into `localStorage` (`App.tsx` intentionally strips `customSprites` and `customHotspots` to `{}` when persisting preferences).
   - `IndexedDB` (`cursorlab-packs-db`, store `packs`) stores full `CursorPack` objects (sprites, hotspots, and `.ani` frame arrays capped at `MAX_ANI_FRAMES = 16`).
2. **Normalized `64 × 64` Hotspot Coordinates**
   - All internal hotspot coordinates live on a normalized `64 × 64` grid (`SPRITE_SIZE = 64`, clamped to `[0, 63]`).
   - On-screen desktop rendering scales hotspots proportionally via `cursorScale / 64` using compositor-only `translate3d(...)`.
   - Export scaling uses `scaleHotspot(hotspot, 64, exportSize)` so changing preview scale or export size (`32`–`256 px`) never shifts click registration.
3. **Zero-Dependency Binary Encoding**
   - `.cur` (`encodePngToCur`), RIFF `ACON` `.ani` (`encodeCurFramesToAni`), STORE-mode `.zip` (`buildZipArchive` / `readZipArchive`), and Windows installer scripts (`generateWindowsInf`, `.ps1`, `.bat`) are implemented in pure TypeScript under `src/utils/`. Do not introduce bloated third-party archive or binary dependencies.
4. **Clean Desktop Arrival & Lock Curtain Transitions**
   - `SessionPhase` transitions cleanly through `'locked' → 'signin' → 'signing-in' → 'unlocking' → 'unlocked'` and reverse `'locking' → 'locked'` over `450 ms`.
   - While at rest in `'locked'`, `'signin'`, or `'signing-in'`, the desktop workspace stays unmounted; dual-layer mounting occurs only during active `'unlocking'` / `'locking'` transitions.
   - Desktop windows (including `testbench`) initialize closed on desktop arrival and open only through explicit user interaction or intentional launch triggers (`benchRequested`, `tourRequested`).
5. **Wallpaper-Adaptive Acrylic Glassmorphism**
   - Every built-in wallpaper in `src/data/wallpapers.ts` defines a `WallpaperAcrylicTheme` resolved by `getAcrylicTheme(...)` (with Crimson Chains as fallback for custom uploaded wallpapers).
   - Desktop surfaces (`Taskbar`, `Start Menu`, `Widgets`, `Inspector`, `Context Menu`) consume scoped `--acrylic-*` CSS variables and `.acrylic-*` utilities defined in `src/index.css`. Keep colors harmonious with the active wallpaper.

---

## 2. Design & Visual Craft Principles

- **Clarity Over Decoration**: Every UI control must serve a direct authoring or testing purpose. Avoid visual clutter, diagnostic telemetry banners, or decorative status badges.
- **Restrained Aesthetic**:
  - **Do NOT use**: neon glows, strong bloom, flashing animations, oversaturated rainbow palettes, or noisy badge pills.
  - **Prefer**: refined Acrylic glass where justified on desktop chrome, crisp borders, soft shadows, generous spacing, strong typographic hierarchy, and `font-mono tabular-nums` for coordinates, dimensions, FPS, and accuracy readouts.
- **English UI & Documentation**: Keep all user-facing labels, generated Windows scripts, `README.txt` exports, and repository documentation in crisp, natural English.

---

## 3. Motion & Accessibility Standards

- **GPU-Friendly Only**: Animate `transform` and `opacity` exclusively. Avoid animating layout properties (`width`, `height`, `top`, `left`) unless strictly required.
- **Purposeful Motion**: Transitions must communicate state (such as the 450 ms Lock curtain lift/drop or smooth target shifts in the Test Bench), never distract with continuous idle movement.
- **Reduced Motion**: Always honor `prefers-reduced-motion: reduce` (animation timers halt and CSS animations/transitions are neutralized in `src/index.css`).
- **Accessibility & Keyboard Support**:
  - Use semantic HTML (`button`, `label`, `select`, `main`, `aside`, `header`).
  - Provide visible focus outlines, descriptive `aria-label` attributes for icon controls, and proper ARIA states (`aria-pressed`, `aria-expanded`, `aria-disabled`, `role="tablist"` / `role="tab"`).
  - Never use `window.alert`, `window.confirm`, or `window.open` (the app runs inside preview iframes).

---

## 4. Code Quality & TypeScript Conventions

- **Strict TypeScript**: Keep `npm run lint` (`tsc --noEmit`) error-free at all times. Avoid `any`; model state unions (`CursorStateId`, `SessionPhase`, `DesktopWindowId`, `ImportToolTab`) explicitly.
- **Modular Components & Pure Utilities**:
  - Place stateless binary, geometric, parsing, and image-slicing algorithms in `src/utils/` so they remain unit-testable without a DOM where possible.
  - Keep React components functional, focused, and responsive.
- **Tailwind CSS v4**: Style exclusively with Tailwind utility classes and the centralized tokens in `src/index.css`. Avoid ad-hoc CSS files or unnecessary inline styles (reserve `style={{ ... }}` for dynamic coordinates, window rects, and scoped CSS custom properties).
- **Safe Local Input Handling**:
  - Validate MIME types and file sizes (`<= 1.5 MB` per uploaded image) before storing data URLs.
  - Sanitize imported pack names (`sanitizePackName`), clamp hotspots (`0–63`), clamp FPS (`2–24`), and reject unsafe URLs in `parsePackBackup` and `parsePreferences`.

---

## 5. Testing & Verification Workflow

### Unit Test Rules

- Every test file lives alongside its module (`src/**/*.test.ts`).
- **Critical Import Rule**: Always write tests with Node's built-in test API:
  ```ts
  import test from 'node:test';
  import assert from 'node:assert/strict';
  ```
  **Never** import from `'bun:test'`. `tsc --noEmit` type-checks all `.test.ts` files against `@types/node`, and `'bun:test'` is not installed as a TypeScript type package.

### Required Verification Before Completing Changes

Run all three checks after code modifications:

```bash
# 1. TypeScript type-check (must exit 0)
npm run lint

# 2. Production Vite bundle (must exit 0)
npm run build

# 3. Full unit test suite (currently 39 tests across 9 suites)
bun test
```

### Runtime & Environment Guardrails

- Dev server must bind to port `3000` (`vite --port=3000 --host=0.0.0.0`).
- Never hardcode secrets or API keys; document any environment variables in `.env.example`.
- Keep `metadata.json` and `index.html` title/description synchronized; do not rename the app once established.
