import { CURSOR_STATES, CursorStateId } from '../data/cursorStates';

export const MAX_ANI_FRAMES = 16;
export const MAX_SLICED_FRAME_PX = 256;

const STATE_SYNONYMS: { stateId: CursorStateId; exact: string[]; tokens: string[] }[] = [
  {
    stateId: 'resize-diag',
    exact: [
      'resizediag',
      'diagonalresize',
      'sizenwse',
      'sizenesw',
      'nwseresize',
      'neswresize',
      'dgn1',
      'dgn2',
      'diag1',
      'diag2',
      'diagonal',
      'diag',
    ],
    tokens: ['diag', 'diagonal', 'nwse', 'nesw', 'dgn1', 'dgn2'],
  },
  {
    stateId: 'resize-h',
    exact: [
      'resizeh',
      'resizehv',
      'horizontalresize',
      'verticalresize',
      'sizewe',
      'sizens',
      'ewresize',
      'nsresize',
      'horz',
      'vert',
      'horizontal',
      'vertical',
    ],
    tokens: ['sizewe', 'sizens', 'horz', 'horizontal', 'ewresize', 'nsresize', 'resize'],
  },
  {
    stateId: 'working',
    exact: [
      'working',
      'workingbackground',
      'workinginbackground',
      'appstarting',
      'work',
      'background',
      'progress',
      'loading',
    ],
    tokens: ['working', 'appstarting', 'background', 'progress', 'loading', 'work'],
  },
  {
    stateId: 'busy',
    exact: ['busy', 'wait', 'hourglass', 'spinner'],
    tokens: ['busy', 'wait', 'hourglass', 'spinner'],
  },
  {
    stateId: 'precision',
    exact: ['precision', 'precisionselect', 'crosshair', 'cross', 'reticle', 'target'],
    tokens: ['precision', 'crosshair', 'cross', 'reticle'],
  },
  {
    stateId: 'handwrite',
    exact: [
      'handwrite',
      'handwriting',
      'nwpen',
      'pen',
      'pencil',
      'draw',
      'stylus',
      'nib',
    ],
    tokens: ['handwrite', 'handwriting', 'nwpen', 'pen', 'pencil', 'draw', 'stylus'],
  },
  {
    stateId: 'unavailable',
    exact: [
      'unavailable',
      'no',
      'blocked',
      'forbidden',
      'notallowed',
      'disabled',
      'deny',
      'prohibited',
    ],
    tokens: ['unavailable', 'blocked', 'forbidden', 'notallowed', 'disabled', 'no'],
  },
  {
    stateId: 'help',
    exact: ['help', 'helpselect', 'helpsel', 'question'],
    tokens: ['help', 'helpsel', 'question'],
  },
  {
    stateId: 'text',
    exact: ['text', 'textselect', 'ibeam', 'beam', 'typing', 'caret'],
    tokens: ['text', 'ibeam', 'beam', 'typing', 'caret'],
  },
  {
    stateId: 'move',
    exact: ['move', 'sizeall', 'drag', 'pan', 'fourway'],
    tokens: ['move', 'sizeall', 'drag', 'fourway'],
  },
  {
    stateId: 'link',
    exact: ['link', 'linkselect', 'hand', 'finger', 'hyperlink'],
    tokens: ['link', 'hand', 'finger', 'hyperlink'],
  },
  {
    stateId: 'normal',
    exact: ['normal', 'normalselect', 'arrow', 'pointer', 'default', 'standard'],
    tokens: ['normal', 'arrow', 'pointer', 'default'],
  },
];

function stripExtension(filename: string): string {
  const base = filename.split(/[/\\]/).pop() ?? filename;
  return base.replace(/\.[^.]+$/, '');
}

function tokenizeFilename(stem: string): string[] {
  return stem
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

/**
 * Matches a cursor filename (e.g. "01-Normal-Select.png", "AppStarting.webp", "link_hand.svg")
 * to one of the 12 CursorLab Windows cursor states, or null if ambiguous/unrecognized.
 */
export function matchFilenameToCursorState(filename: string): CursorStateId | null {
  const stem = stripExtension(filename).trim();
  if (!stem) return null;

  const tokens = tokenizeFilename(stem);
  const compact = tokens.join('');
  const alphaTokens = tokens.filter((t) => !/^\d+$/.test(t));
  const compactAlpha = alphaTokens.join('');

  // 1. Exact state ID or Windows registry / INF / fileBase match
  for (const st of CURSOR_STATES) {
    const idCompact = st.id.replace(/[^a-z0-9]/g, '');
    const baseCompact = st.fileBase.toLowerCase().replace(/[^a-z0-9]/g, '');
    const regCompact = st.registryKey.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (
      compact === idCompact ||
      compactAlpha === idCompact ||
      compact === baseCompact ||
      compactAlpha === regCompact ||
      compactAlpha === st.infKey
    ) {
      return st.id;
    }
  }

  // 2. Exact synonym match on full alpha stem
  for (const rule of STATE_SYNONYMS) {
    if (rule.exact.includes(compactAlpha) || rule.exact.includes(compact)) {
      return rule.stateId;
    }
  }

  // 3. Token-level synonym match (ordered from most specific to most general)
  for (const rule of STATE_SYNONYMS) {
    if (rule.tokens.some((tok) => alphaTokens.includes(tok))) {
      return rule.stateId;
    }
  }

  // 4. Leading numeric prefix (01..12) when name has no conflicting state token
  const numMatch = stem.match(/^0?([1-9]|1[0-2])(?:[^0-9]|$)/);
  if (numMatch) {
    const order = Number(numMatch[1]);
    const byOrder = CURSOR_STATES.find((st) => st.order === order);
    if (byOrder) return byOrder.id;
  }

  return null;
}

export interface BulkMappedEntry {
  filename: string;
  detectedStateId: CursorStateId | null;
  assignedStateId: CursorStateId | null;
  duplicateOfPrior: boolean;
}

/**
 * Auto-maps a batch of filenames to unique cursor states, flagging duplicates so
 * the user can inspect or reassign them before applying.
 */
export function autoMapFilenames(filenames: string[]): BulkMappedEntry[] {
  const claimed = new Set<CursorStateId>();
  return filenames.map((filename) => {
    const detected = matchFilenameToCursorState(filename);
    if (detected && !claimed.has(detected)) {
      claimed.add(detected);
      return {
        filename,
        detectedStateId: detected,
        assignedStateId: detected,
        duplicateOfPrior: false,
      };
    }
    return {
      filename,
      detectedStateId: detected,
      assignedStateId: null,
      duplicateOfPrior: Boolean(detected),
    };
  });
}

export interface SpriteSheetCell {
  index: number;
  col: number;
  row: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Computes integer pixel rectangles for a uniform grid or horizontal strip sprite sheet.
 */
export function computeSpriteSheetCells(
  imageWidth: number,
  imageHeight: number,
  cols: number,
  rows: number,
  maxFrames: number = MAX_ANI_FRAMES,
): SpriteSheetCell[] {
  const safeCols = Math.max(1, Math.min(16, Math.floor(cols)));
  const safeRows = Math.max(1, Math.min(16, Math.floor(rows)));
  const safeMax = Math.max(1, Math.min(MAX_ANI_FRAMES, Math.floor(maxFrames)));

  if (imageWidth <= 0 || imageHeight <= 0) return [];

  const cellW = imageWidth / safeCols;
  const cellH = imageHeight / safeRows;
  const cells: SpriteSheetCell[] = [];

  for (let row = 0; row < safeRows; row++) {
    for (let col = 0; col < safeCols; col++) {
      if (cells.length >= safeMax) return cells;
      const x = Math.round(col * cellW);
      const y = Math.round(row * cellH);
      const nextX = Math.round((col + 1) * cellW);
      const nextY = Math.round((row + 1) * cellH);
      const width = Math.max(1, nextX - x);
      const height = Math.max(1, nextY - y);
      cells.push({
        index: cells.length,
        col,
        row,
        x,
        y,
        width,
        height,
      });
    }
  }
  return cells;
}

/**
 * Returns true if every pixel in an RGBA buffer is effectively transparent.
 */
export function isAlphaBufferEmpty(rgba: Uint8ClampedArray, alphaThreshold = 6): boolean {
  for (let i = 3; i < rgba.length; i += 4) {
    if (rgba[i] > alphaThreshold) return false;
  }
  return true;
}

export interface SliceSpriteSheetOptions {
  cols: number;
  rows: number;
  maxFrames?: number;
  skipEmpty?: boolean;
}

export interface SliceSpriteSheetResult {
  frames: string[];
  imageWidth: number;
  imageHeight: number;
  cellWidth: number;
  cellHeight: number;
  totalCells: number;
  skippedEmpty: number;
}

/**
 * Slices a sprite-sheet data URL into individual square-padded PNG frame data URLs
 * ready for Windows .ANI export and live desktop preview.
 */
export async function sliceSpriteSheetFromUrl(
  dataUrl: string,
  options: SliceSpriteSheetOptions,
): Promise<SliceSpriteSheetResult> {
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Could not load sprite sheet image.'));
    img.src = dataUrl;
  });

  const cells = computeSpriteSheetCells(
    img.naturalWidth,
    img.naturalHeight,
    options.cols,
    options.rows,
    options.maxFrames ?? MAX_ANI_FRAMES,
  );

  if (cells.length === 0) {
    return {
      frames: [],
      imageWidth: img.naturalWidth,
      imageHeight: img.naturalHeight,
      cellWidth: 0,
      cellHeight: 0,
      totalCells: 0,
      skippedEmpty: 0,
    };
  }

  const rawCellW = cells[0].width;
  const rawCellH = cells[0].height;
  const targetSide = Math.max(
    16,
    Math.min(MAX_SLICED_FRAME_PX, Math.max(rawCellW, rawCellH)),
  );

  const canvas = document.createElement('canvas');
  canvas.width = targetSide;
  canvas.height = targetSide;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  const frames: string[] = [];
  let skippedEmpty = 0;

  for (const cell of cells) {
    ctx.clearRect(0, 0, targetSide, targetSide);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const scale = Math.min(targetSide / cell.width, targetSide / cell.height);
    const drawW = cell.width * scale;
    const drawH = cell.height * scale;
    const offsetX = (targetSide - drawW) / 2;
    const offsetY = (targetSide - drawH) / 2;

    ctx.drawImage(
      img,
      cell.x,
      cell.y,
      cell.width,
      cell.height,
      offsetX,
      offsetY,
      drawW,
      drawH,
    );

    if (options.skipEmpty) {
      const pixels = ctx.getImageData(0, 0, targetSide, targetSide).data;
      if (isAlphaBufferEmpty(pixels)) {
        skippedEmpty++;
        continue;
      }
    }

    frames.push(canvas.toDataURL('image/png'));
  }

  return {
    frames,
    imageWidth: img.naturalWidth,
    imageHeight: img.naturalHeight,
    cellWidth: rawCellW,
    cellHeight: rawCellH,
    totalCells: cells.length,
    skippedEmpty,
  };
}
