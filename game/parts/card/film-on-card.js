// The film of a card: it fades in over the painting, and "Watch" shows it on the whole screen.
import { cardSmall } from '../../art.js';
import { PACK_LOOKS } from '../../rules/piece-catalog.js';
import { audio } from '../../sound/game-sounds.js';
import { feel } from '../../ui/touch-feel.js';
import { scaled } from '../../ui/text-size.js';
import { fetchSong } from './card-films.js';

const FADE_IN = 700, // ms
  FADE_OUT = 450,
  LONGEST_FRAME = 50, // ms: after a pause the film still fades, and doesn't jump
  CARD_COMES_BACK = 240, // ms after the film on the whole screen lies in the card again
  FILM_LEAVES_CARD = 620,
  CAN_BE_DRAWN = 1; // readyState: more than this, and there is a picture

const WATCH =
  '<svg viewBox="0 0 20 20" aria-hidden="true"><path fill="currentColor" d="M5 2.500v15L17.500 10z"/></svg>Watch';
/** The button that shows the film on the whole screen again. */
function addWatchButton(element, onTap) {
  const button = document.createElement('button');
  button.className = 'filmb';
  button.innerHTML = WATCH;
  button.setAttribute('aria-label', 'Watch the film on the whole screen');
  button.onclick = () => {
    feel('light', 1);
    onTap(button);
  };
  element.after(button);
}
const loopOf = url =>
  Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, src: url });

/** Used by live-card.js, which calls playOrPause and fade in every frame. */
export class FilmOnCard {
  /** What plays on the card. */
  #video = null;
  /** The address of the film in memory. The browser keeps the whole film for it until it is given back. */
  #url = '';
  /** The sound that starts with the picture, and the one for the whole screen, which is kept. Promises. */
  #firstSong = null;
  #song = null;
  /** How much of the film is to be seen on the card, 0 to 1. */
  #part = 0;
  #isLeaving = false;
  /** On the whole screen. */
  #isShowing = false;
  #timers = [];
  /** The film covers the card on the whole screen: nobody sees the card, so it needn't be drawn. */
  hidesCard = false;

  /**
   * element: the card on the page. card: from mountOwned. piece: what it is. film: a promise of its film, as a Blob or nothing
   * byHand: it is a card somebody holds, so its film has sound and a button. onlyOnRequest: the film fills the whole card, name and foil too, so it plays when somebody asks for it
   */
  constructor({ element, card, piece, film, byHand, onlyOnRequest }) {
    Object.assign(this, { element, card, piece, film, byHand, onlyOnRequest });
  }

  /** Once the card is there: plays the film as soon as it has come. canvas: gone when the screen is */
  async start(canvas) {
    const { piece, byHand, onlyOnRequest } = this;
    if (!onlyOnRequest && byHand && PACK_LOOKS[piece.first].heard && audio.heard())
      this.#firstSong = fetchSong(piece.id);
    const blob = await this.film;
    if (!blob || !canvas.isConnected) return;
    this.#url = URL.createObjectURL(blob);
    const player = loopOf(this.#url);
    await player.play();
    if (!canvas.isConnected) return; // free() was here
    if (onlyOnRequest) player.pause();
    else this.#video = player;
    if (byHand) addWatchButton(this.element, button => this.#showLarge(player, button));
  }

  /** Each frame, before anything is drawn. isSeen: the card is on the screen */
  playOrPause(isSeen) {
    const video = this.#video;
    if (!video || isSeen !== video.paused) return;
    if (isSeen) {
      video.play().catch(() => {});
      return;
    }
    video.pause();
    if (this.byHand) audio.hushFilm();
  }

  /** Each frame in which the card is seen. sinceLast: ms */
  fade(sinceLast) {
    const passed = Math.min(LONGEST_FRAME, sinceLast);
    if (!this.#isLeaving && this.#video?.readyState > CAN_BE_DRAWN && this.#part < 1) this.#fadeIn(passed);
    else if (this.#video && this.#isLeaving) this.#fadeOut(passed);
  }
  #fadeIn(passed) {
    const sound = this.#firstSong;
    this.#firstSong = null;
    if (sound) this.#playSong(sound, this.#video);
    this.#part = Math.min(1, this.#part + passed / FADE_IN);
    this.card.film(this.#video, this.#part);
  }
  #fadeOut(passed) {
    this.#part = Math.max(0, this.#part - passed / FADE_OUT);
    this.card.film(this.#video, this.#part);
    if (this.#part) return;
    this.#video.pause();
    this.card.film(null, 0);
    this.#video = null;
    this.#isLeaving = false;
  }
  /** Keeps the sound beside the picture. sound: a promise. The player uses it up, so it gets a copy. */
  async #playSong(sound, player) {
    const song = await sound;
    if (song && this.element.isConnected) audio.film(song.slice(0), () => (player.paused ? null : player.currentTime));
  }

  async #showLarge(player, button) {
    if (this.#isShowing) return;
    this.#isShowing = true;
    this.#timers.forEach(clearTimeout); // the end of the last showing must not stop this one
    player.currentTime = 0;
    if (this.onlyOnRequest) this.#fillCard(player);
    if (audio.heard()) {
      this.#firstSong = null;
      this.#song ||= fetchSong(this.piece.id);
      this.#playSong(this.#song, player);
    }
    const { cinema } = await import('../../motion/card-film.js').catch(() => ({}));
    if (!cinema || !this.element.isConnected) {
      this.#isShowing = false;
      this.#isLeaving = this.onlyOnRequest;
      return;
    }
    this.card.tilt(null);
    const showing = cinema(player, {
      id: this.piece.id,
      at: () => this.#middle(),
      pic: cardSmall(this.piece.id),
      big: scaled(16) / 16,
      inset: parseFloat(getComputedStyle(button).getPropertyValue('--sb')) || 0,
      done: wasSkipped => this.#comeBack(button, wasSkipped),
    });
    requestAnimationFrame(() => {
      this.hidesCard = !showing.gone();
    });
  }
  #fillCard(player) {
    this.#video = player;
    this.#part = 1;
    this.#isLeaving = false;
    this.card.film(player, 1);
    player.play().catch(() => {});
  }
  #middle() {
    const box = this.element.getBoundingClientRect();
    return { x: box.left + box.width / 2, y: box.top + box.height / 2, w: box.width };
  }
  /** The film lies in the card again, and the card comes back. */
  #comeBack(button, wasSkipped) {
    this.#isShowing = false;
    this.#timers = [
      setTimeout(() => {
        this.hidesCard = false;
      }, CARD_COMES_BACK),
    ];
    if (this.onlyOnRequest)
      this.#timers.push(
        setTimeout(() => {
          this.#isLeaving = true;
        }, FILM_LEAVES_CARD),
      );
    if (wasSkipped || this.onlyOnRequest) audio.hushFilm();
    button.focus({ preventScroll: true });
  }

  /** The card is gone for good. Its film may never have played: it was not asked for, or the browser refused. */
  free() {
    URL.revokeObjectURL(this.#url);
    if (!this.#video) return;
    if (this.byHand) audio.hushFilm();
    this.#video.pause();
  }
}
