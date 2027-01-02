// The look of a pressed button, class .down, in the very frame the finger lands: :active comes up to a tenth of a second later on a touch screen,
// or not at all after a quick tap.

const IN_A_LIST = 50, // ms: in a list that scrolls it waits a moment, so that a swipe doesn't light up what it starts on
  STAYS = 90; // ms it can be seen after a quick tap
const SCROLLS = '.list,#pager,.cal,ol';

let pressed = null,
  timer = 0;
const light = () => {
  clearTimeout(timer);
  timer = 0;
  pressed?.classList.add('down');
};
const lift = () => {
  clearTimeout(timer);
  timer = 0;
  pressed?.classList.remove('down');
  pressed = null;
};

/** A finger came down on this button or link, or on none. */
export function showPressed(button) {
  lift();
  if (!button || button.disabled || button.getAttribute('aria-disabled') === 'true') return;
  pressed = button;
  if (button.closest(SCROLLS)) timer = setTimeout(light, IN_A_LIST);
  else light();
}

addEventListener(
  'pointerup',
  () => {
    if (!pressed) return;
    if (timer) light();
    timer = setTimeout(lift, STAYS);
  },
  { capture: true, passive: true },
);
addEventListener('pointercancel', lift, { capture: true, passive: true });
