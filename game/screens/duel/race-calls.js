// What a race asks the server. practice-race.js answers the same calls on this device, so race.js can't tell the two apart.
import { people } from '../../state/account/account.js';

/** Each takes the body of the call and gives the race as it stands then: see view() in site/server/duel/. */
export const serverRace = {
  raceask: body => people.race('raceask', body),
  race: body => people.race('race', body),
  raceleave: body => people.race('raceleave', body),
  raceanswer: body => people.race('raceanswer', body),
  runleave: body => people.race('runleave', body),
  runtake: body => people.race('runtake', body),
};
