// This fixture needs a direct attacker, not a healer or a buffer that can
// stay "engaged" with a player without ever inflicting damage.
const distance = (player, monster) => Math.hypot(player.x - monster.x, player.y - monster.y);

export function sessionArcThreat(state) {
  return state.monsters
    .filter(monster => monster.rarity !== 'elite' && monster.hp?.current > 0
      && monster.behaviour?.type === 'melee')
    .sort((a, b) => distance(state, a) - distance(state, b)
      || a.uuid.localeCompare(b.uuid))[0];
}

// The legacy melee controller attacks at a 1.6-tile radius. Leave a little
// margin but stop repositioning once the target can attack normally.
export function needsSessionArcPosition(state, monster) {
  return distance(state, monster) > 1.6;
}
