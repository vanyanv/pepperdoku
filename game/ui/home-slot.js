// The home screen's own functions, for the kit, which can't import a screen. home.js hands them over when it loads.
const home = {};

/** functions: { home(i), posters(), dress() }, see below. */
export const registerHome = functions => Object.assign(home, functions);

/** Brings home to the front. Only for goHome(), which also closes what is open. */
export const showHome = poster => home.home?.(poster);
/** Posters with today's facts. */
export const refreshHome = () => home.posters?.();
/** Home after Pepper changed clothes. Use pepperChangedClothes() in parts/pepper-pictures.js, which also changes the rest. */
export const dressHome = () => home.dress?.();
