import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampWindowRect,
  detectResizeEdge,
  edgeToCursorState,
  encodePngToCur,
  generateInstallBat,
  generateInstallPs1,
  generateReadmeTxt,
  generateUninstallBat,
  generateUninstallPs1,
  generateWindowsInf,
  resizeWindowByEdge,
  sanitizePackName,
} from './cursorExport';

test('sanitizePackName removes Windows-illegal path characters and falls back cleanly', () => {
  assert.equal(sanitizePackName('  Anime:Pack/2026*  '), 'AnimePack2026');
  assert.equal(sanitizePackName('   '), 'MyCursorPack');
});

test('generateWindowsInf includes required Windows sections and all 12 state entries', () => {
  const inf = generateWindowsInf({
    packName: 'ChibiDemo',
    formats: { busy: 'ani', normal: 'cur', text: 'ani' },
  });

  assert.match(inf, /\[Version\]/);
  assert.match(inf, /\[DefaultInstall\]/);
  assert.match(inf, /\[Scheme\.Reg\]/);
  assert.match(inf, /\[Scheme\.Cur\]/);
  assert.match(inf, /\[Strings\]/);
  assert.match(inf, /SCHEME_NAME = "ChibiDemo"/);
  assert.match(inf, /01-Normal-Select\.cur/);
  assert.match(inf, /04-Busy\.ani/);
  assert.match(inf, /06-Text-Select\.ani/);
  assert.match(inf, /12-Link-Select\.cur/);
});

test('generateInstallPs1 and generateInstallBat emit valid one-click Windows auto-apply scripts', () => {
  const ps1 = generateInstallPs1({
    packName: "Crimson's Pack",
    formats: { working: 'ani' },
  });
  assert.match(ps1, /LOCALAPPDATA/);
  assert.match(ps1, /Crimson''s Pack/);
  assert.match(ps1, /01-Normal-Select\.cur/);
  assert.match(ps1, /03-Working-Background\.ani/);
  assert.match(ps1, /12-Link-Select\.cur/);
  assert.match(ps1, /SystemParametersInfo\(0x0057/);
  assert.match(ps1, /HKCU:\\Control Panel\\Cursors\\Schemes/);

  const bat = generateInstallBat('CrimsonPack');
  assert.match(bat, /Install\.ps1/);
  assert.match(bat, /powershell -NoProfile -ExecutionPolicy Bypass/);
});

test('generateUninstallPs1 and generateUninstallBat restore default Windows cursors cleanly', () => {
  const ps1 = generateUninstallPs1('CrimsonPack');
  assert.match(ps1, /aero_arrow\.cur/);
  assert.match(ps1, /'Scheme Source' -Value 2/);
  assert.match(ps1, /Remove-ItemProperty/);
  assert.match(ps1, /SystemParametersInfo\(0x0057/);

  const bat = generateUninstallBat('CrimsonPack');
  assert.match(bat, /Uninstall\.ps1/);
  assert.match(bat, /powershell -NoProfile -ExecutionPolicy Bypass/);
});

test('generateReadmeTxt outputs clear English instructions for both installer modes', () => {
  const readme = generateReadmeTxt('CrimsonPack', 64, ['03-Working-Background.ani (6 FPS)']);
  assert.match(readme, /Install\.bat/);
  assert.match(readme, /Uninstall\.bat/);
  assert.match(readme, /Install\.inf/);
  assert.match(readme, /64x64 px/);
  assert.match(readme, /03-Working-Background\.ani/);
});

test('encodePngToCur writes valid ICONDIR cursor header, hotspot coordinates, and payload offset', () => {
  const fakePng = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 99, 100]);
  const cur = encodePngToCur(fakePng, 64, 64, 10, 8);
  const view = new DataView(cur.buffer);

  assert.equal(cur.byteLength, 22 + fakePng.byteLength);
  assert.equal(view.getUint16(0, true), 0); // reserved
  assert.equal(view.getUint16(2, true), 2); // type = cursor
  assert.equal(view.getUint16(4, true), 1); // count = 1
  assert.equal(view.getUint8(6), 64); // width
  assert.equal(view.getUint8(7), 64); // height
  assert.equal(view.getUint16(10, true), 10); // hotspot X
  assert.equal(view.getUint16(12, true), 8); // hotspot Y
  assert.equal(view.getUint32(14, true), fakePng.byteLength);
  assert.equal(view.getUint32(18, true), 22);
  assert.deepEqual(Array.from(cur.slice(22)), Array.from(fakePng));
});

test('encodePngToCur clamps out-of-range hotspots and encodes 256px as 0 byte', () => {
  const fakePng = new Uint8Array([1, 2, 3, 4]);
  const cur = encodePngToCur(fakePng, 256, 256, 500, -12);
  const view = new DataView(cur.buffer);

  assert.equal(view.getUint8(6), 0);
  assert.equal(view.getUint8(7), 0);
  assert.equal(view.getUint16(10, true), 255);
  assert.equal(view.getUint16(12, true), 0);
});

test('detectResizeEdge and edgeToCursorState mirror WM_NCHITTEST borders and corners', () => {
  assert.equal(detectResizeEdge(2, 2, 300, 200), 'top-left');
  assert.equal(detectResizeEdge(298, 198, 300, 200), 'bottom-right');
  assert.equal(detectResizeEdge(4, 100, 300, 200), 'left');
  assert.equal(detectResizeEdge(296, 100, 300, 200), 'right');
  assert.equal(detectResizeEdge(150, 4, 300, 200), 'top');
  assert.equal(detectResizeEdge(150, 196, 300, 200), 'bottom');
  assert.equal(detectResizeEdge(150, 100, 300, 200), 'none');

  assert.equal(edgeToCursorState('top-left'), 'resize-diag');
  assert.equal(edgeToCursorState('right'), 'resize-h');
  assert.equal(edgeToCursorState('none'), null);
});

test('clampWindowRect and resizeWindowByEdge keep window inside desktop bounds', () => {
  const clamped = clampWindowRect({ x: -40, y: 900, width: 400, height: 300 }, 800, 500);
  assert.equal(clamped.x, 8);
  assert.equal(clamped.y, 148);

  const resized = resizeWindowByEdge(
    { x: 100, y: 80, width: 320, height: 240 },
    'right',
    80,
    0,
    800,
    500,
  );
  assert.equal(resized.width, 400);
  assert.equal(resized.x, 100);
});
