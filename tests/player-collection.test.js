import test from 'node:test';
import assert from 'node:assert/strict';
import { OWNED_PLAYER_RARITY_ORDER, sortOwnedPlayers } from '../src/player-collection.js';

test('owned players are sorted from legendary to common, then by name', () => {
  const players = [
    { id: 'r2', name: 'Zed', rarity: 'RARE' },
    { id: 'l2', name: 'Jordan', rarity: 'LEGEND' },
    { id: 'e2', name: 'Tatum', rarity: 'EPIC' },
    { id: 'l1', name: 'Curry', rarity: 'LEGEND' },
    { id: 'c1', name: 'Bench', rarity: 'COMMON' }
  ];
  const sorted = sortOwnedPlayers(players, player => player.rarity);

  assert.deepEqual(
    sorted.map(player => player.id),
    ['l1', 'l2', 'e2', 'r2', 'c1']
  );
  assert.deepEqual(OWNED_PLAYER_RARITY_ORDER, ['LEGEND', 'EPIC', 'RARE', 'COMMON']);
  assert.deepEqual(players.map(player => player.id), ['r2', 'l2', 'e2', 'l1', 'c1']);
});

test('unknown rarity values are safely placed with common players', () => {
  const players = [
    { name: 'Unknown', rarity: 'UNLISTED' },
    { name: 'Rare', rarity: 'RARE' },
    { name: 'Common', rarity: 'COMMON' }
  ];
  assert.deepEqual(
    sortOwnedPlayers(players, player => player.rarity).map(player => player.name),
    ['Rare', 'Common', 'Unknown']
  );
});
