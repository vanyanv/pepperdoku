// What the files of 1v1 share, in one place. Everything else is private to the file it is in.

/**
 * race: the race that is on, made in race.js, or null.
 * friendList: the server's last answer to "who is awake?": { friends, news, calm, ask, on }, or null before the first one.
 * answeredAt: when that answer came.
 * invitation: the id of the race a friend asks for, while that question is on the screen. '' when there is none.
 * invitationTimer: the same question, waiting for the finger to leave the board.
 * upNext: what the page "Ready?" is about: { them, run }.
 * isChallenging: a race has been asked for, and the answer isn't there yet.
 */
export const duelState = {
  race: null,
  friendList: null,
  answeredAt: 0,
  invitation: '',
  invitationTimer: 0,
  upNext: null,
  isChallenging: false,
};

/** A friend's row in that list, by id. */
export const friendRow = id => duelState.friendList?.friends.find(friend => friend.id === id);

/** The same for the friend of a race. Without a row it is whoever the race began with: somebody who was invited has no row at hand. */
export const friendInRace = race => friendRow(race.them.id) || race.friend || race.them;
