# Customization & Export Pipeline

This guide explains how CursorLab handles custom artwork, hotspot calibration, animated `.ani` sequences, binary file generation, and portable pack backups.

## Uploading Custom Sprites

In **CursorLab Config → Sprites & Hotspot**:

- Select any of the 12 states (or jump directly from the **12 States** detail inspector via **Edit sprite & hotspot**).
- Drag and drop an image onto the upload card or click **Upload PNG / SVG**.
- Supported MIME types: `image/png`, `image/svg+xml`, `image/webp`, `image/gif`, `image/jpeg`.
- Maximum size: **1.5 MB** per image.
- Artwork is stored locally in `IndexedDB` as a data URL and scaled proportionally with `imageSmoothingQuality = 'high'` when exported.

**Recommended artwork specs:** Use square, transparent PNG or SVG assets at `256 × 256 px` or larger so exporting at `64`, `96`, `128`, or `256 px` remains crisp.

## Calibrating Hotspots

The **hotspot** is the single pixel coordinate Windows treats as the exact click point.

You have four ways to calibrate it:

1. **Click or drag** directly on the magnified `64 × 64` Hotspot Grid.
2. **Keyboard arrow keys** while the grid is focused (`Arrow` = `1 px`, `Shift + Arrow` = `4 px`).
3. **Axis sliders** for explicit `X` and `Y` control (`0–63`).
4. **Auto-adjust / Adjust all 12**: Runs `src/utils/hotspotDetector.ts` on a `256 × 256` offscreen canvas to locate the visual anchor automatically:
   - *Normal, Help, Working, Link, Handwriting*: top-left opaque tip search.
   - *Busy*: canvas center `(32, 32)`.
   - *Precision*: bright reticle vertical/horizontal intersection.
   - *Text*: crimson/rose I-beam vertical stem and serif midpoint.
   - *Unavailable*: symmetry center of the prohibition circle.
   - *Move*: bounding center of the directional arrows.
   - *Resize H / Diagonal*: shaft midpoint along the arrow axis.

Use the **Grid / Light / Dark** backdrop toggle to verify edge visibility on light or dark artwork, then click the red center dot on the **Live accuracy target** (bullseye) to measure pixel offset (`Δx`, `Δy`, Euclidean distance).

## Building Animated Cursors (`.ani`)

Any state can be exported as a real Windows animated cursor:

1. Under **Frame-by-frame animation (.ANI)**, click **Add frames** and select 2 to 16 images in sequence.
2. Reorder frames with the left/right arrows or remove individual frames with `×`.
3. Confirm **Export as .ani** is checked (automatically enabled when 2+ frames are added).
4. Adjust **Playback speed** from `2` to `24 FPS`.

### Jiffies Conversion

Windows `.ani` files specify frame duration in **jiffies**, where `1 jiffy = 1/60 second`:

```text
jifRate = max(1, round(60 / fps))
```

Examples:
- `6 FPS` → `10 jiffies` (`167 ms/frame`)
- `8 FPS` → `8 jiffies` (`133 ms/frame`)
- `12 FPS` → `5 jiffies` (`83 ms/frame`)
- `24 FPS` → `3 jiffies` (`50 ms/frame`)

## Binary File Formats

All binary encoders live under `src/utils/` with zero third-party dependencies.

### Static `.cur` (`encodePngToCur`)

Each `.cur` wraps a resized PNG payload in a standard 22-byte Windows cursor header:

- `ICONDIR` (6 bytes): `reserved = 0`, `type = 2` (cursor), `count = 1`.
- `ICONDIRENTRY` (16 bytes): `width` (`0` represents `256`), `height` (`0` represents `256`), `colorCount = 0`, `reserved = 0`, `hotspotX` (uint16 LE), `hotspotY` (uint16 LE), `bytesInRes` (uint32 LE), `imageOffset = 22` (uint32 LE).
- Raw PNG bytes immediately following byte 22.

### Animated `.ani` (`encodeCurFramesToAni`)

Each `.ani` uses the Microsoft RIFF `ACON` container format:

```text
RIFF ('ACON')
 ├── 'anih' (36-byte ANIHEADER: cFrames, cSteps, JifRate, flags = AF_ICON)
 ├── 'rate' (4 bytes × cFrames: uniform jiffy rate per frame)
 └── LIST ('fram')
      ├── 'icon' (<.cur frame 1>, padded to even byte length)
      ├── 'icon' (<.cur frame 2>, padded to even byte length)
      └── ...
```

### Archive `.zip` (`buildZipArchive` / `readZipArchive`)

Packs all 12 cursor binaries, all 5 installer/uninstaller scripts, `README.txt`, and `cursorlab-backup.json` into a standard **STORE-mode (compression method 0)** ZIP archive with UTF-8 filenames and computed CRC-32 checksums. It extracts natively in Windows Explorer, macOS Archive Utility, 7-Zip, and `unzip`.

## Export Resolutions

Supported sizes: `32`, `48`, `64`, `96`, `128`, and `256 px`.

- **`32 px` – `48 px`**: Classic Windows compact sizing.
- **`64 px`** *(default)*: Crisp balance for 1080p and 1440p displays.
- **`96 px` – `128 px`**: Sharp on 4K/HiDPI screens or screen recordings.
- **`256 px`**: Maximum `.cur` dimension (stored as `0` in `ICONDIRENTRY`).

## Editable Pack Backups

Every exported `.ZIP` includes `cursorlab-backup.json` (`schema: "cursorlab-pack-v1"`), containing:

- Sanitized pack name and export timestamp
- `customSprites` (validated image data URLs)
- `customHotspots` (clamped `0–63` coordinates)
- `animations` (enabled flag, clamped `2–24 FPS`, frame arrays up to 16 frames)

To restore or continue editing on another browser or device, open **Export & Install**, click **Import .ZIP**, and pick either the exported `.ZIP` or the standalone `.JSON` backup file. Invalid fields and oversized/unsafe URLs are rejected safely during import.
