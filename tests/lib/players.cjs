// Players with an account on the stand (stand.cjs). The sign-in code there is always 123456, and no email is sent.
const cookieIn = answer => answer.headers.get('set-cookie').split(';')[0];

/**
 * Signs somebody up through the server's own door, without a browser.
 * Gives { email, name, pid, rev, session, cookie, account(body), board(body) }: the last two call the server as this player.
 * session: who they are, for stand.post. cookie: the same for a page of Playwright.
 */
const signUp = async (stand, email, name) => {
  const asked = await stand.post('account', { do: 'code', email, over13: true }),
    entered = await stand.post('account', { do: 'enter', email, otp: '123456', over13: true }, cookieIn(asked)),
    key = cookieIn(entered),
    { rev } = await entered.json(),
    account = async body => (await stand.post('account', body, key)).json(),
    board = async body => (await stand.post('board', body, key)).json();
  const named = await account({ do: 'name', name });
  if (named.error) throw Error(named.error);
  const [{ pid }] = await stand.sql(`select pid from accounts where email = '${email}'`);
  const cookie = {
    name: 'pd',
    value: key.split('=')[1],
    domain: 'localhost',
    path: '/api',
    httpOnly: true,
    sameSite: 'Strict',
  };
  return { email, name, pid, rev, session: key, cookie, account, board };
};

/** The save of somebody who is signed in, from the save of a guest. pals: how many friends the phone knows of. */
const signedIn = (save, player, pals = 1) => ({
  ...save,
  me: { key: '', name: player.name },
  acct: { on: true, email: player.email, rev: player.rev, near: true, dirty: true, pals },
});

/** Makes friends: one asks, each of the others says yes. */
const befriend = async (one, ...others) => {
  for (const other of others) {
    await one.board({ do: 'ask', name: other.name });
    await other.board({ do: 'answer', name: one.name, yes: true });
  }
};

module.exports = { signUp, signedIn, befriend };
