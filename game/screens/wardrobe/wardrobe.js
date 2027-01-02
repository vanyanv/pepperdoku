// Pepper's outfits: look through them, try them on, wear one. Every outfit at once: go('wardrobe'). One of them up close: go('wardrobe', 'pirate').
//   outfit-grid.js   all of them, with grid-pictures.js.   grid-zoom.js: the way from there to one of them, and back
//   outfit-page.js   one of them: the row of heads, changing to another one, fingers, the pictures that come next, and what makes it move (stage-host.js, poster-life.js)
//   outfit-offer.js  what an outfit's page says and offers.   wear-outfit.js: she puts it on
import { VIEW } from '../../ui/open-screen.js';
import { loadGridPictures } from './grid-pictures.js';
import { outfitGrid } from './outfit-grid.js';
import { outfitPage } from './outfit-page.js';
import { loadPosterLight, loadStage } from './poster-life.js';

export { wear } from './wear-outfit.js';

VIEW.wardrobe = (id, now) => (id == null ? outfitGrid() : outfitPage(id, now));

// Fetched when nothing else is going on, so nobody waits for it later. Without a limit: none of it is ever urgent
const whenQuiet = window.requestIdleCallback || setTimeout;
whenQuiet(() => loadPosterLight().catch(() => {}));
whenQuiet(() => loadStage().catch(() => {}));
whenQuiet(() => loadGridPictures());
