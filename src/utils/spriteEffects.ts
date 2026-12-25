export type BgRemoveMode = 'edge' | 'global';
export type ShadowPreset = 'none' | 'subtle' | 'medium' | 'crisp';

export interface SpriteEffectSettings {
  removeBg: boolean;
  bgMode: BgRemoveMode;
  bgColor: 'auto' | string;
  bgTolerance: number; // 0..100
  bgFeather: boolean;
  outlineWidth: number; // 0..4
  outlineColor: string;
  shadowPreset: ShadowPreset;
  hueShift: number; // -180..180
  saturation: number; // -100..100
  brightness: number; // -50..50
  flipH: boolean;
  flipV: boolean;
  rotateDeg: 0 | 90 | 180 | 270;
  trimAndCenter: boolean;
}

export const DEFAULT_SPRITE_EFFECTS: SpriteEffectSettings = {
  removeBg: false,
  bgMode: 'edge',
  bgColor: 'auto',
  bgTolerance: 24,
  bgFeather: true,
  outlineWidth: 0,
  outlineColor: '#FFFFFF',
  shadowPreset: 'none',
  hueShift: 0,
  saturation: 0,
  brightness: 0,
  flipH: false,
  flipV: false,
  rotateDeg: 0,
  trimAndCenter: false,
};

export function hasActiveSpriteEffects(s: SpriteEffectSettings): boolean {
  return (
    s.removeBg ||
    s.outlineWidth > 0 ||
    s.shadowPreset !== 'none' ||
    s.hueShift !== 0 ||
    s.saturation !== 0 ||
    s.brightness !== 0 ||
    s.flipH ||
    s.flipV ||
    s.rotateDeg !== 0 ||
    s.trimAndCenter
  );
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return {
      r: parseInt(clean[0] + clean[0], 16),
      g: parseInt(clean[1] + clean[1], 16),
      b: parseInt(clean[2] + clean[2], 16),
    };
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16),
    };
  }
  return { r: 255, g: 255, b: 255 };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

export function rgbToHsl(
  r: number,
  g: number,
  b: number,
): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const d = max - min;

  if (d === 0) return { h: 0, s: 0, l };

  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) {
    h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
  } else if (max === gn) {
    h = ((bn - rn) / d + 2) / 6;
  } else {
    h = ((rn - gn) / d + 4) / 6;
  }
  return { h: h * 360, s, l };
}

export function hslToRgb(
  h: number,
  s: number,
  l: number,
): { r: number; g: number; b: number } {
  const hue = (((h % 360) + 360) % 360) / 360;
  const sat = Math.max(0, Math.min(1, s));
  const lig = Math.max(0, Math.min(1, l));

  if (sat === 0) {
    const v = Math.round(lig * 255);
    return { r: v, g: v, b: v };
  }

  const q = lig < 0.5 ? lig * (1 + sat) : lig + sat - lig * sat;
  const p = 2 * lig - q;
  const hue2rgb = (t: number) => {
    let tn = t;
    if (tn < 0) tn += 1;
    if (tn > 1) tn -= 1;
    if (tn < 1 / 6) return p + (q - p) * 6 * tn;
    if (tn < 1 / 2) return q;
    if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
    return p;
  };

  return {
    r: Math.round(hue2rgb(hue + 1 / 3) * 255),
    g: Math.round(hue2rgb(hue) * 255),
    b: Math.round(hue2rgb(hue - 1 / 3) * 255),
  };
}

/**
 * Samples the most common opaque corner color as the automatic background key.
 */
export function detectCornerBackgroundRgb(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
): { r: number; g: number; b: number } | null {
  if (width <= 0 || height <= 0) return null;
  const coords = [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1],
  ];

  const samples: { r: number; g: number; b: number }[] = [];
  for (const [x, y] of coords) {
    const idx = (y * width + x) * 4;
    if (rgba[idx + 3] >= 20) {
      samples.push({ r: rgba[idx], g: rgba[idx + 1], b: rgba[idx + 2] });
    }
  }
  if (samples.length === 0) return null;

  // Pick sample with closest average distance to other opaque corners
  let best = samples[0];
  let bestScore = Infinity;
  for (let i = 0; i < samples.length; i++) {
    let distSum = 0;
    for (let j = 0; j < samples.length; j++) {
      const dr = samples[i].r - samples[j].r;
      const dg = samples[i].g - samples[j].g;
      const db = samples[i].b - samples[j].b;
      distSum += Math.hypot(dr, dg, db);
    }
    if (distSum < bestScore) {
      bestScore = distSum;
      best = samples[i];
    }
  }
  return best;
}

/**
 * Removes solid or near-solid background pixels via edge flood-fill or global color matching.
 * Returns a new RGBA buffer without mutating the input.
 */
export function removeBackgroundFromBuffer(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  options: {
    mode: BgRemoveMode;
    bgColor: 'auto' | string;
    tolerance: number;
    feather: boolean;
  },
): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(rgba.length);
  out.set(rgba);
  const target =
    options.bgColor === 'auto'
      ? detectCornerBackgroundRgb(rgba, width, height)
      : hexToRgb(options.bgColor);
  if (!target) return out;

  // Map 0..100 tolerance onto Euclidean RGB distance (max ~441.67)
  const clampedTol = Math.max(0, Math.min(100, options.tolerance));
  const maxDist = (clampedTol / 100) * 260;
  const featherDist = options.feather ? maxDist + 24 : maxDist;

  const pixelDist = (idx: number) =>
    Math.hypot(
      out[idx] - target.r,
      out[idx + 1] - target.g,
      out[idx + 2] - target.b,
    );

  if (options.mode === 'global') {
    for (let i = 0; i < out.length; i += 4) {
      if (out[i + 3] === 0) continue;
      const d = pixelDist(i);
      if (d <= maxDist) {
        out[i + 3] = 0;
      } else if (options.feather && d < featherDist) {
        const ratio = (d - maxDist) / (featherDist - maxDist);
        out[i + 3] = Math.round(out[i + 3] * ratio);
      }
    }
    return out;
  }

  // Edge flood-fill BFS starting from all border pixels matching target (or already transparent)
  const total = width * height;
  const visited = new Uint8Array(total);
  const removed = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const trySeed = (x: number, y: number) => {
    const pos = y * width + x;
    if (visited[pos]) return;
    const idx = pos * 4;
    if (out[idx + 3] === 0 || pixelDist(idx) <= maxDist) {
      visited[pos] = 1;
      queue[tail++] = pos;
    }
  };

  for (let x = 0; x < width; x++) {
    trySeed(x, 0);
    trySeed(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    trySeed(0, y);
    trySeed(width - 1, y);
  }

  while (head < tail) {
    const pos = queue[head++];
    const idx = pos * 4;
    out[idx + 3] = 0;
    removed[pos] = 1;

    const x = pos % width;
    const y = (pos - x) / width;

    const neighbors = [
      x > 0 ? pos - 1 : -1,
      x + 1 < width ? pos + 1 : -1,
      y > 0 ? pos - width : -1,
      y + 1 < height ? pos + width : -1,
    ];

    for (const nPos of neighbors) {
      if (nPos < 0 || visited[nPos]) continue;
      const nIdx = nPos * 4;
      if (out[nIdx + 3] === 0 || pixelDist(nIdx) <= maxDist) {
        visited[nPos] = 1;
        queue[tail++] = nPos;
      }
    }
  }

  // Optional 1-pixel fringe feathering adjacent to flood-filled region
  if (options.feather && featherDist > maxDist) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const pos = y * width + x;
        if (removed[pos]) continue;
        const idx = pos * 4;
        if (out[idx + 3] === 0) continue;
        const touchesRemoved =
          (x > 0 && removed[pos - 1]) ||
          (x + 1 < width && removed[pos + 1]) ||
          (y > 0 && removed[pos - width]) ||
          (y + 1 < height && removed[pos + width]);
        if (!touchesRemoved) continue;
        const d = pixelDist(idx);
        if (d < featherDist) {
          const ratio = Math.max(0, (d - maxDist) / (featherDist - maxDist));
          out[idx + 3] = Math.round(out[idx + 3] * ratio);
        }
      }
    }
  }

  return out;
}

/**
 * Applies hue shift, saturation offset, and brightness offset to non-transparent pixels.
 */
export function applyHslAdjustToBuffer(
  rgba: Uint8ClampedArray,
  options: { hueShift: number; saturation: number; brightness: number },
): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(rgba.length);
  out.set(rgba);
  if (
    options.hueShift === 0 &&
    options.saturation === 0 &&
    options.brightness === 0
  ) {
    return out;
  }

  const satDelta = options.saturation / 100;
  const lightDelta = options.brightness / 100;

  for (let i = 0; i < out.length; i += 4) {
    if (out[i + 3] === 0) continue;
    const { h, s, l } = rgbToHsl(out[i], out[i + 1], out[i + 2]);
    const nextH = (h + options.hueShift + 360) % 360;
    const nextS = Math.max(0, Math.min(1, s + satDelta));
    const nextL = Math.max(0, Math.min(1, l + lightDelta));
    const rgb = hslToRgb(nextH, nextS, nextL);
    out[i] = rgb.r;
    out[i + 1] = rgb.g;
    out[i + 2] = rgb.b;
  }

  return out;
}

/**
 * Draws a crisp circular-radius contrast outline behind the sprite silhouette.
 */
export function applyOutlineToBuffer(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  options: { widthPx: number; colorHex: string },
): Uint8ClampedArray<ArrayBuffer> {
  const radius = Math.max(0, Math.min(8, Math.round(options.widthPx)));
  if (radius === 0) {
    const copy = new Uint8ClampedArray(rgba.length);
    copy.set(rgba);
    return copy;
  }

  const { r: or, g: og, b: ob } = hexToRgb(options.colorHex);
  const offsets: [number, number][] = [];
  const r2 = radius * radius + 0.35;
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (dx === 0 && dy === 0) continue;
      if (dx * dx + dy * dy <= r2) {
        offsets.push([dx, dy]);
      }
    }
  }

  const out = new Uint8ClampedArray(rgba.length);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const srcA = rgba[idx + 3];

      // Find strongest neighbor alpha within circular radius
      let maxNeighborA = 0;
      if (srcA < 255) {
        for (let k = 0; k < offsets.length; k++) {
          const nx = x + offsets[k][0];
          const ny = y + offsets[k][1];
          if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
          const na = rgba[(ny * width + nx) * 4 + 3];
          if (na > maxNeighborA) {
            maxNeighborA = na;
            if (maxNeighborA === 255) break;
          }
        }
      }

      if (srcA === 0 && maxNeighborA === 0) continue;

      if (maxNeighborA === 0) {
        out[idx] = rgba[idx];
        out[idx + 1] = rgba[idx + 1];
        out[idx + 2] = rgba[idx + 2];
        out[idx + 3] = srcA;
      } else {
        // Composite original sprite over dilated outline pixel (Porter-Duff source-over)
        const sa = srcA / 255;
        const da = maxNeighborA / 255;
        const outA = sa + da * (1 - sa);
        if (outA > 0) {
          out[idx] = Math.round((rgba[idx] * sa + or * da * (1 - sa)) / outA);
          out[idx + 1] = Math.round((rgba[idx + 1] * sa + og * da * (1 - sa)) / outA);
          out[idx + 2] = Math.round((rgba[idx + 2] * sa + ob * da * (1 - sa)) / outA);
          out[idx + 3] = Math.round(outA * 255);
        }
      }
    }
  }

  return out;
}

/**
 * Computes tight bounding box around pixels above the alpha threshold.
 */
export function computeTrimBounds(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  alphaThreshold = 10,
): { x: number; y: number; width: number; height: number } | null {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (rgba[(y * width + x) * 4 + 3] >= alphaThreshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) return null;
  return {
    x: minX,
    y: minY,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
  };
}

export function getShadowParams(preset: ShadowPreset): {
  offsetX: number;
  offsetY: number;
  blur: number;
  color: string;
} | null {
  switch (preset) {
    case 'subtle':
      return { offsetX: 3, offsetY: 5, blur: 6, color: 'rgba(15, 23, 42, 0.30)' };
    case 'medium':
      return { offsetX: 5, offsetY: 7, blur: 10, color: 'rgba(15, 23, 42, 0.44)' };
    case 'crisp':
      return { offsetX: 4, offsetY: 5, blur: 2, color: 'rgba(15, 23, 42, 0.42)' };
    default:
      return null;
  }
}

const WORK_CANVAS_SIZE = 256;

/**
 * Full browser Canvas 2D pipeline applying cleanup, recolor, outline, shadow, and transforms.
 */
export async function processSpriteEffectsFromUrl(
  dataUrl: string,
  settings: SpriteEffectSettings,
): Promise<string> {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Could not load sprite image'));
    img.src = dataUrl;
  });

  const size = WORK_CANVAS_SIZE;
  const baseCanvas = document.createElement('canvas');
  baseCanvas.width = size;
  baseCanvas.height = size;
  const baseCtx = baseCanvas.getContext('2d', { willReadFrequently: true });
  if (!baseCtx) throw new Error('Canvas context unavailable');

  // Leave subtle room for outlines & drop shadows so edges never clip
  const margin = settings.outlineWidth > 0 || settings.shadowPreset !== 'none' ? 18 : 6;
  const inner = size - margin * 2;
  const scale = Math.min(inner / img.width, inner / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;

  baseCtx.save();
  baseCtx.translate(size / 2, size / 2);
  if (settings.rotateDeg !== 0) {
    baseCtx.rotate((settings.rotateDeg * Math.PI) / 180);
  }
  baseCtx.scale(settings.flipH ? -1 : 1, settings.flipV ? -1 : 1);
  baseCtx.imageSmoothingEnabled = true;
  baseCtx.imageSmoothingQuality = 'high';
  baseCtx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
  baseCtx.restore();

  let imageData = baseCtx.getImageData(0, 0, size, size);
  let pixels = new Uint8ClampedArray(imageData.data);

  if (settings.removeBg) {
    pixels = removeBackgroundFromBuffer(pixels, size, size, {
      mode: settings.bgMode,
      bgColor: settings.bgColor,
      tolerance: settings.bgTolerance,
      feather: settings.bgFeather,
    });
  }

  // Optional Trim & Center after background removal so dead transparent margins collapse cleanly
  if (settings.trimAndCenter) {
    const bounds = computeTrimBounds(pixels, size, size);
    if (bounds) {
      const tmp = document.createElement('canvas');
      tmp.width = size;
      tmp.height = size;
      const tmpCtx = tmp.getContext('2d');
      if (tmpCtx) {
        tmpCtx.putImageData(new ImageData(pixels, size, size), 0, 0);
        baseCtx.clearRect(0, 0, size, size);
        const pad = settings.outlineWidth > 0 || settings.shadowPreset !== 'none' ? 22 : 12;
        const targetArea = size - pad * 2;
        const trimScale = Math.min(targetArea / bounds.width, targetArea / bounds.height);
        const tw = bounds.width * trimScale;
        const th = bounds.height * trimScale;
        baseCtx.imageSmoothingEnabled = true;
        baseCtx.imageSmoothingQuality = 'high';
        baseCtx.drawImage(
          tmp,
          bounds.x,
          bounds.y,
          bounds.width,
          bounds.height,
          (size - tw) / 2,
          (size - th) / 2,
          tw,
          th,
        );
        pixels = new Uint8ClampedArray(baseCtx.getImageData(0, 0, size, size).data);
      }
    }
  }

  if (
    settings.hueShift !== 0 ||
    settings.saturation !== 0 ||
    settings.brightness !== 0
  ) {
    pixels = applyHslAdjustToBuffer(pixels, {
      hueShift: settings.hueShift,
      saturation: settings.saturation,
      brightness: settings.brightness,
    });
  }

  if (settings.outlineWidth > 0) {
    // Scale 1..4 user pixels proportionally on the 256px working canvas (2x for crisp 64/128px export)
    pixels = applyOutlineToBuffer(pixels, size, size, {
      widthPx: settings.outlineWidth * 2,
      colorHex: settings.outlineColor,
    });
  }

  baseCtx.clearRect(0, 0, size, size);
  imageData = new ImageData(pixels, size, size);
  baseCtx.putImageData(imageData, 0, 0);

  const shadow = getShadowParams(settings.shadowPreset);
  if (!shadow) {
    return baseCanvas.toDataURL('image/png');
  }

  const finalCanvas = document.createElement('canvas');
  finalCanvas.width = size;
  finalCanvas.height = size;
  const finalCtx = finalCanvas.getContext('2d');
  if (!finalCtx) throw new Error('Canvas context unavailable');

  finalCtx.save();
  finalCtx.shadowColor = shadow.color;
  finalCtx.shadowBlur = shadow.blur;
  finalCtx.shadowOffsetX = shadow.offsetX;
  finalCtx.shadowOffsetY = shadow.offsetY;
  finalCtx.drawImage(baseCanvas, 0, 0);
  finalCtx.restore();

  return finalCanvas.toDataURL('image/png');
}
