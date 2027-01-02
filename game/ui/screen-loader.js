// Modules that the home screen doesn't need, loaded when somebody asks for them by name. Which there are stands in screens/routes.js, and main.js hands that list over:
// the kit itself knows no screen.
import { $ } from '../lib/dom.js';
import { E } from '../state/game.js';
import { currentScreen } from './current-screen.js';
import { isToast, toast } from './toast.js';

const SLOW = 350, // ms before it says that it takes a moment
  STUCK = 10000; // ms after which it may never come
const WAITING = 'One moment…',
  FAILED = 'That did not load. Check your connection and try again.';

let routes = {};
const loaded = {},
  routeOfScreen = {};

/** The list from screens/routes.js. Once, before anything is loaded. */
export function useRoutes(list) {
  routes = list;
  for (const name in list) for (const screen of list[name].screens) routeOfScreen[screen] = name;
}
/** The module that makes a screen, by its name in routes.js. */
export const moduleOfScreen = id => routeOfScreen[id];
/** Is there a screen called that? */
export const isScreen = id => id in routeOfScreen;

/** The module and what it needs: asked for together and not one after the other. */
const fetchModule = ({ load, together }) =>
  Promise.all([load(), ...together.map(name => routes[name].load())]).then(modules => modules[0]);

/**
 * Right after a release a file can be missing for a moment. guard.js, on the website, asks for it until it is there, and then it is loaded once more.
 * guard.js knows modules by the names of their files. isStuck: it never came, so what the browser remembers of it is no use
 */
const repair = (name, isStuck) =>
  window.pdMend && navigator.onLine
    ? window.pdMend(
        [name, ...routes[name].together].map(each => routes[each].file),
        isStuck,
      )
    : Promise.resolve(false);

/** The module with this name in routes.js, loaded once. Rejects when it can't be reached, and the next call tries again. */
export const loadModule = name =>
  (loaded[name] ??= fetchModule(routes[name])
    .catch(async error => {
      if (!(await repair(name))) throw error;
      return fetchModule(routes[name]).catch(again => {
        again.there = true; // the file is there, and the browser still says no
        throw again;
      });
    })
    .catch(error => {
      delete loaded[name];
      throw error;
    }));

/**
 * Some browsers never ask again for a script that failed, or that got stuck. Then the page itself has to load again, once, and only from the home screen with nothing open.
 * A board that was about to start is in the save. False when that isn't possible now.
 */
const reloadPage = () =>
  currentScreen.id === 'home' && $('#sheet').hidden && E.saveNow() === true && !!window.pdReload?.();

/** Play on home says by itself that it waits: see board() in home.js. */
export const homeSaysItWaits = () => !!$('#home .twin .busy');

/** loadModule() for something a player pressed: says so when it takes long or fails, and then resolves to null. */
export async function loadForPlayer(name) {
  let module = null,
    hasFailed = false;
  const slow = setTimeout(() => {
      if (!homeSaysItWaits()) toast(WAITING, 0);
    }, SLOW),
    stuck = setTimeout(async () => {
      if ((await repair(name, true)) && !module && !hasFailed) reloadPage();
    }, STUCK);
  try {
    module = await loadModule(name);
  } catch (error) {
    hasFailed = true;
    console.error(error);
    if (error?.there && reloadPage()) return null;
  }
  clearTimeout(slow);
  clearTimeout(stuck);
  if (hasFailed) toast(FAILED, 4000);
  else if (isToast(WAITING)) toast('');
  return module;
}
