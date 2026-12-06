import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');

test('Stephen Curry has maxed long-range skill, elite speed and elite agility', () => {
  assert.match(source, /\['Stephen Curry','SUPERSTAR','3PT · HANDLE','LIMITLESS RANGE',\{shooting:108,threePoint:120,handle:104,speed:105,agility:120,drive:90,stamina:94,defense:57\}\]/);
});

test('long-range shots use the dedicated three-point rating for user and CPU', () => {
  assert.ok(source.includes("getEffectiveShotStat(user,perimeterShot)"));
  assert.ok(source.includes("getEffectiveShotStat(cpu,perimeterShot)"));
  assert.ok(source.includes("isTwoPointShot(user,hoopTarget.z-getAttackDirection('user')*.65)"));
  assert.ok(source.includes("isTwoPointShot(cpu,hoopTarget.z-getAttackDirection('cpu')*.65)"));
});

test('agility affects live player acceleration and braking', () => {
  assert.ok(source.includes("getPlayerAgilityScale(user)"));
  assert.ok(source.includes("getPlayerAgilityScale(cpu)"));
  assert.ok(source.includes("calculateAgilityMovementProfile(getEffectiveStat(player,'agility'))"));
});


test('collection detail keeps the original four displayed player attributes', () => {
  const selectedStats = source.slice(
    source.indexOf("'<div class=\"selected-stats\">'"),
    source.indexOf("'<div class=\"upgrade-cost\">")
  );
  assert.ok(selectedStats.includes('player.stats.threePoint'));
  assert.deepEqual(
    [...selectedStats.matchAll(/<span>([^<]+) <b>/g)].map(match => match[1]),
    ['슛', '드리블', '속도', '수비']
  );
  assert.ok(!selectedStats.includes('player.stats.agility'));
});
