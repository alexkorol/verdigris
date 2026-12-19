import assert from 'node:assert/strict';
import { test } from 'node:test';
import { needsSessionArcPosition, sessionArcThreat } from './session-arc-threat.mjs';

const monster = (uuid, type, x, current, rarity = 'common') => ({
  uuid, x, y: 85, rarity, hp: { current, max: Math.max(current, 12) }, behaviour: { type },
});

test('final-death fixture does not select the low-HP support seen in failing CI', () => {
  const support = monster('channeler', 'support', 97, 12);
  const buffer = monster('buffer', 'buffer', 98, 8);
  const dead = monster('dead', 'melee', 98, 0);
  const warden = monster('warden', 'melee', 99, 100, 'elite');
  const attacker = monster('attacker', 'melee', 100, 28);
  const state = { x: 98, y: 85, monsters: [support, dead, warden, attacker] };
  assert.equal([...state.monsters].filter(m => m.hp.current > 0 && m.rarity !== 'elite')
    .sort((a, b) => a.hp.max - b.hp.max
      || Math.abs(a.x - state.x) - Math.abs(b.x - state.x))[0], support);
  assert.equal(sessionArcThreat(state), attacker);
  assert.equal(sessionArcThreat({ ...state, monsters: [...state.monsters, buffer] }), attacker);
  assert.equal(sessionArcThreat({ ...state, monsters: [support, buffer, dead, warden] }), undefined);
  assert.equal(needsSessionArcPosition(state, attacker), true);
  assert.equal(needsSessionArcPosition({ x: 99, y: 85 }, attacker), false);
  assert.equal(needsSessionArcPosition({ x: 99, y: 84 }, attacker), false);
});
