// The looks of the cards that answer to a finger (finger-card.js), by the name in their rows in data/prints-*.js: what the graphics chip runs, and what moves.
import { createFloat, createHolo, createMilk, createOrbit } from './far-dinner-floats.js';
import * as shaders from './far-dinner-shader.js';
import { createDots, createHole, createLight, createNova, createPlanet, createWarp } from './far-dinner-skies.js';
import { createDisc, createDust, createMilky, createOpal, createPanel } from './far-dinner-wonders.js';

export const FINGER_LOOKS = {
  float: { shader: shaders.FLOAT, create: createFloat },
  milk: { shader: shaders.MILK, create: createMilk },
  holo: { shader: shaders.HOLO, create: createHolo },
  warp: { shader: shaders.WARP, create: createWarp },
  orbit: { shader: shaders.ORBIT, create: createOrbit },
  panel: { shader: shaders.PANEL, create: createPanel },
  planet: { shader: shaders.PLANET, create: createPlanet },
  dots: { shader: shaders.DOTS, create: createDots },
  dust: { shader: shaders.DUST, create: createDust },
  light: { shader: shaders.LIGHT, create: createLight },
  hole: { shader: shaders.HOLE, create: createHole },
  nova: { shader: shaders.NOVA, create: createNova },
  milky: { shader: shaders.MILKY, create: createMilky },
  disc: { shader: shaders.DISC, create: createDisc },
  opal: { shader: shaders.OPAL, create: createOpal },
};
