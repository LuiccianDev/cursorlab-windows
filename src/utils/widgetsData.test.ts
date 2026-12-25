import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createQuickNote,
  DEFAULT_QUICK_NOTES,
  mapWmoCode,
  parseQuickNotes,
  parseSavedCity,
  PRESET_CITIES,
} from './widgetsData.ts';

test('mapWmoCode translates WMO codes to English descriptions and icon categories', () => {
  assert.deepEqual(mapWmoCode(0), { description: 'Clear sky', icon: 'sun' });
  assert.deepEqual(mapWmoCode(2), { description: 'Partly cloudy', icon: 'partly-cloudy' });
  assert.deepEqual(mapWmoCode(3), { description: 'Cloudy', icon: 'cloud' });
  assert.deepEqual(mapWmoCode(61), { description: 'Rain', icon: 'rain' });
  assert.deepEqual(mapWmoCode(73), { description: 'Snow', icon: 'snow' });
  assert.deepEqual(mapWmoCode(95), { description: 'Thunderstorm', icon: 'storm' });
});

test('parseQuickNotes returns defaults on invalid input and trims valid notes', () => {
  assert.deepEqual(parseQuickNotes(null), DEFAULT_QUICK_NOTES);
  assert.deepEqual(parseQuickNotes('{bad json'), DEFAULT_QUICK_NOTES);

  const valid = parseQuickNotes(
    JSON.stringify([
      { id: 'n1', text: '  Ajustar cursor  ', done: true, createdAt: 123 },
      { id: 'bad', text: '   ', done: false, createdAt: 124 },
    ]),
  );
  assert.equal(valid.length, 1);
  assert.equal(valid[0].text, 'Ajustar cursor');
  assert.equal(valid[0].done, true);
});

test('createQuickNote rejects blank input and truncates overly long text', () => {
  assert.equal(createQuickNote('   '), null);
  const long = createQuickNote('a'.repeat(300));
  assert.ok(long);
  assert.equal(long.text.length, 220);
  assert.equal(long.done, false);
});

test('parseSavedCity validates numeric coordinates and falls back to first preset city', () => {
  assert.deepEqual(parseSavedCity(null), PRESET_CITIES[0]);
  assert.deepEqual(parseSavedCity('{"name":"X"}'), PRESET_CITIES[0]);
  const parsed = parseSavedCity(
    JSON.stringify({ id: '1', name: 'Lima', country: 'PE', latitude: -12.04, longitude: -77.04 }),
  );
  assert.equal(parsed.name, 'Lima');
  assert.equal(parsed.country, 'PE');
});
