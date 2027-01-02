// Every sound as a finished buffer, so that playing one only has to start it. They are rendered beside the page, in a worker, and no frame is late for them.
// Where that can't be, in the quiet moments of the page.
import { mixer } from './mixer.js';
import { RENDER_ORDER, renderSound } from './render-sound.js';
import { sampleRate } from './synth.js';

const PATIENCE = 4000; // ms without an answer, and the worker is given up

const bank = new Map();
const keyOf = (name, variant) => name + variant;

export function storeSound(key, samples, rate = sampleRate) {
  const buffer = mixer.context.createBuffer(1, samples.length, rate);
  buffer.getChannelData(0).set(samples);
  bank.set(key, buffer);
  return buffer;
}
/** The buffer of a sound. One that isn't there yet is rendered at once. */
export const soundOf = (name, variant = '') =>
  bank.get(keyOf(name, variant)) || storeSound(keyOf(name, variant), renderSound(name, variant));
export const hasSounds = names => names.every(name => bank.has(name));

/** Fills the bank. startWorker: gives a new worker that runs answerRenderJobs. */
export function fillBank(startWorker) {
  let worker = null,
    watchdog = 0;
  const giveUp = () => {
    worker?.terminate();
    worker = null;
    fillWhenIdle();
  };
  try {
    worker = startWorker();
    watchdog = setTimeout(giveUp, PATIENCE);
    worker.onmessage = ({ data }) => {
      clearTimeout(watchdog);
      if (!data) {
        // that was the last one
        worker.terminate();
        worker = null;
        return;
      }
      const [key, samples] = data;
      if (!bank.has(key)) storeSound(key, samples);
      watchdog = setTimeout(giveUp, PATIENCE);
    };
    worker.onerror = event => {
      event.preventDefault();
      clearTimeout(watchdog);
      giveUp();
    };
    worker.postMessage(sampleRate);
  } catch {
    fillWhenIdle();
  }
}

function fillWhenIdle() {
  const missing = RENDER_ORDER.filter(([name, variant]) => !bank.has(keyOf(name, variant)));
  const next = () => {
    const sound = missing.shift();
    if (!sound) return;
    try {
      soundOf(...sound);
    } catch {} // one that fails must not stop the rest
    whenQuiet(next, 120);
  };
  whenQuiet(next, 120);
}

/** In a quiet moment, or after `latest` ms. Safari can't tell when it is quiet. */
export function whenQuiet(work, latest) {
  if (globalThis.requestIdleCallback) requestIdleCallback(work, { timeout: latest });
  else setTimeout(work, 24);
}
