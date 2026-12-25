import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeCurFramesToAni, fpsToJiffies, ANI_FLAG_ICON } from './aniEncoder.ts';
import { encodePngToCur } from './cursorExport.ts';

function readFourCC(bytes: Uint8Array, offset: number): string {
  return String.fromCharCode(
    bytes[offset],
    bytes[offset + 1],
    bytes[offset + 2],
    bytes[offset + 3],
  );
}

test('fpsToJiffies converts FPS to 60Hz Windows jiffies and clamps bounds', () => {
  assert.equal(fpsToJiffies(6), 10);
  assert.equal(fpsToJiffies(10), 6);
  assert.equal(fpsToJiffies(12), 5);
  assert.equal(fpsToJiffies(0), 60);
  assert.equal(fpsToJiffies(120), 1);
});

test('encodeCurFramesToAni emits valid RIFF ACON anih rate and LIST fram chunks', () => {
  // Odd-length PNG payload to also exercise RIFF 2-byte word alignment padding
  const pngA = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x01]);
  const pngB = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x02]);
  const curA = encodePngToCur(pngA, 64, 64, 10, 8);
  const curB = encodePngToCur(pngB, 64, 64, 10, 8);

  const ani = encodeCurFramesToAni([curA, curB], { fps: 10 });
  const view = new DataView(ani.buffer, ani.byteOffset, ani.byteLength);

  assert.equal(readFourCC(ani, 0), 'RIFF');
  assert.equal(view.getUint32(4, true), ani.byteLength - 8);
  assert.equal(readFourCC(ani, 8), 'ACON');

  assert.equal(readFourCC(ani, 12), 'anih');
  assert.equal(view.getUint32(16, true), 36);
  assert.equal(view.getUint32(20, true), 36); // cbSizeof
  assert.equal(view.getUint32(24, true), 2); // cFrames
  assert.equal(view.getUint32(28, true), 2); // cSteps
  assert.equal(view.getUint32(48, true), 6); // jifRate for 10 FPS
  assert.equal(view.getUint32(52, true), ANI_FLAG_ICON);

  // 'rate' starts at 12 + 8 + 36 = 56
  assert.equal(readFourCC(ani, 56), 'rate');
  assert.equal(view.getUint32(60, true), 8);
  assert.equal(view.getUint32(64, true), 6);
  assert.equal(view.getUint32(68, true), 6);

  // 'LIST' 'fram' starts at 56 + 8 + 8 = 72
  assert.equal(readFourCC(ani, 72), 'LIST');
  assert.equal(readFourCC(ani, 80), 'fram');
  assert.equal(readFourCC(ani, 84), 'icon');
  assert.equal(view.getUint32(88, true), curA.byteLength);
});
