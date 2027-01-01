// Colors written as #rrggbb, and worked with as [red, green, blue]. Older iPhones can't mix colors in CSS, so it is done here.

/** '#ff8000' as [255, 128, 0] */
export const rgbOf = hex => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16));

/** The same from 0 to 1, as the graphics chip wants it. */
export const glColorOf = hex => rgbOf(hex).map(value => value / 255);

/** [255, 128, 0] as '#ff8000'. Rounds. */
export const hexOf = rgb => '#' + rgb.map(value => Math.round(value).toString(16).padStart(2, '0')).join('');

/** Two colors mixed. part: how much of the second, from 0 to 1. */
export function mixColors(first, second, part) {
  const other = rgbOf(second);
  return hexOf(rgbOf(first).map((value, i) => value + (other[i] - value) * part));
}
