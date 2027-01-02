// Privacy, the short version.
import { pageHead } from '../../parts/page-head.js';
import { people } from '../../state/account/account.js';
import * as ui from '../../ui/screens.js';
import { infoPage, openOutside } from './info-pages.js';
const { VIEW, cat, go } = ui;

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

VIEW.privacy = (back = () => go('settings')) => ({
  ink: 'leaf',
  cls: 'sign',
  title: 'Privacy',
  note: 'The short version.',
  back,
  body: `<div class="list plain">${pageHead('I can keep a secret', cat('shy', 84, -30), 'leaf')}${facts()
    .map(([title, text]) => `<div class="line two2"><span>${title}<small>${text}</small></span></div>`)
    .join('')}${people.api ? infoPage('/privacy', 'The full policy') : ''}</div>`,
  wire: openOutside,
});
