// Small sums for everything that moves in the opening.
import { clamp, easeInOut } from '../../../lib/math.js';

/** Between 0 and 1. Every frame asks this many times. */
export const part = value => clamp(value, 0, 1);

/** Slow, fast, slow: 0 to 1. Before and after it stays at the end. */
export const ease = time => easeInOut(part(time));

/** Fast, then slower and slower */
export const easeOut = time => 1 - (1 - part(time)) ** 3;

/** How far time is on its way from one moment to another, 0 to 1 */
export const between = (time, from, to) => part((time - from) / (to - from));

/** Anything between two numbers. The high one comes first, because most of the time it is the only one. */
export const random = (high = 1, low = 0) => low + Math.random() * (high - low);

const LONGEST_STEP = 0.008;
/**
 * Pulls thing[key] to a number like a spring, and keeps its speed in thing['v' + key], where a finger may leave some.
 * In small steps, so that a slow frame ends at the same place as many fast ones.
 */
export function spring(thing, key, to, stiffness, damping, seconds) {
  const speed = 'v' + key,
    steps = Math.ceil(seconds / LONGEST_STEP),
    step = seconds / steps;
  for (let i = steps; i--;) {
    thing[speed] = (thing[speed] || 0) + ((to - thing[key]) * stiffness - (thing[speed] || 0) * damping) * step;
    thing[key] += thing[speed] * step;
  }
}
