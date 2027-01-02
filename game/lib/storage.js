// Small things kept in this browser. A browser may refuse that (private windows, a full disk), and then the game goes on without:
// reading gives null, and writing tells whether it worked. The saved game itself is not kept with this, see state/.

/** What was kept under this name, or null. */
export function readText(name) {
  try {
    return localStorage.getItem(name);
  } catch {
    return null;
  }
}

/** True when it is kept. */
export function writeText(name, text) {
  try {
    localStorage.setItem(name, text);
    return true;
  } catch {
    return false;
  }
}

/** The same for lists and objects. null, too, when what is there can't be read. */
export function readJson(name) {
  try {
    return JSON.parse(readText(name));
  } catch {
    return null;
  }
}

/** True when it is kept. */
export const writeJson = (name, value) => writeText(name, JSON.stringify(value));
