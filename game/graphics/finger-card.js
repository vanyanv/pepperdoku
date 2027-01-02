// A card that answers to a finger: nothing on it is a picture that only leans, all of it moves, and a finger or a tilt moves it. Same layers and same use as
// layered-card.js. finger-shader.js is what these cards have in common, and FINGER_LOOKS what each of them is: how it looks, and how it moves.
// The rows are in data/prints-*.js, and data/finger-cards.js says what one can do with each card, for the page around it.
import { layeredSheet } from '../art.js';
import { glColorOf } from '../lib/colors.js';
import { lessMotion } from '../lib/less-motion.js';
import { mix } from '../lib/math.js';
import { ownLayers } from '../rules/layered-kinds.js';
import { pieceById } from '../rules/piece-catalog.js';
import { prepareProgram } from './card-chip.js';
import { mountOnCanvas } from './card-on-canvas.js';
import { FINGER_LOOKS } from './finger-looks.js';
import { fingerFragment } from './finger-shader.js';
import { createEntrance } from './layered-entrance.js';
import { ASLEEP_SIZE } from './layered-card.js';
import { printWords } from './layered-words.js';

const INPUT_OF = { sky: 'tSky', her: 'tHer', frame: 'tFrame', win: 'tWin', extra: 'tX' },
  PICTURES = ['tSky', 'tHer', 'tFrame', 'tText', 'tBack', 'tX', 'tWin'],
  SLOTS = [...PICTURES, 'tFilm'], // no film plays on these, but the slot after them is taken
  STEP = 1 / 60, // seconds, when time passes without being drawn
  COMES_TO_REST = 4; // seconds that things still move after a touch, for who wants less motion

/** The words: on the foot of a frame, or large and with an outline on a card without one */
const ON_FRAME = { y: 1196, size: 74, max: 760, wide: 740, line: true, color: '#fff', soft: '#ffffffd0' },
  ON_PICTURE = {
    y: 1165,
    size: 104,
    max: 880,
    wide: 800,
    line: true,
    color: '#fff',
    soft: '#fff',
    stroke: '#0d0a1ecc',
  };

/** win: [left, right, top, bottom] in parts of the card -> [x, y, half its width, half its height] in card widths */
const holeOf = ([left, right, top, bottom]) => [
  (left + right) / 2 - 0.5,
  0.7 - 0.7 * (top + bottom),
  (right - left) / 2,
  0.7 * (bottom - top),
];

/**
 * What a finger does, for the look: x, y from the middle of the card in card widths; isDown; isNew in the first frame; movedX, movedY since the last frame;
 * leanX, leanY: how the card is held, -1 to 1.
 */
const restingHand = () => ({ x: 0, y: 0, isDown: false, isNew: false, movedX: 0, movedY: 0, leanX: 0, leanY: 0 });

/** Moves a hand, or a finger nobody has: some looks show what they can do with one. */
function touch(hand, x, y, isDown) {
  if (isDown && hand.isDown) {
    hand.movedX += x - hand.x;
    hand.movedY += y - hand.y;
  }
  if (isDown) {
    hand.isNew ||= !hand.isDown;
    hand.x = x;
    hand.y = y;
  }
  hand.isDown = !!isDown;
}

/**
 * canvas, still, room and what comes back: see mountOnCanvas; sleep() and wakeUp(): see layered-entrance.js. And act(): it does by itself what a finger would do.
 * row: { id, kind, look: its name in FINGER_LOOKS, name, ink, light, back, win: the hole in its frame, sky, her, text }, lengths as in layered-card.js.
 * sentence: what Pepper says about it. font: where the font is, if the page doesn't have it
 */
export function mountFinger(canvas, row, { sentence = '', font, still = false, ...rest } = {}) {
  const look = FINGER_LOOKS[row.look],
    hand = restingHand(),
    life = look.create(hand),
    isCalm = () => still || lessMotion(),
    entrance = createEntrance(row.kind),
    hole = row.win ? holeOf(row.win) : [0, 0, 0.5, 0.7],
    words = { name: row.name, text: { ...(row.win ? ON_FRAME : ON_PICTURE), ...row.text } },
    ink = glColorOf(row.ink),
    light = glColorOf(row.light),
    name = `finger ${row.look}`;
  let clock = 0, // seconds that have passed on this card
    movesUntil = 0, // the same, for who wants less motion
    shownFor = -1; // seconds since act() began to move a finger of its own, or -1

  function showItself() {
    const { lasts, at } = life.demo;
    shownFor += STEP;
    const isOver = shownFor > lasts,
      { x = 0, y = 0, isDown = false, leanX = null, leanY = 0 } = isOver ? {} : at(shownFor);
    touch(hand, x, y, isDown);
    card.tilt(leanX, leanY);
    if (isOver) shownFor = -1;
  }
  function pass(seconds) {
    if (shownFor >= 0) showItself();
    clock += seconds;
    life.move(seconds, clock);
    hand.isNew = false;
    hand.movedX = hand.movedY = 0;
  }
  /** Time that nobody sees: until everything has found its place. */
  function settle() {
    life.settle?.();
    for (let i = 0; i < life.settles / STEP; i++) pass(STEP);
  }

  const card = mountOnCanvas(
    canvas,
    row,
    {
      pictures: () => ({
        ...Object.fromEntries(
          ownLayers(pieceById(row.id)).map(part => [
            INPUT_OF[part],
            [layeredSheet(row.id, part), part === 'win' && row.win ? 'g' : 'a'],
          ]),
        ),
        ...(life.sheet && { tX: [name, 'c', () => life.sheet.canvas] }),
        tText: [`words:${row.id}:${sentence}`, 'a', () => printWords(words, sentence, font)],
        tBack: [layeredSheet(row.back, 'back'), 'c'],
      }),
      slots: () => PICTURES,
      prepare: chip => prepareProgram(chip, name, fingerFragment(look.shader), SLOTS),
      program: chip => chip.others.get(name),
      lean(x, y) {
        hand.leanX = x;
        hand.leanY = y;
      },
      touch(x, y, isDown) {
        shownFor = -1;
        touch(hand, x, y, isDown);
      },
      move(seconds) {
        entrance.move(seconds);
        if (hand.isDown || shownFor >= 0) movesUntil = clock + COMES_TO_REST;
        if (!isCalm() || clock < movesUntil) pass(seconds);
      },
      send(gl, u, { back, lampOn, pictures }) {
        const now = entrance.now(),
          [x, y, size, before] = row.her || [0, 0, 1, 0];
        gl.uniform4f(u.uWin, ...hole);
        gl.uniform4f(u.uSky, ...row.sky);
        gl.uniform4f(u.uHer, x, y, size * mix(ASLEEP_SIZE, 1, now.out), before * now.out);
        gl.uniform4f(u.uAct, now.light, now.sweep, now.flash, 0);
        gl.uniform4f(u.uFinger, hand.x, hand.y, hand.isDown ? 1 : 0, 0);
        gl.uniform3f(u.uInk, ...ink);
        gl.uniform3f(u.uInk2, ...light);
        gl.uniform1f(u.uT, clock);
        gl.uniform1f(u.uLamp, lampOn);
        gl.uniform1f(u.uBack, back ? 1 : 0);
        life.send(gl, u);
        life.sheet?.send(gl, PICTURES.indexOf('tX'), pictures.tX.texture);
      },
    },
    { still, ...rest },
  );
  if (isCalm()) settle();
  return Object.assign(card, {
    sleep: entrance.sleep,
    wakeUp: () => entrance.wakeUp(!lessMotion()),
    /** Gives how many seconds something moves then. */
    act() {
      const lasts = (life.demo?.lasts ?? life.settles) + COMES_TO_REST;
      if (life.demo) shownFor = 0;
      else life.act?.();
      movesUntil = clock + lasts;
      return lasts;
    },
  });
}
