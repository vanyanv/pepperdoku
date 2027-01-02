// What a line of the news opens. The News page and the letter both have such lines; what can stand there is explained in data/news-list.js.
import { people } from '../state/account/account.js';
import { openScreen, goHome } from '../ui/open-screen.js';
import { loadModule } from '../ui/screen-loader.js';

/** line: an item or a letter from data/news-list.js. */
export function openNews(line) {
  const [screen, ...rest] = (!people.on() && line.openForGuests) || line.open;
  if (screen === 'home') return goHome(...rest);
  if (screen === 'tour') return loadModule('tour').then(welcome => welcome.tour());
  return openScreen(screen, ...rest);
}
