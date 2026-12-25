import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PREFERENCES,
  getEffectiveHotspot,
  parsePreferences,
} from './preferences';

test('parsePreferences returns defaults on null or invalid JSON', () => {
  assert.deepEqual(parsePreferences(null), DEFAULT_PREFERENCES);
  assert.deepEqual(parsePreferences('{broken json'), DEFAULT_PREFERENCES);
});

test('parsePreferences validates enum fields, sound toggle, custom sprites, and clamped hotspots', () => {
  const validPng = 'data:image/png;base64,iVBORw0KGgo=';
  const result = parsePreferences(
    JSON.stringify({
      wallpaperId: 'bloom-oscuro',
      renderMode: 'disabled',
      cursorScale: 240,
      frameMs: 40,
      showHotspot: false,
      widgetCollapsed: true,
      soundEnabled: false,
      customSprites: {
        normal: validPng,
        help: 'https://unsafe.example.com/x.png',
        unknown: validPng,
      },
      customHotspots: {
        normal: { x: 18, y: 999 },
        busy: { x: -5, y: 24 },
      },
    }),
  );

  assert.equal(result.wallpaperId, 'bloom-oscuro');
  assert.equal(result.renderMode, 'disabled');
  assert.equal(result.cursorScale, 96);
  assert.equal(result.frameMs, 100);
  assert.equal(result.showHotspot, false);
  assert.equal(result.widgetCollapsed, true);
  assert.equal(result.soundEnabled, false);
  assert.deepEqual(result.customSprites, { normal: validPng });
  assert.deepEqual(result.customHotspots, {
    normal: { x: 18, y: 63 },
    busy: { x: 0, y: 24 },
  });
});

test('getEffectiveHotspot prefers custom coordinates over built-in defaults', () => {
  assert.deepEqual(getEffectiveHotspot('normal', {}), { x: 3, y: 2 });
  assert.deepEqual(
    getEffectiveHotspot('normal', { normal: { x: 22, y: 14 } }),
    { x: 22, y: 14 },
  );
});

test('parsePreferences falls back cleanly on unknown wallpaper or renderMode', () => {
  const result = parsePreferences(
    JSON.stringify({
      wallpaperId: 'neon-invalid',
      renderMode: 'hologram',
    }),
  );

  assert.equal(result.wallpaperId, 'cadenas-carmesi');
  assert.equal(result.renderMode, 'mascot');
});

test('parsePreferences sanitizes profileName and profileAvatar safely', () => {
  assert.equal(DEFAULT_PREFERENCES.profileName, 'Luiccian');

  const validPhoto = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
  const valid = parsePreferences(
    JSON.stringify({
      profileName: '   Elena   Rivas   ',
      profileAvatar: validPhoto,
    }),
  );
  assert.equal(valid.profileName, 'Elena Rivas');
  assert.equal(valid.profileAvatar, validPhoto);

  const migrated = parsePreferences(JSON.stringify({ profileName: 'Alex' }));
  assert.equal(migrated.profileName, 'Luiccian');

  const fallback = parsePreferences(
    JSON.stringify({
      profileName: '   ',
      profileAvatar: 'https://evil.example.com/avatar.png',
    }),
  );
  assert.equal(fallback.profileName, 'Luiccian');
  assert.equal(fallback.profileAvatar, DEFAULT_PREFERENCES.profileAvatar);
});
