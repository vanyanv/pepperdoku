// The pieces the pages about a player are put together from. Each gives HTML. The looks are in profile.css and profile-lists.css.
import { cardSmall } from '../../art.js';
import { formatNumber } from '../../lib/numbers.js';
import { escapeHtml } from '../../lib/text.js';
import { cardById, outfitOrPlain } from '../../parts/open-player.js';
import { TITLES } from '../../rules/ranks.js';
import { inkColor } from '../../ui/app-element.js';
import { PAW } from '../../ui/icons.js';
import { headAddress, pepperInOutfit, poseAddress } from '../../parts/pepper-pictures.js';

/** The colors of two tabs that have no name in start/test-names.js. */
export const DAYS_INK = '#8fb0ff',
  FRIENDS_INK = '#ff9a80';
export const PERFECT_MEANS = 'Perfect means no mistake, no hint and no Find Pepper.';

const LONG_TITLE = 16, // letters
  LONG_NUMBER = 5, // signs
  FAVORITES = 3;

export const LOCK =
  '<svg viewBox="0 0 14 16" aria-hidden="true"><path d="M1 7h12v8H1zM4 7V4a3 3 0 0 1 6 0v3" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>';
export const NEXT =
  '<svg viewBox="0 0 12 18" aria-hidden="true"><path d="M2 2l7 7-7 7" fill="none" stroke="currentColor" stroke-width="4"/></svg>';
export const ONLY_YOU = `${LOCK}Only you`;

/** A part of a page with a heading. note: small, beside the heading. */
export const section = (ink, title, body, note = '', cls = '') =>
  `<section class="pf-s ${cls}" style="--c:${inkColor(ink)}"><header><h2>${title}</h2>${note ? `<span>${note}</span>` : ''}</header>${body}</section>`;
/** A button that leads on. note: a number beside the words. Each page says in its wire what `key` does. */
export const onward = (key, text, note = '') =>
  `<button class="pf-more" data-k="${key}"><span>${text}</span>${note && `<b>${note}</b>`}${NEXT}</button>`;
/** In place of something that isn't there yet: what it will be, and a way to it. */
export const notYet = (key, title, text) =>
  `<button class="pf-none" data-k="${key}">${PAW}<span><b>${title}</b>${text}</span></button>`;
export const bar = (have, all, ink) =>
  `<div class="pf-bar" aria-hidden="true"><i style="width:${all ? Math.min(100, (have / all) * 100) : 0}%;background:${inkColor(ink)}"></i></div>`;
/** One number with its name, on a line of its own. */
export const line = (title, value, text = '') =>
  `<div class="pf-line"><span><b>${title}</b>${text}</span><strong>${value}</strong></div>`;
export const face = (outfitId, ink) =>
  `<span class="pf-face" style="--c:${inkColor(ink || outfitOrPlain(outfitId).ink)}"><img src="${headAddress(outfitId)}" alt="" loading="lazy" decoding="async"></span>`;
/** The large name with Pepper in front. name: safe as HTML. */
export const hero = (name, outfitId) =>
  `<div class="hero"><span class="fit"><span>${name}</span></span>${pepperInOutfit(outfitId)}</div>`;
/** Something Pepper says. */
export const quip = (text, cls = '') =>
  `<section class="pf-quip ${cls}"><img src="${poseAddress('wave')}" alt="" loading="lazy" decoding="async"><p>“${text}”</p></section>`;

/** The three large numbers under a player's name. */
export function playerFacts(player) {
  const facts = [
    [formatNumber(player.levels), 'levels solved'],
    [formatNumber(player.perfect), 'perfect boards'],
    [formatNumber(player.cards), player.cards === 1 ? 'card' : 'cards'],
  ];
  return `<div class="pf-facts">${facts.map(([number, name]) => `<div><b${number.length > LONG_NUMBER ? ' class="thin"' : ''}>${number}</b><span>${name}</span></div>`).join('')}</div>`;
}

export const favoriteCards = player => (player.favs || []).map(cardById).filter(Boolean).slice(0, FAVORITES);
const smallCard = card =>
  `<button class="kard print sm" data-c="${card.id}" aria-label="${escapeHtml(card.name)}"><img class="face" src="${cardSmall(card.id)}" alt="" loading="lazy" decoding="async"></button>`;
export const cardFan = cards => `<div class="fan">${cards.map(smallCard).join('')}</div>`;

/** A class for titles that are smaller on a small phone, or they run under the corner button. */
export const longTitleClass = title => (TITLES[title].name.length > LONG_TITLE ? ' wordy' : '');

/** A switch on the page. attributes: more of them, as HTML. */
export const pageSwitch = (isOn, title, text = '', attributes = '') =>
  `<button class="pf-switch" role="switch" aria-checked="${isOn}" ${attributes}><span><b>${title}</b>${text && `<small>${text}</small>`}</span><em>${isOn ? 'On' : 'Off'}</em><span class="sw"></span></button>`;
export function setSwitch(button, isOn) {
  button.setAttribute('aria-checked', isOn);
  button.querySelector('em').textContent = isOn ? 'On' : 'Off';
}
