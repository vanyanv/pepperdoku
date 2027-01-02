// Only a list of other names: the kit was one file once, and most of the game still takes it from here as `ui`, with the short names of that time.
// New code imports from the files themselves, by the names before "as". What each of them is for: see the file. window.pd.ui (tests) is this list, too.
//
// The order counts for what the files do when they load: the marks, then the listeners for taps.
import './printed-marks.js';

export { $ } from '../lib/dom.js';
export { counted as some } from '../lib/numbers.js';
export { escapeHtml as esc } from '../lib/text.js';

export { app, inkColor as INK, pager } from './app-element.js';
export { afterPaint as after } from './after-paint.js';
export { buttonRow as buttons, onEach as each, swapButtons as swap } from './buttons.js';
export { currentScreen as cur } from './current-screen.js';
export { applyCalm as calmer, calm, landscape as land, wideWindow as wide } from './display-mode.js';
export { refreshHome as posters, registerHome as plug } from './home-slot.js';
export { CLOSE, FISH, HEART, PAW, sevenNaps as seven } from './icons.js';
export { textWidth as textWide } from './letter-widths.js';
export { moves } from './motion-slot.js';
export { fitNames as names } from './name-fit.js';
export { goBack, goHome as home, openScreen as go, setBack, VIEW } from './open-screen.js';
export {
  pageButtons as arrows,
  pageInWords as pageOf,
  roomOnScreen as area,
  swipePages as leaf,
  turnPage as turnTo,
} from './pages.js';
export {
  homeSaysItWaits as carried,
  loadForPlayer as need,
  loadModule as lazy,
  isScreen as knows,
} from './screen-loader.js';
export { share } from './share.js';
export { canSharePictures as sendsPictures } from './device-share.js';
export { shareLink as linkTo, siteAddress as site } from './share-links.js';
export { closeSheet, onSheet, openSheet as sheet, sheetRow as row, sheetSwitch as sw } from './sheet.js';
export { colorAround as around, onShow, showScreen as show, wipeAway as wipe } from './show-screen.js';
export { glideIn as glide, onSwipe as sideways } from './swipe.js';
export { onTabs, rememberTab as openTab, tabPanels as tabs, tabRow, wireTabPanels as tabbed } from './tabs.js';
export { holdTaps as hush, isDoubleTap as twin, noteTap as meant, untilStill as moving } from './taps.js';
export {
  fitScreen as refit,
  fitText as fit,
  fitTitle as head,
  makeRoomForNote as roomy,
  titleStretches as heads,
} from './text-fit.js';
export { applyTextSize as text, scaled as large } from './text-size.js';
export { toast } from './toast.js';
export { feel } from './touch-feel.js';
export { onResize } from './window-size.js';

// These know what Pepper wears, so they live in parts/, above the kit. They leave this list with the last importer that takes them from here.
export {
  ABOVE_CHEERING as HIGH,
  headAddress as headOf,
  outfitAddress as fitOf,
  outfitWorn as worn,
  pepperChangedClothes as dress,
  pepperCheering as cheer,
  pepperInOutfit as pep,
  pepperInPose as cat,
  pepperOnTop as topper,
  placedPicture as still,
  poseAddress as poseOf,
} from '../parts/pepper-pictures.js';
export { endPoster as end } from '../parts/end-poster.js';
