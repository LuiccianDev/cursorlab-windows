import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SPRITE_EFFECTS,
  applyHslAdjustToBuffer,
  applyOutlineToBuffer,
  computeTrimBounds,
  detectCornerBackgroundRgb,
  hasActiveSpriteEffects,
  hexToRgb,
  hslToRgb,
  removeBackgroundFromBuffer,
  rgbToHex,
  rgbToHsl,
} from './spriteEffects';

function createSolidBuffer(
  width: number,
  height: number,
  r: number,
  g: number,
  b: number,
  a = 255,
): Uint8ClampedArray {
  const buf = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < buf.length; i += 4) {
    buf[i] = r;
    buf[i + 1] = g;
    buf[i + 2] = b;
    buf[i + 3] = a;
  }
  return buf;
}

function setPixel(
  buf: Uint8ClampedArray,
  width: number,
  x: number,
  y: number,
  r: number,
  g: number,
  b: number,
  a = 255,
) {
  const idx = (y * width + x) * 4;
  buf[idx] = r;
  buf[idx + 1] = g;
  buf[idx + 2] = b;
  buf[idx + 3] = a;
}

test('edge background removal clears outer white border while protecting enclosed interior white', () => {
  // 7x7 image: white background, black ring at x/y=1..5, white interior pixel at (3,3)
  const w = 7;
  const h = 7;
  const buf = createSolidBuffer(w, h, 255, 255, 255, 255);
  for (let y = 1; y <= 5; y++) {
    for (let x = 1; x <= 5; x++) {
      const isBorderOfRing = x === 1 || x === 5 || y === 1 || y === 5;
      if (isBorderOfRing) setPixel(buf, w, x, y, 20, 20, 25, 255);
    }
  }

  const corner = detectCornerBackgroundRgb(buf, w, h);
  assert.deepEqual(corner, { r: 255, g: 255, b: 255 });

  const edgeCleaned = removeBackgroundFromBuffer(buf, w, h, {
    mode: 'edge',
    bgColor: 'auto',
    tolerance: 20,
    feather: false,
  });

  // Outer corner is transparent
  assert.equal(edgeCleaned[3], 0);
  // Dark ring remains opaque
  assert.equal(edgeCleaned[(1 * w + 1) * 4 + 3], 255);
  // Enclosed interior white pixel at (3,3) is preserved in edge mode
  assert.equal(edgeCleaned[(3 * w + 3) * 4 + 3], 255);

  const globalCleaned = removeBackgroundFromBuffer(buf, w, h, {
    mode: 'global',
    bgColor: 'auto',
    tolerance: 20,
    feather: false,
  });
  // Global mode removes interior white as well
  assert.equal(globalCleaned[(3 * w + 3) * 4 + 3], 0);
});

test('applyOutlineToBuffer expands crisp outline around opaque pixels without mutating center', () => {
  const w = 5;
  const h = 5;
  const buf = createSolidBuffer(w, h, 0, 0, 0, 0);
  setPixel(buf, w, 2, 2, 214, 51, 108, 255);

  const outlined = applyOutlineToBuffer(buf, w, h, {
    widthPx: 1,
    colorHex: '#FFFFFF',
  });

  // Center pixel remains original color
  const centerIdx = (2 * w + 2) * 4;
  assert.equal(outlined[centerIdx], 214);
  assert.equal(outlined[centerIdx + 3], 255);

  // Cardinal neighbor (2,1) receives solid white outline
  const topIdx = (1 * w + 2) * 4;
  assert.equal(outlined[topIdx], 255);
  assert.equal(outlined[topIdx + 1], 255);
  assert.equal(outlined[topIdx + 2], 255);
  assert.equal(outlined[topIdx + 3], 255);

  // Far corner (0,0) remains transparent
  assert.equal(outlined[3], 0);
});

test('applyHslAdjustToBuffer shifts hue cleanly and keeps transparent pixels transparent', () => {
  const buf = new Uint8ClampedArray([
    255, 0, 0, 255, // pure red
    0, 0, 0, 0, // transparent
  ]);

  const shifted = applyHslAdjustToBuffer(buf, {
    hueShift: 120,
    saturation: 0,
    brightness: 0,
  });

  // Red + 120° -> Green
  assert.equal(shifted[0], 0);
  assert.equal(shifted[1], 255);
  assert.equal(shifted[2], 0);
  assert.equal(shifted[3], 255);
  // Transparent pixel stays transparent
  assert.equal(shifted[7], 0);

  // Round-trip RGB <-> HSL & Hex helpers
  const hsl = rgbToHsl(214, 51, 108);
  const rgb = hslToRgb(hsl.h, hsl.s, hsl.l);
  assert.ok(Math.abs(rgb.r - 214) <= 1);
  assert.deepEqual(hexToRgb('#D6336C'), { r: 214, g: 51, b: 108 });
  assert.equal(rgbToHex(214, 51, 108), '#D6336C');
});

test('computeTrimBounds finds tight opaque bounds and hasActiveSpriteEffects detects changes', () => {
  const w = 10;
  const h = 10;
  const buf = createSolidBuffer(w, h, 0, 0, 0, 0);
  assert.equal(computeTrimBounds(buf, w, h), null);

  setPixel(buf, w, 3, 2, 255, 255, 255, 255);
  setPixel(buf, w, 6, 7, 255, 255, 255, 255);

  assert.deepEqual(computeTrimBounds(buf, w, h), {
    x: 3,
    y: 2,
    width: 4,
    height: 6,
  });

  assert.equal(hasActiveSpriteEffects(DEFAULT_SPRITE_EFFECTS), false);
  assert.equal(
    hasActiveSpriteEffects({ ...DEFAULT_SPRITE_EFFECTS, outlineWidth: 2 }),
    true,
  );
});
