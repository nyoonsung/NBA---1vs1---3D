import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('team branding is drawn from each player franchise', async () => {
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  assert.ok(source.includes('getPlayerUniformPalette(look,false,playerData.position,jerseyColors)'));
  assert.ok(source.includes('team.city'));
  assert.ok(source.includes('team.name'));
  assert.ok(source.includes('surname,256,91'));
  assert.ok(source.includes('const palette=getPlayerUniformPalette(look,isUser,playerData.position,jerseyColors)'));
});

test('gauge charge, release power and drive layups use player-specific durations', async () => {
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  assert.ok(source.includes('game.chargeDuration=getShotChargeDuration(user.data)'));
  assert.ok(source.includes('const chargeDuration=game.chargeDuration||getShotChargeDuration(user.data)'));
  assert.ok(source.includes('(performance.now()/1000-game.chargeStart)/chargeDuration'));
  assert.ok(!source.includes('elapsed/0.95'));
  assert.ok(!source.includes(')/.95'));
  assert.ok(!source.includes('performance.now()/1000-.78'));
});
