// Questions to the database that are asked at the same moment go there in one request.
// Each request that is on its way at the same time needs a connection of its own, and opening one takes longer than most questions do. So asking
// seven things at once, each by itself, is no faster than one after another. In one request they share a connection.

/** Wraps neon()'s sql. What is asked before anything is waited for goes together, in the order it was asked. */
export function together(sql) {
  let next = null;
  async function send(list) {
    if (list.length === 1) return void list[0].ask().then(list[0].yes, list[0].no);
    try { (await sql.transaction(list.map(q => q.ask()))).forEach((rows, i) => list[i].yes(rows)); }
    catch (e) {
      if (!e?.code) return list.forEach(q => q.no(e)); // no answer: some of it may have been done, so nothing is asked again
      for (const q of list) await q.ask().then(q.yes, q.no); // the database refused one of them and took all of them back. By itself each gets its own answer
    }
  }
  return (text, ...values) => new Promise((yes, no) => {
    if (!next) { const list = next = []; queueMicrotask(() => { next = null; send(list); }); }
    next.push({ ask: () => sql(text, ...values), yes, no });
  });
}
