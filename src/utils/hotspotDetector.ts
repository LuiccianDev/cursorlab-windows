import { CursorHotspot, CursorStateId, SPRITE_SIZE } from '../data/cursorStates';

export interface PixelBuffer {
  data: Uint8ClampedArray | Uint8Array;
  width: number;
  height: number;
}

function clampCoord(val: number): number {
  return Math.max(0, Math.min(SPRITE_SIZE - 1, Math.round(val)));
}

function toSpriteCoord(raw: number, extent: number): number {
  if (extent <= 0) return 0;
  return clampCoord((raw / extent) * SPRITE_SIZE);
}

function getAlpha(buf: PixelBuffer, x: number, y: number): number {
  return buf.data[(y * buf.width + x) * 4 + 3];
}

function isCrimsonOrRose(buf: PixelBuffer, x: number, y: number): boolean {
  const i = (y * buf.width + x) * 4;
  const r = buf.data[i];
  const g = buf.data[i + 1];
  const b = buf.data[i + 2];
  const a = buf.data[i + 3];
  return a > 170 && r > 145 && r > g + 38 && r > b + 18;
}

function isBrightNeutral(buf: PixelBuffer, x: number, y: number): boolean {
  const i = (y * buf.width + x) * 4;
  const r = buf.data[i];
  const g = buf.data[i + 1];
  const b = buf.data[i + 2];
  const a = buf.data[i + 3];
  return a > 190 && r > 218 && g > 200 && b > 202;
}

function detectOpaqueBBoxCenter(buf: PixelBuffer): CursorHotspot {
  let minX = buf.width;
  let maxX = -1;
  let minY = buf.height;
  let maxY = -1;
  for (let y = 0; y < buf.height; y++) {
    for (let x = 0; x < buf.width; x++) {
      if (getAlpha(buf, x, y) > 120) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) {
    return { x: Math.round(SPRITE_SIZE / 2), y: Math.round(SPRITE_SIZE / 2) };
  }
  return {
    x: toSpriteCoord((minX + maxX) / 2, buf.width),
    y: toSpriteCoord((minY + maxY) / 2, buf.height),
  };
}

function detectTopLeftTip(buf: PixelBuffer, weightX: number, maxXFrac: number, maxYFrac: number): CursorHotspot {
  const maxX = Math.max(1, Math.floor(buf.width * maxXFrac));
  const maxY = Math.max(1, Math.floor(buf.height * maxYFrac));
  let bestScore = Infinity;
  let bx = -1;
  let by = -1;
  for (let y = 0; y < maxY; y++) {
    for (let x = 0; x < maxX; x++) {
      if (getAlpha(buf, x, y) > 160) {
        const score = x * weightX + y;
        if (score < bestScore) {
          bestScore = score;
          bx = x;
          by = y;
        }
      }
    }
  }
  if (bx === -1) return detectOpaqueBBoxCenter(buf);
  return {
    x: toSpriteCoord(bx, buf.width),
    y: toSpriteCoord(by, buf.height),
  };
}

function detectPrecisionReticle(buf: PixelBuffer): CursorHotspot {
  const w = buf.width;
  const h = buf.height;
  const x0 = Math.floor(w * 0.25);
  const x1 = Math.ceil(w * 0.75);
  const yMax = Math.ceil(h * 0.48);

  // Locate vertical bar of bright reticle lines in upper-center
  let bestColCount = 0;
  const colCounts = new Array<number>(x1 - x0).fill(0);
  for (let x = x0; x < x1; x++) {
    let c = 0;
    for (let y = 0; y < yMax; y++) {
      if (isBrightNeutral(buf, x, y)) c++;
    }
    colCounts[x - x0] = c;
    if (c > bestColCount) bestColCount = c;
  }

  if (bestColCount < Math.max(4, h * 0.08)) {
    return detectOpaqueBBoxCenter(buf);
  }

  const colThresh = bestColCount * 0.85;
  let colSum = 0;
  let colN = 0;
  for (let i = 0; i < colCounts.length; i++) {
    if (colCounts[i] >= colThresh) {
      colSum += x0 + i;
      colN++;
    }
  }
  const colCenter = Math.round(colSum / colN);

  // Locate horizontal crosshair bar by balancing bright pixels on BOTH left and right sides of colCenter
  const rowStart = Math.floor(h * 0.16);
  const rowEnd = Math.ceil(h * 0.34);
  const rowScores = new Array<number>(h).fill(0);
  let bestRowScore = 0;
  for (let y = rowStart; y < rowEnd; y++) {
    let left = 0;
    let right = 0;
    for (let x = x0; x < colCenter; x++) {
      if (isBrightNeutral(buf, x, y)) left++;
    }
    for (let x = colCenter + 1; x < x1; x++) {
      if (isBrightNeutral(buf, x, y)) right++;
    }
    const symScore = Math.min(left, right);
    rowScores[y] = symScore;
    if (symScore > bestRowScore) bestRowScore = symScore;
  }

  if (bestRowScore < Math.max(2, w * 0.04)) {
    return detectOpaqueBBoxCenter(buf);
  }

  const rowThresh = bestRowScore * 0.82;
  let rowSum = 0;
  let rowN = 0;
  for (let y = rowStart; y < rowEnd; y++) {
    if (rowScores[y] >= rowThresh) {
      rowSum += y;
      rowN++;
    }
  }

  return {
    x: toSpriteCoord(colSum / colN, w),
    y: toSpriteCoord(rowSum / rowN, h),
  };
}

function detectTextIBeam(buf: PixelBuffer): CursorHotspot {
  const w = buf.width;
  const h = buf.height;
  const scanXEnd = Math.ceil(w * 0.25);
  const scanYStart = Math.floor(h * 0.28);
  const scanYEnd = Math.ceil(h * 0.78);

  let maxCol = 0;
  const colCounts = new Array<number>(scanXEnd).fill(0);
  for (let x = 0; x < scanXEnd; x++) {
    let c = 0;
    for (let y = scanYStart; y < scanYEnd; y++) {
      if (isCrimsonOrRose(buf, x, y)) c++;
    }
    colCounts[x] = c;
    if (c > maxCol) maxCol = c;
  }

  if (maxCol < Math.max(6, h * 0.14)) {
    return detectOpaqueBBoxCenter(buf);
  }

  let stemMin = scanXEnd;
  let stemMax = 0;
  for (let x = 0; x < scanXEnd; x++) {
    if (colCounts[x] >= maxCol * 0.65) {
      if (x < stemMin) stemMin = x;
      if (x > stemMax) stemMax = x;
    }
  }
  const stemCx = (stemMin + stemMax) / 2;

  const bandPad = Math.ceil(w * 0.06);
  const bx0 = Math.max(0, stemMin - bandPad);
  const bx1 = Math.min(scanXEnd, stemMax + bandPad);
  const serifThreshold = Math.max(4, Math.floor((bx1 - bx0) * 0.45));

  const topYs: number[] = [];
  const botYs: number[] = [];
  const midY = (scanYStart + scanYEnd) / 2;

  for (let y = scanYStart; y < scanYEnd; y++) {
    let c = 0;
    for (let x = bx0; x < bx1; x++) {
      if (isCrimsonOrRose(buf, x, y)) c++;
    }
    if (c >= serifThreshold) {
      if (y < midY) topYs.push(y);
      else botYs.push(y);
    }
  }

  if (topYs.length === 0 || botYs.length === 0) {
    return {
      x: toSpriteCoord(stemCx, w),
      y: toSpriteCoord((scanYStart + scanYEnd) / 2, h),
    };
  }

  const topCenter = (topYs[0] + topYs[topYs.length - 1]) / 2;
  const botCenter = (botYs[0] + botYs[botYs.length - 1]) / 2;

  return {
    x: toSpriteCoord(stemCx, w),
    y: toSpriteCoord((topCenter + botCenter) / 2, h),
  };
}

function detectUnavailableSign(buf: PixelBuffer): CursorHotspot {
  const w = buf.width;
  const h = buf.height;
  const xEnd = Math.ceil(w * 0.48);
  const yStart = Math.floor(h * 0.48);

  // Locate outer horizontal span of the circular sign using crimson/rose or bright rim
  let leftRim = w;
  let rightRim = -1;
  let minY = h;
  let maxY = -1;

  for (let y = yStart; y < h; y++) {
    for (let x = 0; x < xEnd; x++) {
      if (isCrimsonOrRose(buf, x, y)) {
        if (x < leftRim) leftRim = x;
        if (x > rightRim) rightRim = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (rightRim <= leftRim || maxY <= minY) {
    return detectOpaqueBBoxCenter(buf);
  }

  // Refine X/Y center via 180-degree + mirror symmetry around the inner X region
  const estCx = Math.round((leftRim + rightRim) / 2);
  const estCy = Math.round((minY + maxY) / 2);
  const searchRadius = Math.max(2, Math.round(w * 0.035));
  const checkRadius = Math.max(4, Math.round(w * 0.095));
  const step = Math.max(1, Math.round(w / 128));
  const r2 = checkRadius * checkRadius;

  let bestScore = -1;
  let bestCx = estCx;
  let bestCy = estCy;

  for (let cy = estCy - searchRadius; cy <= estCy + searchRadius; cy += step) {
    for (let cx = estCx - searchRadius; cx <= estCx + searchRadius; cx += step) {
      if (cx - checkRadius < 0 || cx + checkRadius >= w || cy - checkRadius < 0 || cy + checkRadius >= h) {
        continue;
      }
      let score = 0;
      for (let dy = -checkRadius; dy <= checkRadius; dy += step * 2) {
        for (let dx = -checkRadius; dx <= checkRadius; dx += step * 2) {
          if (dx * dx + dy * dy > r2) continue;
          const a = isCrimsonOrRose(buf, cx + dx, cy + dy);
          const b = isCrimsonOrRose(buf, cx - dx, cy - dy);
          const c = isCrimsonOrRose(buf, cx - dx, cy + dy);
          if (a === b) score++;
          if (a === c) score++;
        }
      }
      if (score > bestScore) {
        bestScore = score;
        bestCx = cx;
        bestCy = cy;
      }
    }
  }

  return {
    x: toSpriteCoord(bestCx, w),
    y: toSpriteCoord(bestCy, h),
  };
}

function detectMoveCross(buf: PixelBuffer): CursorHotspot {
  const w = buf.width;
  const h = buf.height;
  let minX = w;
  let maxX = -1;
  let minY = h;
  let maxY = -1;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (isCrimsonOrRose(buf, x, y)) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) {
    return detectOpaqueBBoxCenter(buf);
  }
  return {
    x: toSpriteCoord((minX + maxX) / 2, w),
    y: toSpriteCoord((minY + maxY) / 2, h),
  };
}

function detectResizeHorizontal(buf: PixelBuffer): CursorHotspot {
  const w = buf.width;
  const h = buf.height;
  const yStart = Math.floor(h * 0.65);
  const yEnd = Math.ceil(h * 0.92);

  let minX = w;
  let maxX = -1;
  for (let y = yStart; y < yEnd; y++) {
    for (let x = 0; x < w; x++) {
      if (getAlpha(buf, x, y) > 180) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
      }
    }
  }
  if (maxX <= minX) return detectOpaqueBBoxCenter(buf);

  const cx = Math.round((minX + maxX) / 2);
  let shaftMinY = h;
  let shaftMaxY = -1;
  for (let y = yStart; y < yEnd; y++) {
    if (isBrightNeutral(buf, cx, y) || isCrimsonOrRose(buf, cx, y)) {
      if (y < shaftMinY) shaftMinY = y;
      if (y > shaftMaxY) shaftMaxY = y;
    }
  }

  if (shaftMaxY < shaftMinY) {
    return {
      x: toSpriteCoord(cx, w),
      y: toSpriteCoord((yStart + yEnd) / 2, h),
    };
  }

  return {
    x: toSpriteCoord(cx, w),
    y: toSpriteCoord((shaftMinY + shaftMaxY) / 2, h),
  };
}

function detectResizeDiagonal(buf: PixelBuffer): CursorHotspot {
  const w = buf.width;
  const h = buf.height;

  // Find bottom-left tip (min x - y) and top-right tip (max x - y) of the diagonal arrow
  let blX = -1;
  let blY = -1;
  let blScore = Infinity;
  let trX = -1;
  let trY = -1;
  let trScore = -Infinity;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (isCrimsonOrRose(buf, x, y)) {
        const diff = x - y;
        if (y > h * 0.72 && x < w * 0.35 && diff < blScore) {
          blScore = diff;
          blX = x;
          blY = y;
        }
        if (y < h * 0.45 && x > w * 0.65 && diff > trScore) {
          trScore = diff;
          trX = x;
          trY = y;
        }
      }
    }
  }

  if (blX === -1 || trX === -1) {
    return detectOpaqueBBoxCenter(buf);
  }

  // Refine perpendicular offset along the clean lower-left shaft section
  const mx = (blX + trX) / 2;
  const my = (blY + trY) / 2;
  const offsets: number[] = [];
  const sampleMin = -Math.round(w * 0.24);
  const sampleMax = -Math.round(w * 0.14);
  const sampleStep = Math.max(1, Math.round(w / 64));
  const perpRange = Math.round(w * 0.06);

  for (let d = sampleMin; d <= sampleMax; d += sampleStep) {
    const cx0 = Math.round(mx + d);
    const cy0 = Math.round(my - d);
    let minK = perpRange + 1;
    let maxK = -perpRange - 1;
    for (let k = -perpRange; k <= perpRange; k++) {
      const sx = cx0 + k;
      const sy = cy0 + k;
      if (sx >= 0 && sx < w && sy >= 0 && sy < h && isCrimsonOrRose(buf, sx, sy)) {
        if (k < minK) minK = k;
        if (k > maxK) maxK = k;
      }
    }
    if (maxK >= minK) offsets.push((minK + maxK) / 2);
  }

  const avgShift =
    offsets.length > 0 ? offsets.reduce((a, b) => a + b, 0) / offsets.length : 0;

  return {
    x: toSpriteCoord(mx + avgShift, w),
    y: toSpriteCoord(my + avgShift, h),
  };
}

export function detectHotspotFromPixels(
  stateId: CursorStateId,
  buf: PixelBuffer,
): CursorHotspot {
  switch (stateId) {
    case 'normal':
    case 'help':
    case 'working':
      return detectTopLeftTip(buf, 1.0, 0.3, 0.35);
    case 'link':
      return detectTopLeftTip(buf, 1.0, 0.3, 0.42);
    case 'handwrite':
      return detectTopLeftTip(buf, 1.2, 0.3, 0.55);
    case 'busy':
      return { x: Math.round(SPRITE_SIZE / 2), y: Math.round(SPRITE_SIZE / 2) };
    case 'precision':
      return detectPrecisionReticle(buf);
    case 'text':
      return detectTextIBeam(buf);
    case 'unavailable':
      return detectUnavailableSign(buf);
    case 'move':
      return detectMoveCross(buf);
    case 'resize-h':
      return detectResizeHorizontal(buf);
    case 'resize-diag':
      return detectResizeDiagonal(buf);
  }
}

export async function detectHotspotFromUrl(
  stateId: CursorStateId,
  src: string,
  sampleSize = 256,
): Promise<CursorHotspot> {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.decoding = 'sync';
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error(`Could not load ${src}`));
    img.src = src;
  });

  const canvas = document.createElement('canvas');
  canvas.width = sampleSize;
  canvas.height = sampleSize;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return { x: Math.round(SPRITE_SIZE / 2), y: Math.round(SPRITE_SIZE / 2) };
  }
  ctx.clearRect(0, 0, sampleSize, sampleSize);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, sampleSize, sampleSize);
  const imageData = ctx.getImageData(0, 0, sampleSize, sampleSize);
  return detectHotspotFromPixels(stateId, {
    data: imageData.data,
    width: sampleSize,
    height: sampleSize,
  });
}
