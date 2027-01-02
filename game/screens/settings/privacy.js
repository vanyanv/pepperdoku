// Privacy, the short version.
import { pageHead } from '../../parts/page-head.js';
import { isSignedIn } from '../../state/account/is-signed-in.js';
import { people } from '../../state/account/account.js';
import { VIEW, openScreen } from '../../ui/open-screen.js';
import { pepperInPose } from '../../parts/pepper-pictures.js';
import { onEach } from '../../ui/buttons.js';
import { infoPage, openOutside } from './info-pages.js';
import { openRow } from './setting-rows.js';

const facts = () => [
  ['Your email', 'Only for signing in. Never shown, never sold.'],
  ['Your nickname', 'Other players see it, with your scores, what I wear and three cards. Friends see more.'],
  ['Your birthday', 'Never kept. Only whether you’re old enough.'],
  ['Ads and tracking', 'None.'],
  [
    'Changed your mind?',
    people.on()
      ? 'Delete everything any time under Account.'
      : 'Without an account, your saved game stays on this device.',
  ],
];

/** back: where its corner leads, when that isn't the page before. */
VIEW.privacy = back => ({
  ink: 'leaf',
  cls: 'sign',
  title: 'Privacy',
  note: 'The short version.',
  back,
  start: () => openScreen('settings'),
  body: `<div class="list plain">${pageHead('I can keep a secret', pepperInPose('shy', 84, -30), 'leaf')}${facts()
    .map(([title, text]) => `<div class="line two2"><span>${title}<small>${text}</small></span></div>`)
    .join(
      '',
    )}${isSignedIn() ? openRow('sees', 'Who sees what') : ''}${people.api ? infoPage('/privacy', 'The full policy') : ''}</div>`,
  wire: screen => {
    openOutside(screen);
    onEach(screen, '[data-k=sees]', () => openScreen('sees', () => openScreen('privacy', back)));
  },
});
