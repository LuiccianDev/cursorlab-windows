import test from 'node:test';
import assert from 'node:assert/strict';
import { buildZipArchive, crc32, readZipArchive, scaleHotspot } from './zipBuilder';

test('crc32 matches standard IEEE 802.3 checksum for ASCII text', () => {
  const bytes = new TextEncoder().encode('123456789');
  assert.equal(crc32(bytes), 0xcbf43926);
});

test('buildZipArchive emits valid local, central, and end-of-central-directory signatures', () => {
  const encoder = new TextEncoder();
  const zip = buildZipArchive([
    { name: 'Install.inf', data: encoder.encode('[Version]\r\n') },
    { name: '01-Normal-Select.cur', data: new Uint8Array([0, 0, 2, 0, 1, 0]) },
  ]);
  const view = new DataView(zip.buffer);

  // First local header signature PK\x03\x04
  assert.equal(view.getUint32(0, true), 0x04034b50);
  // End of central directory signature PK\x05\x06 at last 22 bytes
  const eocdOffset = zip.length - 22;
  assert.equal(view.getUint32(eocdOffset, true), 0x06054b50);
  // Total entry count matches 2
  assert.equal(view.getUint16(eocdOffset + 8, true), 2);
  assert.equal(view.getUint16(eocdOffset + 10, true), 2);
  // Central directory starts with PK\x01\x02
  const cdOffset = view.getUint32(eocdOffset + 16, true);
  assert.equal(view.getUint32(cdOffset, true), 0x02014b50);
});

test('readZipArchive round-trips UTF-8 JSON and binary entries written by buildZipArchive', () => {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const payload = JSON.stringify({ name: 'Pack Diseño', ok: true });
  const zip = buildZipArchive([
    { name: 'cursorlab-backup.json', data: encoder.encode(payload) },
    { name: '01-Normal-Select.cur', data: new Uint8Array([1, 2, 3, 4]) },
  ]);
  const entries = readZipArchive(zip);
  assert.equal(entries.size, 2);
  assert.equal(decoder.decode(entries.get('cursorlab-backup.json')), payload);
  assert.deepEqual(Array.from(entries.get('01-Normal-Select.cur') ?? []), [1, 2, 3, 4]);
});

test('scaleHotspot maps 64px coordinates proportionally and clamps inside bounds', () => {
  assert.deepEqual(scaleHotspot({ x: 32, y: 32 }, 64, 32), { x: 16, y: 16 });
  assert.deepEqual(scaleHotspot({ x: 63, y: 63 }, 64, 48), { x: 47, y: 47 });
  assert.deepEqual(scaleHotspot({ x: 10, y: 8 }, 64, 96), { x: 15, y: 12 });
});
