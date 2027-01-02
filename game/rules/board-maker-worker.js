// The same board maker in a thread of its own, so the game never stutters while it works. state/board-maker.js starts it and asks.
import { generate } from './board-generator.js';

onmessage = e => postMessage({ id: e.data.id, lv: generate(e.data.opts) });
