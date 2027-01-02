// Addresses that players send each other.
import { native } from '../platform/iphone.js';

/** The game's own address, with a slash at the end. */
export const siteAddress = () =>
  native.app
    ? native.home.replace(/\/*$/, '/')
    : new URL('.', document.querySelector('link[rel="canonical"]')?.href || location.href.split(/[?#]/)[0]).href;
/**
 * The address of something in the game: 'snow' (a card or an outfit), 'daily#2026-12-28.102', 'level#342.68', 'rush#12'; the game itself without it.
 * Each has a page of its own with a preview, made by the website's build, that opens the game right there (see shared-link.js).
 */
export const shareLink = (to = '') => siteAddress() + (to && 's/' + to);
