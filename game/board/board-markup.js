// The play screen's elements, made once. Nobody else builds or looks up what lies around the board.
// motion/ and screens/duel/ find some of these by their ids (#art #lines #cells #pop #found #lives #say #msg #watch #time #track #word #score, .spot .bar .talk .under): don't rename one.
import { $ } from '../lib/dom.js';
import * as ui from '../ui/screens.js';

export const playScreen =
  $('#play') ||
  ui.app.insertBefore(
    Object.assign(document.createElement('section'), { id: 'play', className: 'scr', hidden: true }),
    ui.app.querySelector('#wipe'),
  );

/** A paw print, 40 by 38. */
export const PAW_PATH =
  'M20 34c-6 0-9-3-9-6 0-4 5-9 9-9s9 5 9 9c0 3-3 6-9 6zM8 23c-3 0-5-3-5-6s2-5 4-5 5 3 5 6-2 5-4 5zM32 23c-2 0-4-2-4-5s3-6 5-6 4 2 4 5-2 6-5 6zM15 16c-3 0-4-3-4-6s2-6 4-6 4 3 4 6-1 6-4 6zM25 16c-3 0-4-3-4-6s2-6 4-6 4 3 4 6-1 6-4 6z';

playScreen.innerHTML = `<div class="desk">
  <div class="bar"><button id="pause" aria-label="Pause"><svg viewBox="0 0 26 26" aria-hidden="true"><path d="M8 2v22M18 2v22" stroke="currentColor" stroke-width="7"/></svg></button><p id="name"></p><button id="ask" aria-label="How to play" hidden>?</button><time id="time" role="timer" aria-label="Time"></time><div id="lives" role="img"></div><span id="score" role="img"></span></div>
  <div class="count"><div class="nook"><div id="watch" aria-hidden="true"></div><div class="talk"><b id="found"><b></b><span></span></b></div></div><div class="saybox"><div id="say"><p id="msg" role="status"></p></div></div><div id="track"><div class="lanes" role="img"></div><p id="word" role="status"></p></div></div>
  <div class="spot"><div id="board" role="grid"><svg id="art" aria-hidden="true"></svg><div id="cells" role="presentation"></div><svg id="lines" aria-hidden="true"></svg><div id="press" aria-hidden="true"></div><div id="pop" aria-hidden="true"></div><div id="lens" aria-hidden="true">${'<i class="c"></i>'.repeat(9)}</div><p id="stamp" aria-hidden="true" hidden></p></div></div>
  <div id="sure" role="alertdialog" aria-labelledby="sureT" hidden><b id="sureT">Is she here?</b><p>If she isn’t, your run is over.</p><div><button data-sure="yes">She’s here</button><button data-sure="no">Not yet</button></div></div>
  <div id="mode" role="group" aria-label="What a tap does"><button data-m="cross"><svg viewBox="0 0 28 28" aria-hidden="true"><path d="M4 4l20 20M24 4L4 24" stroke="currentColor" stroke-width="7"/></svg><span>Cross</span></button><button data-m="maybe"><svg viewBox="0 0 40 38" aria-hidden="true"><path fill="currentColor" d="${PAW_PATH}"/></svg><span>Maybe</span></button><button data-m="pepper"><em aria-hidden="true"></em><span>Pepper</span></button></div>
  <div class="under"><div id="tools"><button id="undo"><span>Undo</span></button><button id="hint"><span>Hint <b class="cn"></b></span><small hidden></small></button><button id="find"><span>Find<i> Pepper</i> <b class="cn"></b></span><small hidden></small></button><button data-say="meow"><span>Meow</span></button><button data-say="hiss"><span>Hiss</span></button></div>
  <div id="hintbar" class="off"><button id="doit">Do it</button><button id="nohint">Close</button></div><div id="lead" class="off"><button id="lead1">Next</button></div></div></div>`;

export const duelLine = $('#word');
export const boardEl = $('#board');
export const cellsEl = $('#cells');
export const pressEl = $('#press');
export const landingEl = $('#pop');
export const lensEl = $('#lens');
export const messageEl = $('#msg');
export const foundEl = $('#found');
export const pepperEl = $('#watch');
export const timeEl = $('#time');
export const livesEl = $('#lives');
export const nameEl = $('#name');
export const stampEl = $('#stamp');
export const artEl = $('#art');
export const linesEl = $('#lines');
export const lensPanes = [...lensEl.children];
export const toolButtons = [...playScreen.querySelectorAll('#mode button')];

playScreen.style.setProperty(
  '--paw',
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 0 42 38"><path fill="#0f0d0e" stroke="#fff" stroke-width="5" paint-order="stroke" d="${PAW_PATH}"/></svg>`)}")`,
);
