// Where the kit meets motion/. That folder comes later than the first screen, or never for somebody who asked for less motion, and every screen works without it.

/**
 * motion/motion.js puts its functions in here. While `on` is false none of them may be called. Never replace this object, everybody holds on to it.
 *   on                     is motion there, and wanted?
 *   set(on)                switches it
 *   enter(to, from, back)  one screen takes the place of another; gives the animation
 *   sheet(panel)           a sheet came up
 *   ended(screen)          the poster after a board is there
 *   opening, win           the last Pepper's square opens into that poster
 *   land, hop              on the board: the squares arrive, Pepper jumps
 *   dress, toss            another outfit, the next card
 *   rest(), wake()         Pepper stops breathing, and goes on
 */
export const moves = { on: false };
