// The inks as numbers, for what is drawn outside the page's styles: pictures to share, WebGL, previews of links. In the styles they are --tomato and so on.
// Change one here and there together (docs/how-to.md lists every copy). At night the styles use others; a shared picture never does.

/** The inks by day. */
export const DAY_INKS = {
  tomato: '#ff5a36',
  cobalt: '#4f7dff',
  marigold: '#ffbe14',
  pink: '#ff8cbe',
  leaf: '#2fbf6b',
  violet: '#a578ff',
  sky: '#8fc7ff',
};
/** What is different while a pack is opened: these two are deeper there, on purpose. Also in opening.css. */
export const OPENING_INKS = { ...DAY_INKS, sky: '#35c3d8', violet: '#a06bff' };
/** What is different behind an outfit on its stage. */
export const STAGE_INKS = { ...DAY_INKS, pink: '#ff8fc0', leaf: '#3fbf6a' };

/** The one black, for lines and words, and the one yellow that says "this is the next step". */
export const BLACK = '#0f0d0e',
  LIME = '#dcec3a';
