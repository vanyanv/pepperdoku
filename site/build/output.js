// The files of the build, kept in memory until everything has been checked, and the small tools every step uses.
import { createHash } from 'node:crypto';
import { mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';

/** Stops the build with a sentence that says what to do. */
export const fail = message => {
  throw new Error(message);
};
/** Ten characters that change with any of the parts. They are in public names: see oldFolders() in hosting.js before changing how many. */
export const hash = (...parts) => {
  const h = createHash('sha256');
  for (const part of parts) h.update(part).update('\0');
  return h.digest('hex').slice(0, 10);
};
/** A text as a piece of a regular expression */
export const escapeRegex = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** HTML without its comments */
export const withoutComments = html => html.replace(/<!--(?!\[)[\s\S]*?-->/g, '');
/** Photos can carry the place where they were taken. */
export const withoutPlace = (name, data) => {
  if (/\.jpe?g$/i.test(name) && data.includes('Exif\0\0'))
    fail(`${name} carries EXIF data, which can include a home location. Strip it first.`);
  return data;
};

/** Path in dist -> Buffer */
export const files = new Map();
export const add = (path, data) => {
  files.set(path, Buffer.from(data));
  return path;
};
/** Adds a file under a/, with a hash in its name, so it can be kept for ever. Returns its path. */
export const addHashed = (name, data) => {
  const ending = extname(name);
  return add(`a/${basename(name, ending)}-${hash(data)}${ending}`, data);
};

/** Writes everything beside the old build first, so there is never half a build. */
export function write(out) {
  const fresh = `${out}.new`;
  rmSync(fresh, { recursive: true, force: true });
  for (const [path, data] of files) {
    mkdirSync(dirname(join(fresh, path)), { recursive: true });
    writeFileSync(join(fresh, path), data);
  }
  rmSync(out, { recursive: true, force: true });
  renameSync(fresh, out);
}
