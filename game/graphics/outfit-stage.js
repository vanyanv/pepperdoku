// Pepper in an outfit, alive, in the place it belongs to: her clothes catch the light, the place moves around her, and the finger is a lamp.
//   const stage = mountOutfit(canvas, 'storm');  await stage.ready;  stage.size(w, h, dots);  each frame: stage.render(now)
// With less motion render() draws one still picture. The pictures: stageScene is the place, stagePepper she, cut out, stageDepth how near everything is
// (left she, right the place). An older outfit takes outfitScene and outfitPicture instead. What moves: outfit-scenes.js, old-outfit-scene.js.
import { outfitPicture, outfitScene, stageDepth, stagePepper, stageScene } from '../art.js';
import { lessMotion } from '../lib/less-motion.js';
import { clamp } from '../lib/math.js';
import { loadPicture, makeDrawing } from '../lib/pictures.js';
import { nextFrame } from '../lib/waiting.js';
import { releaseChip } from '../lib/webgl.js';
import { softLight } from './card-prep.js';
import { sceneOf } from './old-outfit-scene.js';
import { createStageMovement } from './outfit-stage-movement.js';
import { STAGE_VERTEX, stageFragment } from './outfit-stage-shader.js';
import {
  assignSlots,
  bindTexture,
  coverWithTriangle,
  failureOf,
  setTextureLook,
  startProgram,
  uniformsOf,
  uploadSteps,
  waitUntilBuilt,
} from './webgl-programs.js';

const SLOTS = ['R', 'H', 'D', 'L'], // the place, she, how near everything is, the light around her
  PLACE_SLOT = 0,
  PEPPER_SLOT = 1,
  DEPTH_SLOT = 2,
  LIGHT_SLOT = 3,
  ROWS = 240, // how many lines of a picture go to the chip at once
  MOST_DOTS = 1.5e6,
  BURST = 1500, // milliseconds
  STILL = 2.2; // the moment of the still picture, in seconds

/** A stage in one color, for an outfit without a place. */
function plainPlace(ink) {
  const [canvas, pen] = makeDrawing(12, 16);
  pen.fillStyle = ink || '#444';
  pen.fillRect(0, 0, 12, 16);
  return canvas;
}
function addressesOf(id, scene) {
  if (!scene) return [];
  if (scene.isOld) return [scene.hasPlace && outfitScene(id), outfitPicture(id), stageDepth(id)];
  return [stageScene(id), stagePepper(id), stageDepth(id)];
}
/**
 * Her pictures on their way, before there is anything to draw them with: fetched and unpacked beside the page. For mountOutfit(…, { pics })
 * @returns {Promise<Array> & { stage: object, her: string }} the place, she, the depth. stage: its scene, null when there is no such outfit
 */
export function ahead(id) {
  const stage = sceneOf(id),
    addresses = addressesOf(id, stage),
    pictures = Promise.all(addresses.map(address => (address ? loadPicture(address) : plainPlace(stage.ink))));
  pictures.catch(() => {}); // whoever waits for them hears of it
  return Object.assign(pictures, { stage, her: addresses[1] });
}

/** Where she stands: the place always covers the picture, and all of her stays in it. her: { wide, low, full }, see mountOutfit */
function layOut(width, height, scene, her) {
  const shape = width / height,
    tall = Math.min(1, 0.75 / shape),
    [middle, feet, usual] = scene.at,
    isWide = shape > 0.75,
    most = scene.isOld ? (isWide ? 0.7 : 0.77) : isWide ? 0.78 : 0.85,
    size = Math.min(usual, (tall * most) / her.low, (shape * tall) / (her.wide * her.full * 0.97)),
    foot = feet - (1 - her.low) * size;
  return { across: shape * tall, tall, middle, foot: foot * tall + (1 - tall) / 2, size };
}

/**
 * pause: waits for a quiet moment, between two steps of the work. pics: what ahead(id) gave. revealed: 0 to 1, see reveal.
 * ready gives false when it can't be drawn: then a still picture of her has to do.
 */
export function mountOutfit(canvas, id, { pause = async () => {}, pics = ahead(id), revealed = 1 } = {}) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' }),
    scene = pics.stage,
    movement = createStageMovement(),
    textures = [],
    her = {
      wide: 0.75, // her picture's width next to its height
      low: 1, // where her feet are in it, 0 to 1
      full: 1, // how much of its width she takes
    };
  let uniforms = null,
    isReady = false,
    isGone = false,
    reveal = revealed,
    burstAt = -1,
    burstSeed = 1,
    isStill = false,
    shownSize = '';

  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    isReady = false;
  });
  const setLook = slot => setTextureLook(gl, slot === PLACE_SLOT ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE, true);
  function newTexture(slot) {
    const texture = (textures[slot] = gl.createTexture());
    bindTexture(gl, slot, texture);
    return texture;
  }
  /** A large picture goes in strips, each in a frame of its own. */
  async function sendPicture(slot, picture) {
    if (!(window.ImageBitmap && picture instanceof ImageBitmap)) {
      await pause();
      newTexture(slot);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, slot === PEPPER_SLOT);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
      return setLook(slot);
    }
    const steps = uploadSteps(gl, slot, newTexture(slot), picture, { rows: ROWS });
    for (const [i, step] of steps.entries()) {
      if (i !== 1) await nextFrame(); // the first is no work, so the second goes with it
      if (isGone) return;
      step();
    }
    setLook(slot);
  }
  async function sendLight(pepper) {
    const [width, height, dots, low, full] = await softLight(pics.her, pepper, pause);
    if (scene.isOld) Object.assign(her, { low, full });
    await nextFrame();
    if (isGone) return;
    newTexture(LIGHT_SLOT);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, dots);
    setLook(LIGHT_SLOT);
  }
  /** The drawing place itself, the program, every picture, the first look at it: each in a frame of its own. False when nobody wants it any more. */
  async function prepare() {
    await nextFrame();
    if (isGone) return false;
    const build = startProgram(gl, STAGE_VERTEX, stageFragment(scene)),
      [place, pepper, depth] = await pics;
    await waitUntilBuilt(gl, [build], { step: 8, isGone: () => isGone });
    if (isGone) return false;
    const failure = failureOf(gl, build);
    if (failure) throw Error('stage: ' + failure);
    await pause();
    await sendPicture(PLACE_SLOT, place);
    await sendPicture(PEPPER_SLOT, pepper);
    await sendPicture(DEPTH_SLOT, depth);
    await pause();
    her.wide = pepper.width / pepper.height;
    await sendLight(pepper);
    if (isGone) return false;
    for (const picture of [place, pepper, depth]) picture.close?.();
    await nextFrame();
    if (isGone) return false;
    coverWithTriangle(gl);
    gl.useProgram(build.program);
    assignSlots(gl, build.program, SLOTS);
    uniforms = uniformsOf(gl, build.program);
    return (isReady = true);
  }
  const ready =
    gl && scene
      ? prepare().catch(e => {
          if (e.message.includes('ERROR')) console.warn(e.message); // the chip did not understand the program. A lost line is no news
          return false;
        })
      : Promise.resolve(false);

  function draw(now) {
    if (!isReady) return;
    const { tilt, look, finger, eyelids } = movement,
      burst = burstAt < 0 ? 0 : (now - burstAt) / BURST,
      place = layOut(canvas.width, canvas.height, scene, her);
    if (burst >= 1) burstAt = -1;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uniforms.k, tilt[0], tilt[1]);
    gl.uniform2f(uniforms.A, place.across, place.tall);
    gl.uniform3f(uniforms.P, finger.x, finger.y, finger.light);
    gl.uniform3f(uniforms.B, place.middle, place.foot, place.size);
    gl.uniform3f(uniforms.X, her.wide, burst > 0 && burst < 1 ? burst : 0, burstSeed);
    gl.uniform1f(uniforms.t, isStill ? STILL : (now / 1000) % 3600);
    gl.uniform1f(uniforms.V, reveal);
    gl.uniform3f(uniforms.Z, isStill ? 0 : look[0], isStill ? 0 : look[1], eyelids);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function render(now) {
    if (!isReady || isGone) return;
    if (!lessMotion()) {
      isStill = false;
      movement.move(now);
      return draw(now);
    }
    if (isStill) return;
    isStill = true;
    movement.rest();
    draw(now);
  }
  return {
    ready,
    render,
    /** In points, and how many dots each of them has. */
    size(width, height, density = Math.min(2, devicePixelRatio || 1)) {
      const dots = Math.min(density, Math.sqrt(MOST_DOTS / (width * height))),
        size = `${width}|${height}|${dots}`;
      if (size === shownSize) return;
      shownSize = size;
      canvas.width = Math.round(width * dots);
      canvas.height = Math.round(height * dots);
      isStill = false;
    },
    /** How the phone is held, -1 to 1. tilt(null): it moves by itself. */
    tilt: movement.tiltTo,
    /** Where the finger is, 0 to 1 on the canvas. */
    press: movement.press,
    /** Her light goes off once, strong. */
    burst() {
      if (lessMotion()) return;
      burstAt = performance.now();
      burstSeed = Math.random() * 50;
    },
    /** 0: only her outline in the dark, 1: all of her. Anything between: the light climbs up her clothes. */
    reveal(part) {
      reveal = clamp(part, 0, 1);
      isStill = false;
    },
    /** Gives everything back. */
    dispose() {
      isGone = true;
      isReady = false;
      for (const texture of textures) gl?.deleteTexture(texture);
      releaseChip(gl);
    },
  };
}
