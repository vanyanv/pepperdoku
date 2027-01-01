// Finds the answers of a board by trying everything. It says what is right, not how somebody would work it out: board-hints.js does that.
import { answerText, patchNumbers } from './board-logic.js';

/**
 * Visit every solution, row by row; onSolution(cols) returns true to stop.
 * `patch` is an array of patch numbers. A branch is dropped as soon as some patch still
 * without a Pepper has no free column left in the remaining rows.
 */
function eachSolution(n, patch, onSolution) {
  const all = (1 << n) - 1;
  const cols = new Uint8Array(n);
  // reach[row * n + p]: columns where patch p has squares in this row or lower.
  const reach = new Uint16Array((n + 1) * n);
  for (let i = n * n - 1; i >= 0; i--) {
    const row = Math.floor(i / n);
    if (i % n === n - 1) reach.copyWithin(row * n, (row + 1) * n, (row + 2) * n);
    reach[row * n + patch[i]] |= 1 << (i % n);
  }
  const dfs = (row, freeCols, freePatches, lastBit) => {
    if (row === n) return onSolution(cols);
    for (let m = freePatches; m; m &= m - 1) {
      if (!(reach[row * n + 31 - Math.clz32(m & -m)] & freeCols)) return false;
    }
    for (let m = freeCols & ~((lastBit << 1) | (lastBit >> 1)); m; m &= m - 1) {
      const bit = m & -m;
      const c = 31 - Math.clz32(bit);
      const p = 1 << patch[row * n + c];
      if (!(freePatches & p)) continue;
      cols[row] = c;
      if (dfs(row + 1, freeCols ^ bit, freePatches ^ p, bit)) return true;
    }
    return false;
  };
  dfs(0, all, all, 0);
}

/** Number of solutions of board r, counting no further than `limit`. */
export function countSolutions(n, r, limit = 2) {
  let count = 0;
  eachSolution(n, patchNumbers(r), () => ++count >= limit);
  return count;
}

/** The answer to a board as text, one column per row, or '' when there is none. */
export function solve(n, r) {
  let answer = '';
  eachSolution(n, patchNumbers(r), cols => {
    answer = answerText(cols);
    return true;
  });
  return answer;
}

// Ends of boards that are known to have no solution: which columns and patches are left and where the last Pepper is, and
// when that was found out. It holds until a square in the rows it is about moves, so one search spares the next ones work.
const DEAD_ENDS = 1 << 14;
const deadKey = new Int32Array(DEAD_ENDS);
const deadAt = new Int32Array(DEAD_ENDS);
let moveCount = 0;

/**
 * Looks for solutions of a board other than `sol`, in the order of eachSolution, while its borders move square by square.
 * After a move only two kinds of solution can come first: one through the square that moved, or one after the last
 * rival, since everything before that has been looked at. So a whole nudging costs about as much as one search.
 */
export function searchForRivals(n, patch, sol) {
  const all = (1 << n) - 1;
  const cols = new Uint8Array(n);
  const last = new Uint8Array(n);
  // Columns where patch p has squares: here[row * n + p] in this row, from[row * n + p] in this row or lower.
  const here = new Uint16Array(n * n);
  const from = new Uint16Array((n + 1) * n);
  for (let i = 0; i < n * n; i++) here[Math.floor(i / n) * n + patch[i]] |= 1 << (i % n);
  for (let k = n * n - 1; k >= 0; k--) from[k] = from[k + n] | here[k];
  const changed = new Int32Array(n + 1).fill(++moveCount); // when a square in this row or lower last moved

  let viaRow = -1;
  let viaCol = 0; // when set, a solution has to go through this square
  // side: 1 while the rows so far are those of `last` and only what comes after it counts, -1 the same for before, else 0
  // own: are the rows so far those of `sol`?
  const dfs = (row, freeCols, freePatches, lastBit, side, own) => {
    if (row === n) return !side && !own;
    if (row === viaRow) {
      // its column and patch were set aside from the start
      const bit = 1 << viaCol;
      if (bit & ((lastBit << 1) | (lastBit >> 1)) || (side && viaCol > last[row])) return false;
      cols[row] = viaCol;
      return dfs(
        row + 1,
        freeCols,
        freePatches,
        bit,
        side && viaCol === last[row] ? side : 0,
        own && viaCol === sol[row],
      );
    }
    let m = freeCols & ~((lastBit << 1) | (lastBit >> 1));
    if (row === viaRow - 1) m &= ~((5 << viaCol) >> 1);
    if (side) m &= side > 0 ? -1 << last[row] : (2 << last[row]) - 1;
    if (!m) return false;

    const alone = !side && !own && row > viaRow; // how it goes on no longer depends on the rows so far
    const key = freeCols | (freePatches << 12) | ((31 - Math.clz32(lastBit)) << 24);
    const slot = Math.imul(key, 0x9e3779b1) >>> 18;
    if (alone && deadKey[slot] === key && deadAt[slot] >= changed[row]) return false;

    // A patch without a free column further down gets its Pepper in this row. Only one patch can.
    let needed = -1;
    for (let q = freePatches, below = (row + 1) * n; q; q &= q - 1) {
      const p = 31 - Math.clz32(q & -q);
      if (from[below + p] & freeCols) continue;
      if (needed >= 0) return false;
      needed = p;
    }
    if (needed >= 0) m &= here[row * n + needed];
    for (; m; m &= m - 1) {
      const bit = m & -m;
      const c = 31 - Math.clz32(bit);
      const p = 1 << patch[row * n + c];
      if (!(freePatches & p)) continue;
      cols[row] = c;
      if (dfs(row + 1, freeCols ^ bit, freePatches ^ p, bit, side && c === last[row] ? side : 0, own && c === sol[row]))
        return true;
    }
    if (alone) {
      deadKey[slot] = key;
      deadAt[slot] = moveCount;
    }
    return false;
  };

  let moved = -1;
  return {
    /** Square i now belongs to patch q. */
    move(i, q) {
      const c = i % n;
      const bit = 1 << c;
      const p = patch[i];
      patch[i] = q;
      moved = i;
      moveCount++;
      here[i - c + p] &= ~bit;
      here[i - c + q] |= bit;
      for (let k = i - c, row = Math.floor(i / n); row >= 0; k -= n, row--) {
        from[k + p] = from[k + n + p] | here[k + p];
        from[k + q] = from[k + n + q] | here[k + q];
        changed[row] = moveCount;
      }
    },
    /** The next rival as columns, good until the next call, or null when `sol` is the only solution. */
    next() {
      let found;
      if (moved < 0) found = dfs(0, all, all, 0, 0, true);
      else {
        viaRow = Math.floor(moved / n);
        viaCol = moved % n;
        found = dfs(0, all ^ (1 << viaCol), all ^ (1 << patch[moved]), 0, -1, true);
        viaRow = -1;
        found ||= dfs(0, all, all, 0, 1, true);
      }
      if (!found) return null;
      last.set(cols);
      return last;
    },
  };
}
