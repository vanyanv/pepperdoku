// Questions to the database that are asked at the same moment go there in one request.
// Each request that is on its way at the same time needs a connection of its own, and opening one takes longer than most questions do. So asking
// seven things at once, each by itself, is no faster than one after another. In one request they share a connection.

/** Wraps neon()'s sql. What is asked before anything is waited for goes together, in the order it was asked. */
export function batchQueries(sql) {
  let next = null;
  const alone = q =>
    q
      .ask()
      .then(
        rows => rows,
        e => {
          if (e?.code !== '40P01') throw e;
          return q.ask();
        },
      )
      .then(q.yes, q.no); // two players each waited for the other's row and the database took this one back: once more
  async function send(list) {
    if (list.length === 1) return alone(list[0]);
    try {
      (await sql.transaction(list.map(q => q.ask()))).forEach((rows, i) => list[i].yes(rows));
    } catch (e) {
      if (!e?.code || /^(08|57)/.test(e.code)) return list.forEach(q => q.no(e)); // no answer, or the line broke: some of it may have been done, so nothing is asked again
      for (const q of list) await alone(q); // the database refused one of them and took all of them back. By itself each gets its own answer
    }
  }
  return (text, ...values) =>
    new Promise((yes, no) => {
      if (!next) {
        const list = (next = []);
        queueMicrotask(() => {
          next = null;
          send(list);
        });
      }
      next.push({ ask: () => sql(text, ...values), yes, no });
    });
}
