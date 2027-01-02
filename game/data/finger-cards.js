// The cards that answer to a finger (graphics/finger-card.js), by id. Small, because the pages with a card on them read it without the graphics.
// does: what one can do with it, said beside the card. act: on the button that does it without a finger, if leaning the card is not all there is.
// parts: the pictures it is made of, besides its words and its back. extra is whatever else it needs: food, a map, a fish. On ff_light and ff_dust the names
// stand for other things: the four places she falls through, and the ground.
export const FINGER_CARDS = {
  ff_float: {
    does: 'Lean the card, and dinner drifts that way.',
    act: 'Give it a push',
    parts: ['sky', 'her', 'frame', 'win', 'extra'],
  },
  ff_milk: {
    does: 'Pull the milk around with your finger.',
    act: 'Shake the milk',
    parts: ['sky', 'her', 'frame', 'win'],
  },
  ff_holo: {
    does: 'Try to catch the fish. She has been trying all day.',
    act: 'Scare the fish',
    parts: ['sky', 'her', 'frame', 'win', 'extra'],
  },
  ff_warp: {
    does: 'Hold your finger on it, and she flies faster than light.',
    act: 'Full speed',
    parts: ['sky', 'her', 'frame', 'win'],
  },
  ff_orbit: {
    does: 'Swipe, and the planets go around her faster.',
    act: 'Spin the planets',
    parts: ['sky', 'her', 'frame', 'win', 'extra'],
  },
  ff_panel: { does: 'Press the buttons. All of them.', act: 'Press some', parts: ['sky', 'her', 'frame', 'win'] },
  ff_planet: {
    does: 'Your finger is the sun. Where it is night, the lights go on.',
    act: 'Let the sun rise',
    parts: ['sky', 'her', 'extra'],
  },
  ff_dots: {
    does: 'Run your finger over the bright stars and see what they are.',
    act: 'Join the stars',
    parts: ['sky', 'her', 'extra'],
  },
  ff_dust: {
    does: 'Walk your finger through the moon dust. The prints stay.',
    act: 'Go for a walk',
    parts: ['sky', 'her', 'frame'],
  },
  ff_light: {
    does: 'Hold your finger on it, and fall all the way down to her dinner.',
    act: 'Take her home',
    parts: ['sky', 'her', 'frame', 'win', 'extra'],
  },
  ff_hole: {
    does: 'Hold your finger on it. It is a black hole, and it bends everything.',
    act: 'Open a black hole',
    parts: ['sky', 'her', 'frame', 'win'],
  },
  ff_nova: {
    does: 'Hold the sun until it is full of light. Then let go.',
    act: 'Wake up the sun',
    parts: ['sky', 'her', 'frame', 'win'],
  },
  ff_milky: { does: 'Stir the whole galaxy with your finger.', act: 'Stir it', parts: ['sky', 'her', 'frame', 'win'] },
  ff_disc: { does: 'Spin the record with your finger, and space hears her.', act: 'Play it', parts: ['sky', 'her'] },
  ff_opal: { does: 'There is fire inside. Lean it to see every color.', parts: ['sky'] },
};
