import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WALLPAPERS,
  getAcrylicTheme,
  getWallpaperById,
} from './wallpapers';

test('defines complete Acrylic accent and glass tokens for every built-in wallpaper', () => {
  assert.equal(WALLPAPERS.length, 5);
  for (const wp of WALLPAPERS) {
    assert.match(wp.acrylic.accent, /^#[0-9A-Fa-f]{6}$/);
    assert.match(wp.acrylic.accentHover, /^#[0-9A-Fa-f]{6}$/);
    assert.match(wp.acrylic.accentText, /^#[0-9A-Fa-f]{6}$/);
    assert.match(wp.acrylic.accentTextLight, /^#[0-9A-Fa-f]{6}$/);
    assert.ok(wp.acrylic.surfaceDark.includes('rgba('));
    assert.ok(wp.acrylic.surfaceElevated.includes('rgba('));
    assert.ok(wp.acrylic.surfaceLight.includes('rgba('));
    assert.ok(wp.acrylic.edgeHighlight.includes('rgba('));
    assert.ok(wp.acrylic.edgeGlow.includes('rgba('));
  }
});

test('returns wallpaper-matched accent palettes and falls back to Crimson Chains for custom uploads', () => {
  const bloom = getAcrylicTheme('bloom-oscuro', false);
  const violet = getAcrylicTheme('violeta', false);
  assert.notEqual(bloom.accent, violet.accent);
  assert.equal(bloom.accent, getWallpaperById('bloom-oscuro').acrylic.accent);

  const customFallback = getAcrylicTheme('bloom-oscuro', true);
  assert.equal(customFallback.accent, WALLPAPERS[0].acrylic.accent);
});
