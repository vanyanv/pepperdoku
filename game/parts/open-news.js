// What a line of the news opens. The News page and the letter both have such lines; what can stand there is explained in data/news.js.
import { people } from '../state/account/account.js';
import { go, home, lazy } from '../ui/screens.js';

/** line: an item or a letter from data/news.js. */
export function openNews(line) {
  const [screen, ...rest] = (!people.on() && line.openForGuests) || line.open;
  if (screen === 'home') return home(...rest);
  if (screen === 'tour') return lazy('tour').then(welcome => welcome.tour());
  return go(screen, ...rest);
}
