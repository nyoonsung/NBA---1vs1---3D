export const OWNED_PLAYER_RARITY_ORDER = Object.freeze([
  'LEGEND',
  'EPIC',
  'RARE',
  'COMMON'
]);

const rarityRanks = new Map(
  OWNED_PLAYER_RARITY_ORDER.map((rarity, index) => [rarity, index])
);

/**
 * Return a new player array sorted by collection rarity, then player name.
 * Unknown rarity values are kept at the bottom with COMMON.
 */
export function sortOwnedPlayers(players, rarityOf) {
  if (!Array.isArray(players)) return [];
  if (typeof rarityOf !== 'function') {
    throw new TypeError('sortOwnedPlayers expects a rarityOf function.');
  }
  return [...players].sort((a, b) => {
    const rankA = rarityRanks.get(rarityOf(a)) ?? rarityRanks.get('COMMON');
    const rankB = rarityRanks.get(rarityOf(b)) ?? rarityRanks.get('COMMON');
    return rankA - rankB
      || String(a?.name ?? '').localeCompare(String(b?.name ?? ''), 'en');
  });
}
