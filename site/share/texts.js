// What the preview of a shared link says: for every card and outfit outside the family, and for each kind of thing that can be shared besides.
// Shared links have the ids in them, /s/<id>, so an id stays for ever.

import { cardMedium, outfitPicture, posePicture } from '../../game/art.js';

/** The posters' inks by day, which a preview has for its background. The game's own are in its styles. */
export const DAY = {
  tomato: '#ff5a36',
  cobalt: '#4f7dff',
  marigold: '#ffbe14',
  pink: '#ff8cbe',
  leaf: '#2fbf6b',
  violet: '#a578ff',
  sky: '#8fc7ff',
  hardcore: '#a578ff',
};
/** What can be shared besides cards and outfits: it has its own words. pic: a file of the game. big: the word on it, and sub the line below. title and text: what the preview says. */
export const FIXED = {
  daily: {
    ink: 'cobalt',
    pic: posePicture('curl'),
    big: 'Beat my nap?',
    sub: 'The daily puzzle',
    title: 'Can you beat my time?',
    text: 'One cat puzzle a day, the same for everyone. Find where Pepper is napping, and be faster than me.',
  },
  level: {
    ink: 'tomato',
    pic: posePicture('puzzled'),
    big: 'Can you find her?',
    sub: 'The same level',
    title: 'Can you solve this level, too?',
    text: 'I found every Pepper on this board. It’s your turn.',
  },
  rush: {
    ink: 'marigold',
    pic: posePicture('run'),
    big: 'Beat my run?',
    sub: 'Pepper Rush',
    title: 'Can you beat my Pepper Rush?',
    text: 'As many boards as you can before the time is up. One wrong guess ends it.',
  },
  endless: {
    ink: 'pink',
    pic: posePicture('yarn'),
    big: 'It never ends',
    sub: 'Endless',
    title: 'Endless boards, never the same one',
    text: 'Pick a size and find where Pepper is napping. There is always one more.',
  },
  hardcore: {
    ink: 'hardcore',
    pic: posePicture('shy'),
    big: 'One life',
    sub: 'Hardcore',
    title: 'One life. How far do you get?',
    text: 'Everybody plays the same boards, and the first mistake ends it.',
  },
  duel: {
    ink: 'leaf',
    pic: posePicture('party'),
    big: '1v1?',
    sub: 'Same board, same time',
    title: 'Race me, 1v1',
    text: 'The same board at the same moment. Whoever finds every Pepper first wins.',
  },
  week: {
    ink: 'violet',
    pic: posePicture('sit2'),
    big: 'What a week',
    sub: 'Points with friends',
    title: 'My week in PepperDoku',
    text: 'Points with friends, week by week. Come and take my place.',
  },
  month: {
    ink: 'cobalt',
    pic: posePicture('sit'),
    big: 'Day after day',
    sub: 'A daily streak',
    title: 'My streak in PepperDoku',
    text: 'A nap a day, and not one missed. Come and find Pepper with me?',
  },
  friend: {
    ink: 'cobalt',
    pic: posePicture('mail'),
    big: 'Be my friend?',
    sub: 'You have mail',
    title: 'Be my friend on PepperDoku?',
    text: 'Open the link, say yes, and we see each other’s scores.',
  },
  secret: {
    ink: 'violet',
    pic: posePicture('shy'),
    big: 'Family!',
    sub: 'A family card',
    title: 'I found one of Pepper’s family',
    text: 'The rarest cards there are. They hide in every pack.',
  },
  play: {
    ink: 'tomato',
    pic: posePicture('box'),
    big: 'Where is Pepper?',
    sub: 'A free cat puzzle',
    title: 'Where is Pepper napping?',
    text: 'A cat logic puzzle with more than 15,000 levels. Free, and no ads.',
  },
};
/** Everything that gets a page and a picture: id -> { ink, pic, card, big, sub, title, text }. rules: what packs.js and data.js export. */
export function things({ LIST, PRIZES, WINNABLE, LOOKS, RUNGS, kin }) {
  const all = new Map();
  for (const c of [...LIST, ...(WINNABLE ? PRIZES : [])])
    if (!kin(c)) {
      if (!/^\w+$/.test(c.id) || FIXED[c.id] || all.has(c.id)) throw new Error(`${c.id} can't be the name of a page`);
      const pack = LOOKS[c.pack],
        kind = RUNGS[c.rung],
        from = pack
          ? `From the ${pack.name} pack.`
          : `To earn, never in a pack: ${c.by[0].toLowerCase()}${c.by.slice(1)}.`;
      all.set(c.id, {
        ink: c.outfit ? c.ink : pack?.ink || 'marigold',
        card: !c.outfit,
        pic: c.outfit ? outfitPicture(c.id) : cardMedium(c.id),
        big: c.name,
        kind,
        sub: c.outfit ? kind : `${kind} card`,
        by: pack?.name || c.by,
        title: c.name,
        text: `${kind}${c.outfit ? ' for Pepper' : ' card'}. ${from} Find where she is napping, and collect them all.`,
      });
    }
  for (const [id, f] of Object.entries(FIXED)) all.set(id, f);
  return all;
}
