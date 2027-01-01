import { generate } from './board-logic.js';
onmessage = e => postMessage({ id: e.data.id, lv: generate(e.data.opts) });
