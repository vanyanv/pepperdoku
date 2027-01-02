// The curves movements follow, by what they are for. Springs are in springs.js. A curve that only one movement has is named in that movement's own file.
// Some are nearly the same. They were tuned one by one: don't join them, players would see it.
export const EASE = {
  /** something comes, fast, and settles */
  arrive: 'cubic-bezier(.3,.7,.1,1)',
  /** the usual one: a strong start and a soft end */
  out: 'cubic-bezier(.2,.8,.2,1)',
  /** a page falls away */
  leave: 'cubic-bezier(.5,0,.8,.5)',
  /** down again after a hop */
  fall: 'cubic-bezier(.5,0,.9,.5)',
  /** lands, a little too far, and back */
  land: 'cubic-bezier(.2,1.35,.4,1)',
  /** a ring of light spreads */
  light: 'cubic-bezier(.1,.7,.3,1)',
};
