import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateLineDepthBlur,
  formatTime,
  getActiveLyricState,
  parseLrc,
  parseTtmlOrLrc,
} from './lyrics';
import { findNextFocusable, type RectBox } from './spatial';
import { filterTracks, INITIAL_TRACKS, validateNasSourceInput } from './catalog';
import {
  getDioramaPlanePose,
  getFumeCameraPose,
  splitFumeClauses,
} from './foliaStage';

test('formatTime formats tabular mm:ss accurately', () => {
  assert.equal(formatTime(0), '00:00');
  assert.equal(formatTime(65), '01:05');
  assert.equal(formatTime(248.9), '04:08');
  assert.equal(formatTime(-5), '00:00');
});

test('parseLrc parses timestamps and builds word-by-word tokens', () => {
  const sample = '[00:02.50]唱针轻落\n[00:08.00]Hello world';
  const lines = parseLrc(sample, 60);
  assert.equal(lines.length, 2);
  assert.equal(lines[0].time, 2.5);
  assert.equal(lines[0].words.length, 4);
  assert.equal(lines[1].text, 'Hello world');
  assert.equal(lines[1].words.length, 2);
});

test('parseTtmlOrLrc parses Apple Music TTML word-by-word spans cleanly', () => {
  const ttml = `<tt><body><div><p begin="00:04.00" end="00:08.00"><span begin="00:04.00" end="00:05.50">我愿</span><span begin="00:05.50" end="00:08.00">倾听</span></p></div></body></tt>`;
  const lines = parseTtmlOrLrc(ttml, 182);
  assert.equal(lines.length, 1);
  assert.equal(lines[0].time, 4);
  assert.equal(lines[0].words.length, 2);
  assert.equal(lines[0].words[0].text, '我愿');
  assert.equal(lines[0].words[1].endTime, 8);
});

test('calculateLineDepthBlur scales smoothly in high mode and disables in low-spec TV mode', () => {
  assert.equal(calculateLineDepthBlur(0, 'high'), 0);
  assert.ok(calculateLineDepthBlur(1, 'high') > 0);
  assert.ok(calculateLineDepthBlur(3, 'high') > calculateLineDepthBlur(1, 'high'));
  assert.equal(calculateLineDepthBlur(3, 'low'), 0);
});

test('getActiveLyricState returns active line, word index, and bounded progress', () => {
  const lines = parseLrc('[00:00.00]一二三四\n[00:04.00]五六七八', 12);
  const before = getActiveLyricState(lines, -1);
  assert.equal(before.activeLineIndex, -1);

  const midFirst = getActiveLyricState(lines, 1.5);
  assert.equal(midFirst.activeLineIndex, 0);
  assert.equal(midFirst.activeWordIndex, 1);
  assert.ok(midFirst.wordProgress >= 0 && midFirst.wordProgress <= 1);

  const second = getActiveLyricState(lines, 5.1);
  assert.equal(second.activeLineIndex, 1);
  assert.ok(second.activeWordIndex >= 0);
});

test('findNextFocusable navigates 2D TV grid along D-pad directions', () => {
  const grid: RectBox[] = [
    { id: 'a1', left: 0, top: 0, width: 200, height: 100 },
    { id: 'a2', left: 220, top: 0, width: 200, height: 100 },
    { id: 'b1', left: 0, top: 120, width: 200, height: 100 },
    { id: 'b2', left: 220, top: 120, width: 200, height: 100 },
  ];

  assert.equal(findNextFocusable(grid[0], grid, 'right'), 'a2');
  assert.equal(findNextFocusable(grid[0], grid, 'down'), 'b1');
  assert.equal(findNextFocusable(grid[3], grid, 'left'), 'b1');
  assert.equal(findNextFocusable(grid[3], grid, 'up'), 'a2');
  assert.equal(findNextFocusable(grid[0], grid, 'left'), null);
});

test('validateNasSourceInput enforces protocol rules and blocks path traversal / SSRF', () => {
  assert.equal(validateNasSourceInput({ name: '', protocol: 'smb', endpoint: 'smb://192.168.1.5/Music' }).valid, false);
  assert.equal(validateNasSourceInput({ name: 'NAS', protocol: 'smb', endpoint: 'http://192.168.1.5/Music' }).valid, false);
  assert.equal(validateNasSourceInput({ name: 'NAS', protocol: 'smb', endpoint: 'smb://192.168.1.5/Music' }).valid, true);
  assert.equal(validateNasSourceInput({ name: 'WebDAV', protocol: 'webdav', endpoint: 'http://127.0.0.1:5005/music' }).valid, false);
  assert.equal(validateNasSourceInput({ name: 'WebDAV', protocol: 'webdav', endpoint: 'https://nas.home:5006/music' }).valid, true);
  assert.equal(validateNasSourceInput({ name: 'USB', protocol: 'usb', endpoint: '/storage/../etc/passwd' }).valid, false);
  assert.equal(validateNasSourceInput({ name: 'USB', protocol: 'usb', endpoint: '/storage/usb1/HiRes' }).valid, true);
});

test('filterTracks finds Fu Jing default featured track and filters by platform', () => {
  assert.equal(INITIAL_TRACKS[0].id, 'trk-fujing-listening');
  assert.equal(INITIAL_TRACKS[0].artist, '傅菁');

  const kugou = filterTracks(INITIAL_TRACKS, { platform: 'kugou' });
  assert.equal(kugou.length, 1);
  assert.equal(kugou[0].platform, 'kugou');

  const fujingMatch = filterTracks(INITIAL_TRACKS, { query: '傅菁' });
  assert.equal(fujingMatch.length, 1);
  assert.equal(fujingMatch[0].title, '我愿为你侧耳倾听');
});

test('Folia PV stage helpers split Fume clauses and compute 3D Diorama Z-corridor poses', () => {
  const split = splitFumeClauses('我愿为你侧耳倾听 每一句未说出口的心事');
  assert.equal(split.primary, '我愿为你侧耳倾听');
  assert.equal(split.secondary, '每一句未说出口的心事');
  assert.equal(split.watermark, '我听');

  const camA = getFumeCameraPose(1, 0.2);
  const camB = getFumeCameraPose(2, 0.2);
  assert.notEqual(camA.align, camB.align);

  const focal = getDioramaPlanePose(0, 0.5, 'high');
  const ahead = getDioramaPlanePose(1, 0.5, 'high');
  const lowAhead = getDioramaPlanePose(1, 0.5, 'low');
  assert.equal(focal.visible, true);
  assert.equal(focal.opacity, 1);
  assert.ok(ahead.zPx < focal.zPx);
  assert.ok(ahead.blurPx > 0);
  assert.equal(lowAhead.blurPx, 0);
});
