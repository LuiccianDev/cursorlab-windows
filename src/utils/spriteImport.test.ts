import test from 'node:test';
import assert from 'node:assert/strict';
import {
  autoMapFilenames,
  computeSpriteSheetCells,
  isAlphaBufferEmpty,
  matchFilenameToCursorState,
} from './spriteImport';

test('matchFilenameToCursorState recognizes Windows registry names, numeric prefixes, and common creator filenames', () => {
  assert.equal(matchFilenameToCursorState('01-Normal-Select.png'), 'normal');
  assert.equal(matchFilenameToCursorState('Arrow.png'), 'normal');
  assert.equal(matchFilenameToCursorState('Help_Select.webp'), 'help');
  assert.equal(matchFilenameToCursorState('AppStarting.png'), 'working');
  assert.equal(matchFilenameToCursorState('03_loading.png'), 'working');
  assert.equal(matchFilenameToCursorState('wait_spinner.gif'), 'busy');
  assert.equal(matchFilenameToCursorState('Crosshair.svg'), 'precision');
  assert.equal(matchFilenameToCursorState('IBeam.png'), 'text');
  assert.equal(matchFilenameToCursorState('NWPen.png'), 'handwrite');
  assert.equal(matchFilenameToCursorState('not_allowed.png'), 'unavailable');
  assert.equal(matchFilenameToCursorState('SizeAll.png'), 'move');
  assert.equal(matchFilenameToCursorState('SizeWE.png'), 'resize-h');
  assert.equal(matchFilenameToCursorState('SizeNWSE.png'), 'resize-diag');
  assert.equal(matchFilenameToCursorState('Hand.png'), 'link');
  assert.equal(matchFilenameToCursorState('12_custom_icon.png'), 'link');
  assert.equal(matchFilenameToCursorState('random_banner_art.png'), null);
});

test('autoMapFilenames claims unique states first and flags duplicates cleanly', () => {
  const mapped = autoMapFilenames([
    'arrow.png',
    'normal_alt.png',
    'hand.png',
    'unknown.png',
  ]);
  assert.equal(mapped[0].assignedStateId, 'normal');
  assert.equal(mapped[0].duplicateOfPrior, false);
  assert.equal(mapped[1].detectedStateId, 'normal');
  assert.equal(mapped[1].assignedStateId, null);
  assert.equal(mapped[1].duplicateOfPrior, true);
  assert.equal(mapped[2].assignedStateId, 'link');
  assert.equal(mapped[3].assignedStateId, null);
  assert.equal(mapped[3].duplicateOfPrior, false);
});

test('computeSpriteSheetCells slices horizontal strips and grids cleanly within 16-frame cap', () => {
  const strip = computeSpriteSheetCells(256, 64, 4, 1, 16);
  assert.equal(strip.length, 4);
  assert.deepEqual(strip[0], { index: 0, col: 0, row: 0, x: 0, y: 0, width: 64, height: 64 });
  assert.deepEqual(strip[3], { index: 3, col: 3, row: 0, x: 192, y: 0, width: 64, height: 64 });

  const grid = computeSpriteSheetCells(256, 128, 4, 2, 6);
  assert.equal(grid.length, 6);
  assert.deepEqual(grid[4], { index: 4, col: 0, row: 1, x: 0, y: 64, width: 64, height: 64 });

  const capped = computeSpriteSheetCells(512, 512, 5, 5, 25);
  assert.equal(capped.length, 16);
});

test('isAlphaBufferEmpty distinguishes transparent cells from drawn cells', () => {
  const blank = new Uint8ClampedArray(16);
  assert.equal(isAlphaBufferEmpty(blank), true);

  const drawn = new Uint8ClampedArray(16);
  drawn[7] = 180;
  assert.equal(isAlphaBufferEmpty(drawn), false);
});
