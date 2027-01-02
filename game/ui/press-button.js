// A button that asks the server for something: quiet while it waits, and a mistake is said at the top of the screen.
import { people } from '../state/account/account.js';
import { feel } from './touch-feel.js';
import { toast } from './toast.js';

const ERROR_STAYS = 4500; // milliseconds

/** Says in words what went wrong, for anything a request threw. */
export function sayError(error) {
  feel('error', 1);
  toast(people.why(error), ERROR_STAYS);
}

/** Whether the button takes no taps just now. */
export const isOff = button => button.getAttribute('aria-disabled') === 'true';

/** Runs `work` for a button that was pressed. Another press does nothing until it is over. */
export async function pressButton(button, work) {
  if (isOff(button)) return;
  button.setAttribute('aria-disabled', 'true');
  try {
    await work();
  } catch (error) {
    sayError(error);
  }
  if (button.isConnected) button.removeAttribute('aria-disabled');
}
