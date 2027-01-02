// Before a sign-in email goes out, the browser shows that it isn't a script. Without a ticket the server still sends a few a day.
import { META } from '../../config.js';
import { within } from '../../lib/waiting.js';
import { native } from '../../platform/iphone.js';
import { metaContent } from './session.js';

/** So long a ticket may take, in milliseconds. The tests know this number. */
const TICKET_WITHIN = 5000;

export function createBotCheck() {
  const address = !native.app && metaContent(META.botCheck);
  let script = null;
  /** Fetches the script ahead, so the ticket is quick. */
  function load() {
    if (!address) return null;
    script ??= import(new URL(address, document.baseURI).href).catch(() => {
      script = null;
    });
    return script;
  }
  const askForTicket = async () => (await load())?.ticket();
  return {
    /** Not in the app, nor where the build left it out. */
    isThere: !!address,
    load,
    /** The headers that prove it, or undefined. */
    ticket: () =>
      within(
        askForTicket().catch(() => {}),
        TICKET_WITHIN,
      ),
  };
}
