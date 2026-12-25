import test from 'node:test';
import assert from 'node:assert/strict';
import { PixelBuffer, detectHotspotFromPixels } from './hotspotDetector';

function makeBuffer(size = 64): PixelBuffer {
  return {
    data: new Uint8ClampedArray(size * size * 4),
    width: size,
    height: size,
  };
}

function setPx(buf: PixelBuffer, x: number, y: number, r: number, g: number, b: number, a = 255) {
  if (x < 0 || x >= buf.width || y < 0 || y >= buf.height) return;
  const i = (y * buf.width + x) * 4;
  buf.data[i] = r;
  buf.data[i + 1] = g;
  buf.data[i + 2] = b;
  buf.data[i + 3] = a;
}

function fillRect(buf: PixelBuffer, x0: number, y0: number, x1: number, y1: number, r: number, g: number, b: number) {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      setPx(buf, x, y, r, g, b, 255);
    }
  }
}

test('detectHotspotFromPixels returns center for transparent buffer and busy state', () => {
  const empty = makeBuffer(64);
  assert.deepEqual(detectHotspotFromPixels('normal', empty), { x: 32, y: 32 });
  assert.deepEqual(detectHotspotFromPixels('busy', empty), { x: 32, y: 32 });
});

test('detectHotspotFromPixels detects top-left apex for arrow and nib pointers', () => {
  const buf = makeBuffer(64);
  setPx(buf, 3, 2, 220, 60, 100);
  fillRect(buf, 4, 3, 12, 12, 220, 60, 100);
  assert.deepEqual(detectHotspotFromPixels('normal', buf), { x: 3, y: 2 });
  assert.deepEqual(detectHotspotFromPixels('help', buf), { x: 3, y: 2 });
  assert.deepEqual(detectHotspotFromPixels('working', buf), { x: 3, y: 2 });

  const linkBuf = makeBuffer(64);
  setPx(linkBuf, 4, 9, 220, 60, 100);
  fillRect(linkBuf, 5, 10, 14, 18, 220, 60, 100);
  assert.deepEqual(detectHotspotFromPixels('link', linkBuf), { x: 4, y: 9 });

  const penBuf = makeBuffer(64);
  setPx(penBuf, 4, 18, 20, 20, 20);
  fillRect(penBuf, 5, 19, 20, 35, 220, 60, 100);
  assert.deepEqual(detectHotspotFromPixels('handwrite', penBuf), { x: 4, y: 18 });
});

test('detectHotspotFromPixels detects reticle center for precision', () => {
  const buf = makeBuffer(64);
  // Draw white crosshair lines intersecting at (32, 15)
  fillRect(buf, 32, 4, 32, 26, 250, 240, 242);
  fillRect(buf, 20, 15, 44, 15, 250, 240, 242);
  assert.deepEqual(detectHotspotFromPixels('precision', buf), { x: 32, y: 15 });
});

test('detectHotspotFromPixels detects I-beam midpoint for text', () => {
  const buf = makeBuffer(64);
  // Vertical stem centered at x=7, serifs at y=24 and y=44 -> mid y=34
  fillRect(buf, 6, 24, 8, 44, 225, 55, 95);
  fillRect(buf, 3, 24, 11, 25, 225, 55, 95);
  fillRect(buf, 3, 43, 11, 44, 225, 55, 95);
  assert.deepEqual(detectHotspotFromPixels('text', buf), { x: 7, y: 34 });
});

test('detectHotspotFromPixels detects 4-way center for move and shaft center for resize-h', () => {
  const moveBuf = makeBuffer(64);
  fillRect(moveBuf, 30, 2, 34, 62, 220, 50, 90);
  fillRect(moveBuf, 2, 30, 62, 34, 220, 50, 90);
  assert.deepEqual(detectHotspotFromPixels('move', moveBuf), { x: 32, y: 32 });

  const hBuf = makeBuffer(64);
  fillRect(hBuf, 2, 49, 62, 53, 250, 240, 244);
  assert.deepEqual(detectHotspotFromPixels('resize-h', hBuf), { x: 32, y: 51 });
});

test('detectHotspotFromPixels detects diagonal shaft midpoint for resize-diag', () => {
  const buf = makeBuffer(64);
  for (let t = 0; t <= 44; t++) {
    fillRect(buf, 12 + t, 60 - t, 14 + t, 62 - t, 225, 55, 95);
  }
  const hs = detectHotspotFromPixels('resize-diag', buf);
  assert.ok(Math.abs(hs.x - 35) <= 1, `expected x near 35, got ${hs.x}`);
  assert.ok(Math.abs(hs.y - 39) <= 1, `expected y near 39, got ${hs.y}`);
});

test('detectHotspotFromPixels detects symmetric X center for unavailable', () => {
  const buf = makeBuffer(64);
  const cx = 15;
  const cy = 45;
  for (let d = -9; d <= 9; d++) {
    fillRect(buf, cx + d - 1, cy + d - 1, cx + d + 1, cy + d + 1, 225, 45, 85);
    fillRect(buf, cx + d - 1, cy - d - 1, cx + d + 1, cy - d + 1, 225, 45, 85);
  }
  const hs = detectHotspotFromPixels('unavailable', buf);
  assert.ok(Math.abs(hs.x - cx) <= 1, `expected x near ${cx}, got ${hs.x}`);
  assert.ok(Math.abs(hs.y - cy) <= 1, `expected y near ${cy}, got ${hs.y}`);
});
