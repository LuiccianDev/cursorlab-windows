import {
  CURSOR_STATES,
  CursorFormat,
  CursorStateId,
} from '../data/cursorStates';

export interface WindowRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type ResizeEdge =
  | 'none'
  | 'left'
  | 'right'
  | 'top'
  | 'bottom'
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right';

export interface InfGenerationOptions {
  packName: string;
  folderName?: string;
  formats?: Partial<Record<CursorStateId, CursorFormat>>;
}

/**
 * Sanitizes a user-provided cursor pack name so it is safe inside Windows .INF paths and registry keys.
 */
export function sanitizePackName(raw: string): string {
  const trimmed = raw.trim().replace(/[<>:"/\\|?*]+/g, '');
  return trimmed.length > 0 ? trimmed.slice(0, 40) : 'MyCursorPack';
}

function psSingleQuote(value: string): string {
  return value.replace(/'/g, "''");
}

function resolveCursorFileNames(
  formats?: Partial<Record<CursorStateId, CursorFormat>>,
): Record<CursorStateId, string> {
  const fileNames = {} as Record<CursorStateId, string>;
  for (const state of CURSOR_STATES) {
    const format = formats?.[state.id] ?? state.defaultFormat;
    fileNames[state.id] = `${state.fileBase}.${format}`;
  }
  return fileNames;
}

/**
 * Builds a complete, valid Windows Install.inf script that registers all 12 cursor states
 * into HKCU\Control Panel\Cursors\Schemes when the user right-clicks and selects "Install".
 */
export function generateWindowsInf(options: InfGenerationOptions): string {
  const safeName = sanitizePackName(options.packName);
  const safeFolder = sanitizePackName(options.folderName ?? safeName);

  const fileNames = resolveCursorFileNames(options.formats);

  // Exact Windows scheme order (17 comma-separated slots).
  const schemeOrder = [
    `%10%\\%CUR_DIR%\\%pointer%`, // 1 Normal
    `%10%\\%CUR_DIR%\\%help%`, // 2 Help
    `%10%\\%CUR_DIR%\\%work%`, // 3 Working in Background
    `%10%\\%CUR_DIR%\\%busy%`, // 4 Busy
    `%10%\\%CUR_DIR%\\%cross%`, // 5 Precision Select
    `%10%\\%CUR_DIR%\\%text%`, // 6 Text Select
    `%10%\\%CUR_DIR%\\%handwriting%`, // 7 Handwriting
    `%10%\\%CUR_DIR%\\%unavailable%`, // 8 Unavailable
    `%10%\\%CUR_DIR%\\%horz%`, // 9 Vertical Resize (shared fallback)
    `%10%\\%CUR_DIR%\\%horz%`, // 10 Horizontal Resize
    `%10%\\%CUR_DIR%\\%dgn1%`, // 11 Diagonal Resize 1
    `%10%\\%CUR_DIR%\\%dgn1%`, // 12 Diagonal Resize 2 (shared fallback)
    `%10%\\%CUR_DIR%\\%move%`, // 13 Move
    `%10%\\%CUR_DIR%\\%pointer%`, // 14 Alternate Select
    `%10%\\%CUR_DIR%\\%link%`, // 15 Link Select
    `%10%\\%CUR_DIR%\\%pointer%`, // 16 Location Select
    `%10%\\%CUR_DIR%\\%pointer%`, // 17 Person Select
  ].join(',');

  const lines = [
    '; Automatic custom cursor scheme installer for Windows 10 / 11',
    `; Pack: ${safeName}`,
    '; Usage: Right-click this file -> Show more options -> Install -> Mouse Properties -> Pointers',
    '',
    '[Version]',
    'signature="$CHICAGO$"',
    '',
    '[DefaultInstall]',
    'CopyFiles = Scheme.Cur',
    'AddReg    = Scheme.Reg',
    '',
    '[DestinationDirs]',
    'Scheme.Cur = 10,"%CUR_DIR%"',
    '',
    '[Scheme.Reg]',
    `HKCU,"Control Panel\\Cursors\\Schemes","%SCHEME_NAME%",,"${schemeOrder}"`,
    '',
    '[Scheme.Cur]',
    ...CURSOR_STATES.map((s) => `"${fileNames[s.id]}"`),
    '',
    '[Strings]',
    `CUR_DIR     = "Cursors\\${safeFolder}"`,
    `SCHEME_NAME = "${safeName}"`,
    ...CURSOR_STATES.map((s) => `${s.infKey.padEnd(11, ' ')} = "${fileNames[s.id]}"`),
    '',
  ];

  return lines.join('\r\n');
}

/**
 * Generates a no-admin PowerShell 5.1+ installer that copies all 12 cursors to
 * %LOCALAPPDATA%\CursorLab\Cursors\<Pack>, registers HKCU scheme + active cursor slots,
 * and calls Win32 SystemParametersInfo(SPI_SETCURSORS) for instant live activation.
 */
export function generateInstallPs1(options: InfGenerationOptions): string {
  const safeName = sanitizePackName(options.packName);
  const safeFolder = sanitizePackName(options.folderName ?? safeName);
  const fileNames = resolveCursorFileNames(options.formats);
  const qName = psSingleQuote(safeName);
  const qFolder = psSingleQuote(safeFolder);

  const fileListLiteral = CURSOR_STATES.map(
    (s) => `  '${psSingleQuote(fileNames[s.id])}'`,
  ).join(',\r\n');

  const lines = [
    '# CursorLab Windows 10 / 11 One-Click Auto-Apply Installer',
    `# Pack: ${safeName}`,
    '# Installs into %LOCALAPPDATA% (no admin prompt required) and applies immediately.',
    '',
    "$ErrorActionPreference = 'Stop'",
    `$PackName = '${qName}'`,
    `$TargetDir = Join-Path $env:LOCALAPPDATA 'CursorLab\\Cursors\\${qFolder}'`,
    '',
    '$RequiredFiles = @(',
    fileListLiteral,
    ')',
    '',
    'Write-Host ""',
    'Write-Host "============================================" -ForegroundColor Magenta',
    'Write-Host "  CursorLab Windows Installer: $PackName" -ForegroundColor White',
    'Write-Host "============================================" -ForegroundColor Magenta',
    'Write-Host ""',
    '',
    'foreach ($f in $RequiredFiles) {',
    '  $src = Join-Path $PSScriptRoot $f',
    '  if (-not (Test-Path -LiteralPath $src)) {',
    '    Write-Host "ERROR: Missing file: $f" -ForegroundColor Red',
    '    Write-Host "Please extract the entire .ZIP folder first before running Install.bat." -ForegroundColor Yellow',
    '    exit 1',
    '  }',
    '}',
    '',
    'New-Item -ItemType Directory -Path $TargetDir -Force | Out-Null',
    'foreach ($f in $RequiredFiles) {',
    '  Copy-Item -LiteralPath (Join-Path $PSScriptRoot $f) -Destination (Join-Path $TargetDir $f) -Force',
    '}',
    'Write-Host "[1/3] Copied 12 cursor files to: $TargetDir" -ForegroundColor Green',
    '',
    `$Map = [ordered]@{`,
    `  'Arrow'       = Join-Path $TargetDir '${psSingleQuote(fileNames.normal)}'`,
    `  'Help'        = Join-Path $TargetDir '${psSingleQuote(fileNames.help)}'`,
    `  'AppStarting' = Join-Path $TargetDir '${psSingleQuote(fileNames.working)}'`,
    `  'Wait'        = Join-Path $TargetDir '${psSingleQuote(fileNames.busy)}'`,
    `  'Crosshair'   = Join-Path $TargetDir '${psSingleQuote(fileNames.precision)}'`,
    `  'IBeam'       = Join-Path $TargetDir '${psSingleQuote(fileNames.text)}'`,
    `  'NWPen'       = Join-Path $TargetDir '${psSingleQuote(fileNames.handwrite)}'`,
    `  'No'          = Join-Path $TargetDir '${psSingleQuote(fileNames.unavailable)}'`,
    `  'SizeNS'      = Join-Path $TargetDir '${psSingleQuote(fileNames['resize-h'])}'`,
    `  'SizeWE'      = Join-Path $TargetDir '${psSingleQuote(fileNames['resize-h'])}'`,
    `  'SizeNWSE'    = Join-Path $TargetDir '${psSingleQuote(fileNames['resize-diag'])}'`,
    `  'SizeNESW'    = Join-Path $TargetDir '${psSingleQuote(fileNames['resize-diag'])}'`,
    `  'SizeAll'     = Join-Path $TargetDir '${psSingleQuote(fileNames.move)}'`,
    `  'UpArrow'     = Join-Path $TargetDir '${psSingleQuote(fileNames.normal)}'`,
    `  'Hand'        = Join-Path $TargetDir '${psSingleQuote(fileNames.link)}'`,
    `  'Pin'         = Join-Path $TargetDir '${psSingleQuote(fileNames.normal)}'`,
    `  'Person'      = Join-Path $TargetDir '${psSingleQuote(fileNames.normal)}'`,
    '}',
    '',
    "$CursorsKey = 'HKCU:\\Control Panel\\Cursors'",
    "$SchemesKey = 'HKCU:\\Control Panel\\Cursors\\Schemes'",
    'if (-not (Test-Path -LiteralPath $CursorsKey)) { New-Item -Path $CursorsKey -Force | Out-Null }',
    'if (-not (Test-Path -LiteralPath $SchemesKey)) { New-Item -Path $SchemesKey -Force | Out-Null }',
    '',
    'foreach ($entry in $Map.GetEnumerator()) {',
    '  Set-ItemProperty -LiteralPath $CursorsKey -Name $entry.Key -Value $entry.Value -Type ExpandString',
    '}',
    "Set-ItemProperty -LiteralPath $CursorsKey -Name '(default)' -Value $PackName -Type String",
    "Set-ItemProperty -LiteralPath $CursorsKey -Name 'Scheme Source' -Value 1 -Type DWord",
    '',
    '$SchemeOrder = @(',
    "  $Map['Arrow'],",
    "  $Map['Help'],",
    "  $Map['AppStarting'],",
    "  $Map['Wait'],",
    "  $Map['Crosshair'],",
    "  $Map['IBeam'],",
    "  $Map['NWPen'],",
    "  $Map['No'],",
    "  $Map['SizeNS'],",
    "  $Map['SizeWE'],",
    "  $Map['SizeNWSE'],",
    "  $Map['SizeNESW'],",
    "  $Map['SizeAll'],",
    "  $Map['UpArrow'],",
    "  $Map['Hand'],",
    "  $Map['Pin'],",
    "  $Map['Person']",
    ") -join ','",
    'Set-ItemProperty -LiteralPath $SchemesKey -Name $PackName -Value $SchemeOrder -Type String',
    'Write-Host "[2/3] Registered Windows cursor scheme: $PackName" -ForegroundColor Green',
    '',
    "$Sig = '[DllImport(\"user32.dll\", SetLastError = true)] public static extern bool SystemParametersInfo(uint uiAction, uint uiParam, IntPtr pvParam, uint fWinIni);'",
    "$Win32 = Add-Type -MemberDefinition $Sig -Name 'CursorNative' -Namespace 'CursorLab' -PassThru",
    '[void]$Win32::SystemParametersInfo(0x0057, 0, [IntPtr]::Zero, 0x03)',
    'Write-Host "[3/3] Applied cursors live on your desktop!" -ForegroundColor Green',
    'Write-Host ""',
    'Write-Host "Done! To switch back to default Windows cursors anytime, run Uninstall.bat." -ForegroundColor Cyan',
    '',
  ];

  return lines.join('\r\n');
}

/**
 * Generates a double-click batch launcher that executes Install.ps1 safely on Windows 10/11.
 */
export function generateInstallBat(packName: string): string {
  const safeName = sanitizePackName(packName);
  const lines = [
    '@echo off',
    'chcp 65001 >nul',
    `title Install ${safeName} - CursorLab Windows`,
    'echo.',
    'if not exist "%~dp0Install.ps1" (',
    '  echo ERROR: Install.ps1 was not found in this folder.',
    '  echo Please extract the entire .ZIP archive first before running Install.bat.',
    '  echo.',
    '  pause',
    '  exit /b 1',
    ')',
    'powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0Install.ps1"',
    'echo.',
    'pause',
    '',
  ];
  return lines.join('\r\n');
}

/**
 * Generates a PowerShell script that restores default Windows cursors instantly,
 * removes the custom scheme entry, and deletes the per-user cursor folder.
 */
export function generateUninstallPs1(packName: string, folderName?: string): string {
  const safeName = sanitizePackName(packName);
  const safeFolder = sanitizePackName(folderName ?? safeName);
  const qName = psSingleQuote(safeName);
  const qFolder = psSingleQuote(safeFolder);

  const lines = [
    '# CursorLab Windows 10 / 11 Uninstaller & Default Cursor Restorer',
    `# Pack: ${safeName}`,
    '',
    "$ErrorActionPreference = 'Stop'",
    `$PackName = '${qName}'`,
    `$TargetDir = Join-Path $env:LOCALAPPDATA 'CursorLab\\Cursors\\${qFolder}'`,
    "$CursorsKey = 'HKCU:\\Control Panel\\Cursors'",
    "$SchemesKey = 'HKCU:\\Control Panel\\Cursors\\Schemes'",
    '',
    'Write-Host ""',
    'Write-Host "============================================" -ForegroundColor Magenta',
    'Write-Host "  Restoring Default Windows Cursors" -ForegroundColor White',
    'Write-Host "============================================" -ForegroundColor Magenta',
    'Write-Host ""',
    '',
    '$Defaults = [ordered]@{',
    "  'Arrow'       = '%SystemRoot%\\cursors\\aero_arrow.cur'",
    "  'Help'        = '%SystemRoot%\\cursors\\aero_helpsel.cur'",
    "  'AppStarting' = '%SystemRoot%\\cursors\\aero_working.ani'",
    "  'Wait'        = '%SystemRoot%\\cursors\\aero_busy.ani'",
    "  'Crosshair'   = ''",
    "  'IBeam'       = ''",
    "  'NWPen'       = '%SystemRoot%\\cursors\\aero_pen.cur'",
    "  'No'          = '%SystemRoot%\\cursors\\aero_unavail.cur'",
    "  'SizeNS'      = '%SystemRoot%\\cursors\\aero_ns.cur'",
    "  'SizeWE'      = '%SystemRoot%\\cursors\\aero_ew.cur'",
    "  'SizeNWSE'    = '%SystemRoot%\\cursors\\aero_nwse.cur'",
    "  'SizeNESW'    = '%SystemRoot%\\cursors\\aero_nesw.cur'",
    "  'SizeAll'     = '%SystemRoot%\\cursors\\aero_move.cur'",
    "  'UpArrow'     = '%SystemRoot%\\cursors\\aero_up.cur'",
    "  'Hand'        = '%SystemRoot%\\cursors\\aero_link.cur'",
    "  'Pin'         = '%SystemRoot%\\cursors\\aero_pin.cur'",
    "  'Person'      = '%SystemRoot%\\cursors\\aero_person.cur'",
    '}',
    '',
    'if (Test-Path -LiteralPath $CursorsKey) {',
    '  foreach ($entry in $Defaults.GetEnumerator()) {',
    '    Set-ItemProperty -LiteralPath $CursorsKey -Name $entry.Key -Value $entry.Value -Type ExpandString',
    '  }',
    "  Set-ItemProperty -LiteralPath $CursorsKey -Name '(default)' -Value 'Windows Default' -Type String",
    "  Set-ItemProperty -LiteralPath $CursorsKey -Name 'Scheme Source' -Value 2 -Type DWord",
    '}',
    '',
    'if (Test-Path -LiteralPath $SchemesKey) {',
    '  $existing = Get-ItemProperty -LiteralPath $SchemesKey -Name $PackName -ErrorAction SilentlyContinue',
    '  if ($null -ne $existing) {',
    '    Remove-ItemProperty -LiteralPath $SchemesKey -Name $PackName -ErrorAction SilentlyContinue',
    '  }',
    '}',
    '',
    "$Sig = '[DllImport(\"user32.dll\", SetLastError = true)] public static extern bool SystemParametersInfo(uint uiAction, uint uiParam, IntPtr pvParam, uint fWinIni);'",
    "$Win32 = Add-Type -MemberDefinition $Sig -Name 'CursorNativeRestore' -Namespace 'CursorLab' -PassThru",
    '[void]$Win32::SystemParametersInfo(0x0057, 0, [IntPtr]::Zero, 0x03)',
    '',
    'if (Test-Path -LiteralPath $TargetDir) {',
    '  Remove-Item -LiteralPath $TargetDir -Recurse -Force -ErrorAction SilentlyContinue',
    '  Write-Host "Removed installed pack folder: $TargetDir" -ForegroundColor Green',
    '}',
    '',
    'Write-Host "Default Windows cursors restored successfully!" -ForegroundColor Green',
    'Write-Host ""',
    '',
  ];

  return lines.join('\r\n');
}

export function generateUninstallBat(packName: string): string {
  const safeName = sanitizePackName(packName);
  const lines = [
    '@echo off',
    'chcp 65001 >nul',
    `title Uninstall ${safeName} - Restore Default Cursors`,
    'echo.',
    'if not exist "%~dp0Uninstall.ps1" (',
    '  echo ERROR: Uninstall.ps1 was not found in this folder.',
    '  echo Please extract the entire .ZIP archive first before running Uninstall.bat.',
    '  echo.',
    '  pause',
    '  exit /b 1',
    ')',
    'powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0Uninstall.ps1"',
    'echo.',
    'pause',
    '',
  ];
  return lines.join('\r\n');
}

export function generateReadmeTxt(
  packName: string,
  sizePx: number,
  animatedStates: string[],
): string {
  const safeName = sanitizePackName(packName);
  const animLine =
    animatedStates.length > 0
      ? `Animated states (.ani): ${animatedStates.join(', ')}`
      : 'Animated states (.ani): None (all 12 states exported as static .cur)';
  return [
    `Windows 10 / 11 Custom Cursor Pack: ${safeName}`,
    `Export resolution: ${sizePx}x${sizePx} px`,
    animLine,
    '',
    'OPTION A (RECOMMENDED - ONE-CLICK AUTO-APPLY, NO ADMIN REQUIRED):',
    '1. Extract all files from this .ZIP into a regular folder.',
    '2. Double-click "Install.bat".',
    '3. If Windows SmartScreen appears, click "More info" -> "Run anyway".',
    `4. All 12 cursors are copied to %LOCALAPPDATA%\\CursorLab\\Cursors\\${safeName}`,
    '   and applied live on your Windows desktop immediately.',
    '',
    'HOW TO UNINSTALL / RESTORE DEFAULT WINDOWS CURSORS:',
    '1. Double-click "Uninstall.bat" in this same folder.',
    '2. Windows default cursors are restored immediately and the pack folder is removed.',
    '',
    'OPTION B (CLASSIC MANUAL INSTALL WITH Install.inf):',
    '1. Extract all files from this .ZIP into a regular folder.',
    '2. Right-click "Install.inf" -> Show more options -> Install.',
    '3. Open Settings -> Bluetooth & devices -> Mouse',
    '   -> Additional mouse settings -> Pointers tab.',
    `4. Select "${safeName}" under Scheme and click Apply.`,
    '',
    'EDITABLE BACKUP:',
    'This .ZIP includes "cursorlab-backup.json". You can re-import this .ZIP',
    'into CursorLab anytime to keep editing your sprites, animations, and hotspots.',
    '',
  ].join('\r\n');
}

/**
 * Encodes a raw PNG byte buffer into a valid Windows .CUR binary file with exact hotspot coordinates.
 * Format specification: ICONDIR (6 bytes) + ICONDIRENTRY (16 bytes) + PNG payload.
 */
export function encodePngToCur(
  pngBytes: Uint8Array,
  width: number,
  height: number,
  hotspotX: number,
  hotspotY: number,
): Uint8Array {
  const safeWidth = Math.max(1, Math.min(256, Math.round(width)));
  const safeHeight = Math.max(1, Math.min(256, Math.round(height)));
  const safeHotspotX = Math.max(0, Math.min(safeWidth - 1, Math.round(hotspotX)));
  const safeHotspotY = Math.max(0, Math.min(safeHeight - 1, Math.round(hotspotY)));

  const headerSize = 6 + 16;
  const output = new Uint8Array(headerSize + pngBytes.byteLength);
  const view = new DataView(output.buffer);

  // ICONDIR (6 bytes)
  view.setUint16(0, 0, true); // Reserved, must be 0
  view.setUint16(2, 2, true); // Resource type: 2 = Cursor (.cur), 1 = Icon (.ico)
  view.setUint16(4, 1, true); // Image count: 1

  // ICONDIRENTRY (16 bytes)
  view.setUint8(6, safeWidth === 256 ? 0 : safeWidth); // Width (0 represents 256px)
  view.setUint8(7, safeHeight === 256 ? 0 : safeHeight); // Height (0 represents 256px)
  view.setUint8(8, 0); // Color palette count (0 for truecolor PNG)
  view.setUint8(9, 0); // Reserved
  view.setUint16(10, safeHotspotX, true); // Hotspot X (pixels from left)
  view.setUint16(12, safeHotspotY, true); // Hotspot Y (pixels from top)
  view.setUint32(14, pngBytes.byteLength, true); // Size of image data in bytes
  view.setUint32(18, headerSize, true); // Offset of image data from start of file

  output.set(pngBytes, headerSize);
  return output;
}

/**
 * Simulates Windows WM_NCHITTEST border detection on a floating window rectangle.
 */
export function detectResizeEdge(
  localX: number,
  localY: number,
  width: number,
  height: number,
  borderThreshold = 10,
): ResizeEdge {
  const nearLeft = localX >= 0 && localX <= borderThreshold;
  const nearRight = localX >= width - borderThreshold && localX <= width;
  const nearTop = localY >= 0 && localY <= borderThreshold;
  const nearBottom = localY >= height - borderThreshold && localY <= height;

  if (nearTop && nearLeft) return 'top-left';
  if (nearTop && nearRight) return 'top-right';
  if (nearBottom && nearLeft) return 'bottom-left';
  if (nearBottom && nearRight) return 'bottom-right';
  if (nearLeft) return 'left';
  if (nearRight) return 'right';
  if (nearTop) return 'top';
  if (nearBottom) return 'bottom';
  return 'none';
}

export function edgeToCursorState(edge: ResizeEdge): CursorStateId | null {
  switch (edge) {
    case 'top-left':
    case 'top-right':
    case 'bottom-left':
    case 'bottom-right':
      return 'resize-diag';
    case 'left':
    case 'right':
    case 'top':
    case 'bottom':
      return 'resize-h';
    default:
      return null;
  }
}

export function clampWindowRect(
  rect: WindowRect,
  boundsWidth: number,
  boundsHeight: number,
  minWidth = 260,
  minHeight = 200,
): WindowRect {
  const maxW = Math.max(minWidth, boundsWidth - 16);
  const maxH = Math.max(minHeight, boundsHeight - 56);
  const width = Math.max(minWidth, Math.min(maxW, rect.width));
  const height = Math.max(minHeight, Math.min(maxH, rect.height));
  const x = Math.max(8, Math.min(boundsWidth - width - 8, rect.x));
  const y = Math.max(8, Math.min(boundsHeight - height - 52, rect.y));
  return { x, y, width, height };
}

export function resizeWindowByEdge(
  startRect: WindowRect,
  edge: ResizeEdge,
  dx: number,
  dy: number,
  boundsWidth: number,
  boundsHeight: number,
  minWidth = 260,
  minHeight = 200,
): WindowRect {
  let { x, y, width, height } = startRect;

  if (edge.includes('right')) {
    width = startRect.width + dx;
  }
  if (edge.includes('left')) {
    const proposedW = startRect.width - dx;
    const clampedW = Math.max(minWidth, proposedW);
    x = startRect.x + (startRect.width - clampedW);
    width = clampedW;
  }
  if (edge.includes('bottom')) {
    height = startRect.height + dy;
  }
  if (edge.includes('top')) {
    const proposedH = startRect.height - dy;
    const clampedH = Math.max(minHeight, proposedH);
    y = startRect.y + (startRect.height - clampedH);
    height = clampedH;
  }

  return clampWindowRect(
    { x, y, width, height },
    boundsWidth,
    boundsHeight,
    minWidth,
    minHeight,
  );
}
