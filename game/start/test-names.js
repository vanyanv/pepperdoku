// The kit under the short names of the time when it was one file. Only the tests use them, as window.pd.ui. The game imports from the files themselves.
// A new function of the kit needs no line here, unless a test asks for it.

export { $ } from '../lib/dom.js';
export { counted as some } from '../lib/numbers.js';
export { escapeHtml as esc } from '../lib/text.js';

export { app, inkColor as INK, pager } from '../ui/app-element.js';
export { afterPaint as after } from '../ui/after-paint.js';
export { buttonRow as buttons, onEach as each, swapButtons as swap } from '../ui/buttons.js';
export { currentScreen as cur } from '../ui/current-screen.js';
export { applyCalm as calmer, calm, landscape as land, wideWindow as wide } from '../ui/display-mode.js';
export { refreshHome as posters, registerHome as plug } from '../ui/home-slot.js';
export { CLOSE, FISH, HEART, PAW, sevenNaps as seven } from '../ui/icons.js';
export { textWidth as textWide } from '../ui/letter-widths.js';
export { moves } from '../ui/motion-slot.js';
export { fitNames as names } from '../ui/name-fit.js';
export { goBack, goHome as home, openScreen as go, setBack, VIEW } from '../ui/open-screen.js';
export {
  pageButtons as arrows,
  pageInWords as pageOf,
  roomOnScreen as area,
  swipePages as leaf,
  turnPage as turnTo,
} from '../ui/pages.js';
export {
  homeSaysItWaits as carried,
  loadForPlayer as need,
  loadModule as lazy,
  isScreen as knows,
} from '../ui/screen-loader.js';
export { share } from '../ui/share.js';
export { canSharePictures as sendsPictures } from '../ui/device-share.js';
export { shareLink as linkTo, siteAddress as site } from '../ui/share-links.js';
export { closeSheet, onSheet, openSheet as sheet, sheetRow as row, sheetSwitch as sw } from '../ui/sheet.js';
export { colorAround as around, onShow, showScreen as show, wipeAway as wipe } from '../ui/show-screen.js';
export { glideIn as glide, onSwipe as sideways } from '../ui/swipe.js';
export { onTabs, rememberTab as openTab, tabPanels as tabs, tabRow, wireTabPanels as tabbed } from '../ui/tabs.js';
export { holdTaps as hush, isDoubleTap as twin, noteTap as meant, untilStill as moving } from '../ui/taps.js';
export {
  fitScreen as refit,
  fitText as fit,
  fitTitle as head,
  makeRoomForNote as roomy,
  titleStretches as heads,
} from '../ui/text-fit.js';
export { applyTextSize as text, scaled as large } from '../ui/text-size.js';
export { toast } from '../ui/toast.js';
export { feel } from '../ui/touch-feel.js';
export { onResize } from '../ui/window-size.js';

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
