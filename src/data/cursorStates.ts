export type CursorStateId =
  | 'normal'
  | 'help'
  | 'working'
  | 'busy'
  | 'precision'
  | 'text'
  | 'handwrite'
  | 'unavailable'
  | 'move'
  | 'resize-h'
  | 'resize-diag'
  | 'link';

export type CursorFormat = 'cur' | 'ani';

export interface CursorHotspot {
  x: number; // Normalized pixel in a 64x64 sprite canvas
  y: number;
}

export interface CursorStateDefinition {
  id: CursorStateId;
  order: number;
  labelEs: string;
  shortLabel: string;
  windowsName: string;
  registryKey: string;
  win32Constant: string;
  infKey: string;
  fileBase: string;
  defaultFormat: CursorFormat;
  cssCursor: string;
  triggerZone: string;
  descriptionEs: string;
  howWindowsDetects: string;
  hotspot: CursorHotspot;
  frameCount: number;
  defaultFps: number;
  category: 'Interaction' | 'System' | 'Windows' | 'Editing';
}

export const SPRITE_SIZE = 64;

export const CURSOR_STATES: CursorStateDefinition[] = [
  {
    id: 'normal',
    order: 1,
    labelEs: 'Normal Select',
    shortLabel: 'Normal',
    windowsName: 'Normal Select',
    registryKey: 'Arrow',
    win32Constant: 'OCR_NORMAL (32512)',
    infKey: 'pointer',
    fileBase: '01-Normal-Select',
    defaultFormat: 'cur',
    cssCursor: 'default',
    triggerZone: 'Desktop or open space',
    descriptionEs:
      'The primary pointer used to click icons, buttons, and menus. The character accompanies an angled arrow whose exact tip is the click hotspot.',
    howWindowsDetects:
      'Default state when no window or control requests a specialized pointer.',
    hotspot: { x: 3, y: 2 },
    frameCount: 1,
    defaultFps: 0,
    category: 'Interaction',
  },
  {
    id: 'help',
    order: 2,
    labelEs: 'Help Select',
    shortLabel: 'Help',
    windowsName: 'Help Select',
    registryKey: 'Help',
    win32Constant: 'OCR_HELP (32651)',
    infKey: 'help',
    fileBase: '02-Help-Select',
    defaultFormat: 'cur',
    cssCursor: 'help',
    triggerZone: 'Help button (?)',
    descriptionEs:
      'Shown when hovering over info icons, contextual tooltips, or Windows interactive help mode.',
    howWindowsDetects:
      'The app responds with IDC_HELP (or CSS cursor: help) over informational controls.',
    hotspot: { x: 3, y: 2 },
    frameCount: 1,
    defaultFps: 0,
    category: 'Interaction',
  },
  {
    id: 'working',
    order: 3,
    labelEs: 'Working in Background',
    shortLabel: 'Working',
    windowsName: 'Working in Background',
    registryKey: 'AppStarting',
    win32Constant: 'OCR_APPSTARTING (32650)',
    infKey: 'work',
    fileBase: '03-Working-Background',
    defaultFormat: 'ani',
    cssCursor: 'progress',
    triggerZone: '"Simulate working" button',
    descriptionEs:
      'Signals a background task is running while you can still click other windows. Often exported as an animated .ani cursor.',
    howWindowsDetects:
      'Windows activates AppStarting during app startup or when an app requests IDC_APPSTARTING.',
    hotspot: { x: 2, y: 2 },
    frameCount: 4,
    defaultFps: 6,
    category: 'System',
  },
  {
    id: 'busy',
    order: 4,
    labelEs: 'Busy',
    shortLabel: 'Busy',
    windowsName: 'Busy',
    registryKey: 'Wait',
    win32Constant: 'OCR_WAIT (32514)',
    infKey: 'busy',
    fileBase: '04-Busy',
    defaultFormat: 'ani',
    cssCursor: 'wait',
    triggerZone: '"Simulate busy" button',
    descriptionEs:
      'Indicates the window is momentarily busy processing a heavy task such as opening a large folder.',
    howWindowsDetects:
      'The app switches to IDC_WAIT or the UI thread briefly blocks the message loop.',
    hotspot: { x: 32, y: 32 },
    frameCount: 6,
    defaultFps: 8,
    category: 'System',
  },
  {
    id: 'precision',
    order: 5,
    labelEs: 'Precision Select',
    shortLabel: 'Precision',
    windowsName: 'Precision Select',
    registryKey: 'Crosshair',
    win32Constant: 'OCR_CROSS (32515)',
    infKey: 'cross',
    fileBase: '05-Precision-Select',
    defaultFormat: 'cur',
    cssCursor: 'crosshair',
    triggerZone: 'Crop or pixel-picker area',
    descriptionEs:
      'A crisp crosshair built for picking exact coordinates, cropping screenshots, or sampling colors. Hotspot sits right at the reticle center.',
    howWindowsDetects:
      'Image editors, snipping tools, and technical canvases return IDC_CROSS (or CSS cursor: crosshair).',
    hotspot: { x: 32, y: 15 },
    frameCount: 1,
    defaultFps: 0,
    category: 'Editing',
  },
  {
    id: 'text',
    order: 6,
    labelEs: 'Text Select',
    shortLabel: 'Text',
    windowsName: 'Text Select',
    registryKey: 'IBeam',
    win32Constant: 'OCR_IBEAM (32513)',
    infKey: 'text',
    fileBase: '06-Text-Select',
    defaultFormat: 'ani',
    cssCursor: 'text',
    triggerZone: 'Search bar & Discord chat',
    descriptionEs:
      'Just like the reference clip when opening Discord search: the character types on a mini keyboard beside the vertical I-beam.',
    howWindowsDetects:
      'Input fields (<input>, <textarea>, editors) send IDC_IBEAM when hovering editable text.',
    hotspot: { x: 7, y: 34 },
    frameCount: 4,
    defaultFps: 8,
    category: 'Editing',
  },
  {
    id: 'handwrite',
    order: 7,
    labelEs: 'Handwriting',
    shortLabel: 'Draw',
    windowsName: 'Handwriting',
    registryKey: 'NWPen',
    win32Constant: 'OCR_HANDWRITING (32631)',
    infKey: 'handwriting',
    fileBase: '07-Handwriting',
    defaultFormat: 'cur',
    cssCursor: 'cell',
    triggerZone: 'Signature & drawing pad',
    descriptionEs:
      'Designed for drawing tablets, digital signatures, and freehand annotations. The hotspot is aligned right at the nib tip.',
    howWindowsDetects:
      'Windows activates NWPen over handwriting inputs or Ink/Wacom-enabled apps.',
    hotspot: { x: 4, y: 18 },
    frameCount: 2,
    defaultFps: 4,
    category: 'Editing',
  },
  {
    id: 'unavailable',
    order: 8,
    labelEs: 'Unavailable',
    shortLabel: 'Blocked',
    windowsName: 'Unavailable',
    registryKey: 'No',
    win32Constant: 'OCR_NO (32648)',
    infKey: 'unavailable',
    fileBase: '08-Unavailable',
    defaultFormat: 'cur',
    cssCursor: 'not-allowed',
    triggerZone: 'Disabled or invalid action',
    descriptionEs:
      'Signals you cannot drop a file or run that action here, combining a clear prohibition sign with the character reaction.',
    howWindowsDetects:
      'OLE Drag & Drop targets or disabled controls request IDC_NO.',
    hotspot: { x: 15, y: 45 },
    frameCount: 1,
    defaultFps: 0,
    category: 'System',
  },
  {
    id: 'move',
    order: 9,
    labelEs: 'Move',
    shortLabel: 'Move',
    windowsName: 'Move',
    registryKey: 'SizeAll',
    win32Constant: 'OCR_SIZEALL (32646)',
    infKey: 'move',
    fileBase: '09-Move',
    defaultFormat: 'cur',
    cssCursor: 'move',
    triggerZone: 'Window title bar',
    descriptionEs:
      'Shows four directional arrows when dragging a window or movable panel across the desktop.',
    howWindowsDetects:
      'Pressing HTCAPTION (title bar) or draggable panes triggers SizeAll.',
    hotspot: { x: 32, y: 32 },
    frameCount: 1,
    defaultFps: 0,
    category: 'Windows',
  },
  {
    id: 'resize-h',
    order: 10,
    labelEs: 'Horizontal / Vertical Resize',
    shortLabel: 'Resize H/V',
    windowsName: 'Horizontal / Vertical Resize',
    registryKey: 'SizeWE / SizeNS',
    win32Constant: 'OCR_SIZEWE (32644)',
    infKey: 'horz',
    fileBase: '10-Horizontal-Resize',
    defaultFormat: 'cur',
    cssCursor: 'ew-resize',
    triggerZone: 'Side, top, or bottom edges',
    descriptionEs:
      'Activates along window edges so you can stretch or shrink width and height smoothly.',
    howWindowsDetects:
      'WM_NCHITTEST returns HTLEFT / HTRIGHT (SizeWE) or HTTOP / HTBOTTOM (SizeNS) near the border.',
    hotspot: { x: 32, y: 51 },
    frameCount: 1,
    defaultFps: 0,
    category: 'Windows',
  },
  {
    id: 'resize-diag',
    order: 11,
    labelEs: 'Diagonal Resize',
    shortLabel: 'Diagonal',
    windowsName: 'Diagonal Resize',
    registryKey: 'SizeNWSE / SizeNESW',
    win32Constant: 'OCR_SIZENWSE (32642)',
    infKey: 'dgn1',
    fileBase: '11-Diagonal-Resize',
    defaultFormat: 'cur',
    cssCursor: 'nwse-resize',
    triggerZone: 'Window corners',
    descriptionEs:
      'Activates on the four corners of a resizable window to resize width and height together.',
    howWindowsDetects:
      'WM_NCHITTEST detects two intersecting edges (HTTOPLEFT, HTBOTTOMRIGHT, etc.).',
    hotspot: { x: 35, y: 40 },
    frameCount: 1,
    defaultFps: 0,
    category: 'Windows',
  },
  {
    id: 'link',
    order: 12,
    labelEs: 'Link Select',
    shortLabel: 'Link',
    windowsName: 'Link Select',
    registryKey: 'Hand',
    win32Constant: 'OCR_HAND (32649)',
    infKey: 'link',
    fileBase: '12-Link-Select',
    defaultFormat: 'cur',
    cssCursor: 'pointer',
    triggerZone: 'Links & clickable buttons',
    descriptionEs:
      'Replaces the standard pointing hand when hovering hyperlinks, download buttons, or interactive cards.',
    howWindowsDetects:
      'Browsers and apps apply IDC_HAND (CSS cursor: pointer) over <a> links and buttons.',
    hotspot: { x: 4, y: 9 },
    frameCount: 1,
    defaultFps: 0,
    category: 'Interaction',
  },
];

export const CURSOR_STATE_MAP: Record<CursorStateId, CursorStateDefinition> =
  CURSOR_STATES.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<CursorStateId, CursorStateDefinition>,
  );

export function getCursorStateById(id: CursorStateId): CursorStateDefinition {
  return CURSOR_STATE_MAP[id];
}

export function getCursorSpriteUrl(id: CursorStateId): string {
  return `/assets/cursors/${id}.png`;
}
