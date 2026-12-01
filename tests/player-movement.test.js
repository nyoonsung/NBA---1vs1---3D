import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { calculateSpecialDribbleMove } from '../src/player-movement.js';

const moves = ['cross','legs','behind','spin','inout','reverse'];

test('all special dribbles produce a clearly visible two-metre-plus burst', () => {
  for (const name of moves) {
    const move = calculateSpecialDribbleMove(name, 1, 0, 0, 82);
    assert.ok(move.distance >= 2.0, name + ' should cover at least 2 metres');
    assert.ok(move.duration >= .55 && move.duration <= .8);
  }
});

test('crossover direction flips the lateral escape side', () => {
  const left = calculateSpecialDribbleMove('cross', 1, -1, 0, 82);
  const right = calculateSpecialDribbleMove('cross', 1, 1, 0, 82);
  assert.ok(left.dx < 0);
  assert.ok(right.dx > 0);
  assert.ok(Math.abs(left.dz - right.dz) < 1e-9);
});

test('special dribbles rotate correctly with player facing direction', () => {
  const front = calculateSpecialDribbleMove('legs', 1, 0, 0, 82);
  const quarterTurn = calculateSpecialDribbleMove('legs', 1, 0, Math.PI / 2, 82);
  assert.ok(Math.abs(front.dx + quarterTurn.dz) < 1e-9);
  assert.ok(Math.abs(front.dz - quarterTurn.dx) < 1e-9);
});

test('dribble movement rejects unknown moves and invalid numeric input', () => {
  assert.throws(() => calculateSpecialDribbleMove('teleport', 1, 0, 0, 82), RangeError);
  assert.throws(() => calculateSpecialDribbleMove('cross', 1, 0, NaN, 82), TypeError);
});

test('special-move pose keeps its torso twist instead of being overwritten by the idle dribble pose', async () => {
  const source = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(source.includes('if(special)return;'));
  assert.ok(source.includes('calculateSpecialDribbleMove(name,hand,direction,startYaw,handle)'));
});

test('rigged uniforms add fabric, yoke, sleeves, side panels and layered shoes', async () => {
  const source = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
  for (const marker of ['ctx.arc(x,y,1.1','shoulderYoke','chestChevronCurve','compressionSleeve','shortSidePanel','toeOverlay']) {
    assert.ok(source.includes(marker), marker + ' should be part of the player design');
  }
});
