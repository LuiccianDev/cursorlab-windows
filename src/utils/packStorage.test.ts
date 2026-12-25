import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultPack,
  parsePackBackup,
  serializePackBackup,
} from './packStorage.ts';

test('serializePackBackup and parsePackBackup round-trip sprites, hotspots, and animations safely', () => {
  const pngUrl = 'data:image/png;base64,iVBORw0KGgo=';
  const pack = createDefaultPack({
    name: 'Pack Anime: v2',
    customSprites: { normal: pngUrl },
    customHotspots: { normal: { x: 14, y: 9 } },
    animations: {
      busy: { enabled: true, fps: 12, frames: [pngUrl, pngUrl] },
    },
  });

  const json = serializePackBackup(pack);
  const restored = parsePackBackup(json);
  assert.ok(restored);
  assert.equal(restored.name, 'Pack Anime v2');
  assert.equal(restored.customSprites.normal, pngUrl);
  assert.deepEqual(restored.customHotspots.normal, { x: 14, y: 9 });
  assert.equal(restored.animations.busy?.enabled, true);
  assert.equal(restored.animations.busy?.fps, 12);
  assert.equal(restored.animations.busy?.frames.length, 2);
});

test('parsePackBackup filters unsafe URLs and clamps animation fps and hotspots', () => {
  const bad = JSON.stringify({
    name: 'Test',
    customSprites: { normal: 'javascript:alert(1)' },
    customHotspots: { normal: { x: 999, y: -4 } },
    animations: {
      working: {
        enabled: true,
        fps: 999,
        frames: ['data:image/png;base64,AAAA'],
      },
    },
  });
  const parsed = parsePackBackup(bad);
  assert.ok(parsed);
  assert.equal(parsed.customSprites.normal, undefined);
  assert.deepEqual(parsed.customHotspots.normal, { x: 63, y: 0 });
  // Only 1 frame cannot stay enabled for animation
  assert.equal(parsed.animations.working?.enabled, false);
  assert.equal(parsed.animations.working?.fps, 24);
});
