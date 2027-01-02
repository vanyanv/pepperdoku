// Boards that the server makes itself.
import { generate } from '../../../game/rules/board-generator.js';
import { randomHex } from './secrets.js';

/**
 * A new board: { n, r, s, t }. tier: how hard it should be. goes: so many are made at most until one is that hard. With a single go it may turn out
 * easier than asked for. tries: how long one go may take, see generate().
 */
export function newBoard({ n, tier, goes = 1, tries }) {
  let board;
  for (let i = 0; i < goes && board?.t !== tier; i++) board = generate({ n, tier, seed: randomHex(16), tries });
  return board;
}
