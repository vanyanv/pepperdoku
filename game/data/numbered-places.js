// Places that other screens open by a number: a poster of the home screen, and the ways into the album.

/** goHome(POSTER.friends). In the order of POSTERS in screens/home/posters.js. */
export const POSTER = { level: 0, daily: 1, modes: 2, cards: 3, outfits: 4, friends: 5 };

/** openScreen('album', ALBUM.newest). From 0 on it is a pack. Letters in data/news-list.js use these numbers, too. */
export const ALBUM = {
  asItWas: -1,
  newest: -2,
  packs: -3,
  forShelf: -4, // the newest, and how a card comes on the shelf
};
