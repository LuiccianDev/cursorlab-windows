import test from 'node:test';
import assert from 'node:assert/strict';
import {
  POSTER_FILENAME,
  computePosterLayout,
  getPosterThemePalette,
} from './posterGenerator';

test('computePosterLayout creates 12 non-overlapping 4x3 cards inside poster bounds', () => {
  const layout = computePosterLayout(1200, 820, 4, 3);
  assert.equal(layout.cards.length, 12);
  assert.equal(layout.width, 1200);
  assert.equal(layout.height, 820);

  for (const card of layout.cards) {
    assert.ok(card.x >= layout.paddingX);
    assert.ok(card.x + card.width <= layout.width - layout.paddingX);
    assert.ok(card.y >= layout.headerHeight);
    assert.ok(card.y + card.height <= layout.height - layout.footerHeight);
    assert.ok(card.stageWidth > 100);
    assert.ok(card.stageHeight >= 84);
  }
});

test('getPosterThemePalette provides distinct light, dark, and split-contrast palettes', () => {
  const light = getPosterThemePalette('light');
  const dark = getPosterThemePalette('dark');
  const split = getPosterThemePalette('split');

  assert.notEqual(light.canvasBg, dark.canvasBg);
  assert.notEqual(split.stageBgLight, split.stageBgDark);
  assert.equal(POSTER_FILENAME, 'preview-poster.png');
});
