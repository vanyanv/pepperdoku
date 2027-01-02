// Links to the website's own pages, Privacy and Support, which open outside of the game.
import { META } from '../../config.js';
import { native } from '../../platform/iphone.js';
import { feel } from '../../ui/touch-feel.js';

/** A row that leads to such a page, or nothing where the build left them out. */
export const infoPage = (path, title) =>
  !document.querySelector(`meta[name="${META.infoPages}"]`)
    ? ''
    : `<a class="line" href="${path}" target="_blank" rel="noopener"><span>${title}</span></a>`;

/** Makes these links on a screen work in the app, too, where there is no other tab. */
export const openOutside = screen =>
  screen.querySelectorAll('a.line').forEach(link => {
    link.onclick = e => {
      feel('light', 1);
      if (!native.app) return;
      e.preventDefault();
      native.visit(link.getAttribute('href'));
    };
  });
