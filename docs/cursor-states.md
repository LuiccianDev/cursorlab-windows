# Cursor States & Win32 Mapping

CursorLab models the 12 core pointer states used across Windows 10 and Windows 11. Each state includes a registry key under `HKCU\Control Panel\Cursors`, a Win32 resource constant, an `.inf` string identifier, a CSS equivalent for browser preview, a default hotspot on the `64 × 64` canvas, and a deterministic output filename.

## Complete 12-State Reference

| # | State | Registry Key | Win32 Constant | INF Key | CSS Cursor | Default Format | Default Hotspot (64×64) | Output File Base |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 01 | Normal Select | `Arrow` | `OCR_NORMAL (32512)` | `pointer` | `default` | `.cur` | `(3, 2)` | `01-Normal-Select` |
| 02 | Help Select | `Help` | `OCR_HELP (32651)` | `help` | `help` | `.cur` | `(3, 2)` | `02-Help-Select` |
| 03 | Working in Background | `AppStarting` | `OCR_APPSTARTING (32650)` | `work` | `progress` | `.ani` | `(2, 2)` | `03-Working-Background` |
| 04 | Busy | `Wait` | `OCR_WAIT (32514)` | `busy` | `wait` | `.ani` | `(32, 32)` | `04-Busy` |
| 05 | Precision Select | `Crosshair` | `OCR_CROSS (32515)` | `cross` | `crosshair` | `.cur` | `(32, 15)` | `05-Precision-Select` |
| 06 | Text Select | `IBeam` | `OCR_IBEAM (32513)` | `text` | `text` | `.ani` | `(7, 34)` | `06-Text-Select` |
| 07 | Handwriting | `NWPen` | `OCR_HANDWRITING (32631)` | `handwriting` | `cell` | `.cur` | `(4, 18)` | `07-Handwriting` |
| 08 | Unavailable | `No` | `OCR_NO (32648)` | `unavailable` | `not-allowed` | `.cur` | `(15, 45)` | `08-Unavailable` |
| 09 | Move | `SizeAll` | `OCR_SIZEALL (32646)` | `move` | `move` | `.cur` | `(32, 32)` | `09-Move` |
| 10 | Horizontal / Vertical Resize | `SizeWE / SizeNS` | `OCR_SIZEWE (32644)` | `horz` | `ew-resize` | `.cur` | `(32, 51)` | `10-Horizontal-Resize` |
| 11 | Diagonal Resize | `SizeNWSE / SizeNESW` | `OCR_SIZENWSE (32642)` | `dgn1` | `nwse-resize` | `.cur` | `(35, 40)` | `11-Diagonal-Resize` |
| 12 | Link Select | `Hand` | `OCR_HAND (32649)` | `link` | `pointer` | `.cur` | `(4, 9)` | `12-Link-Select` |

> **Note on export format:** Even though states 03, 04, and 06 have `defaultFormat: 'ani'` for metadata display, the actual exported file extension is derived from whether you have enabled an `.ani` sequence with **2 or more frames** for that state in **Sprites & Hotspot**. Otherwise, it exports as a clean static `.cur`.

## The 17-Slot Windows Scheme Mapping

Windows stores cursor schemes as a comma-separated list of **17 file paths** under `HKCU\Control Panel\Cursors\Schemes`. CursorLab maps your 12 files across all 17 slots automatically so no system cursor falls back to an unstyled default:

| Slot | Windows Role | Mapped CursorLab File |
| --- | --- | --- |
| 1 | Normal Select (`Arrow`) | `01-Normal-Select` |
| 2 | Help Select (`Help`) | `02-Help-Select` |
| 3 | Working in Background (`AppStarting`) | `03-Working-Background` |
| 4 | Busy (`Wait`) | `04-Busy` |
| 5 | Precision Select (`Crosshair`) | `05-Precision-Select` |
| 6 | Text Select (`IBeam`) | `06-Text-Select` |
| 7 | Handwriting (`NWPen`) | `07-Handwriting` |
| 8 | Unavailable (`No`) | `08-Unavailable` |
| 9 | Vertical Resize (`SizeNS`) | `10-Horizontal-Resize` *(shared)* |
| 10 | Horizontal Resize (`SizeWE`) | `10-Horizontal-Resize` *(shared)* |
| 11 | Diagonal Resize 1 (`SizeNWSE`) | `11-Diagonal-Resize` *(shared)* |
| 12 | Diagonal Resize 2 (`SizeNESW`) | `11-Diagonal-Resize` *(shared)* |
| 13 | Move (`SizeAll`) | `09-Move` |
| 14 | Alternate Select (`UpArrow`) | `01-Normal-Select` *(shared)* |
| 15 | Link Select (`Hand`) | `12-Link-Select` |
| 16 | Location Select (`Pin`) | `01-Normal-Select` *(shared)* |
| 17 | Person Select (`Person`) | `01-Normal-Select` *(shared)* |

## How Windows Decides Which State to Show

1. As you move the mouse over a window, Windows dispatches `WM_NCHITTEST` (to check whether the pointer is over a title bar, edge, corner, or client area) and `WM_SETCURSOR`.
2. The target application returns a cursor constant such as `IDC_IBEAM` (over text inputs), `IDC_HAND` (over hyperlinks), `IDC_CROSS` (over crop tools), or `IDC_WAIT` (during blocking work).
3. Windows resolves the corresponding file path from `HKCU\Control Panel\Cursors`, loads the `.cur` or `.ani` asset, aligns its hotspot `(x, y)` to the hardware pointer position, and composites it on the dedicated hardware cursor plane.

## Categories in the Catalog

- **Interaction**: Normal Select, Help Select, Link Select.
- **Windows**: Move, Horizontal / Vertical Resize, Diagonal Resize.
- **Editing**: Precision Select, Text Select, Handwriting.
- **System**: Working in Background, Busy, Unavailable.
