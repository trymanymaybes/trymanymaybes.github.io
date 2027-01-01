import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {keyframes, masks, style} from '../animation-playground/defaults.mjs';
import {validateKeyframes, validateMask, validatePng, validateStyle} from '../animation-playground/validation.mjs';

test('the tutorial defaults pass the same validation as reader edits', () => {
  assert.deepEqual(validateKeyframes(JSON.stringify(keyframes)), keyframes);
  assert.deepEqual(validateStyle(style), style);
  for (const original of Object.values(masks)) {
    assert.match(validateMask(original), /^M /);
  }
});

test('only bounded paths, numeric keyframes and hex colours reach the renderer', () => {
  for (const path of ['<svg onload="x">', 'M 0 0 L 4', 'M 0 0 L 3000 0', 'M 0 0 ' + 'L 1 2 '.repeat(800)]) {
    assert.throws(() => validateMask(path));
  }
  const overlapping = structuredClone(keyframes);
  overlapping.arrival[0][0] = overlapping.departure.at(-1)[0];
  assert.throws(() => validateKeyframes(JSON.stringify(overlapping)), /after the departure/);
  assert.throws(() => validateStyle({...style, gold:'#fff"'}));
  assert.throws(() => validateStyle({...style, tealAt:Infinity}));
});

test('local artwork passes PNG size and structure checks before decoding', async () => {
  const png = await readFile(new URL('../animation-playground/assets/background.png', import.meta.url));
  assert.equal((await validatePng(new Blob([png]))).type, 'image/png');
  await assert.rejects(validatePng(new Blob([png, 'extra bytes'])), /extra data/);
  const oversized = Buffer.from(png);
  oversized.writeUInt32BE(4096, 16);
  oversized.writeUInt32BE(4096, 20);
  await assert.rejects(validatePng(new Blob([oversized])), /2048/);
  const animated = Buffer.from(png);
  animated.write('acTL', 37, 'ascii');
  await assert.rejects(validatePng(new Blob([animated])), /still PNG/);
});

test('the worker encodes a looping GIF and refuses unsupported export sizes', async () => {
  const replies = [];
  let receive;
  globalThis.self = {
    addEventListener: (_, handler) => {receive = handler;},
    postMessage: data => replies.push(data)
  };
  try {
    await import('../animation-playground/encoder.mjs');
    const pixels = new Uint8Array(360 * 360 * 4).fill(255).buffer;
    receive({data:{type:'begin', size:720, fps:10, pixels}});
    assert.equal(replies.pop().type, 'error');
    receive({data:{type:'begin', size:360, fps:10, pixels}});
    assert.equal(replies.pop().type, 'ready');
    for (let frame = 0; frame < 70; frame++) receive({data:{type:'frame', pixels}});
    assert.deepEqual(replies.at(-1), {type:'frame', frames:70});
    receive({data:{type:'finish'}});
    const {type, buffer} = replies.at(-1);
    assert.equal(type, 'complete');
    const result = Buffer.from(buffer);
    assert.equal(result.subarray(0, 6).toString(), 'GIF89a');
    assert.equal(result.readUInt16LE(6), 360);
    assert.equal(result.readUInt16LE(8), 360);
    assert.ok(result.includes('NETSCAPE2.0'));
    assert.equal(result.at(-1), 0x3b);
  } finally {
    delete globalThis.self;
  }
});
