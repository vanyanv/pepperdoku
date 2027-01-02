// Pieces of SQL that several questions share. A question starts the moment it is written, so a piece of one is written differently:
// part`...` only keeps the text, and withParts(sql) puts it into the question before the database sees it.

const PART = Symbol('part'),
  READY = Symbol('ready');
export const part = (strings, ...values) => ({ [PART]: true, strings, values });

function flatten(strings, values) {
  const texts = [strings[0]],
    all = [];
  values.forEach((value, i) => {
    if (value?.[PART]) {
      const inner = flatten(value.strings, value.values);
      texts[texts.length - 1] += inner.texts[0];
      texts.push(...inner.texts.slice(1));
      all.push(...inner.all);
      texts[texts.length - 1] += strings[i + 1];
    } else {
      all.push(value);
      texts.push(strings[i + 1]);
    }
  });
  return { texts, all };
}
/** sql that understands parts. Asks at once, like the one it wraps. */
export function withParts(sql) {
  if (sql[READY]) return sql;
  const ask = (strings, ...values) => {
    if (!values.some(value => value?.[PART])) return sql(strings, ...values);
    const { texts, all } = flatten(strings, values);
    texts.raw = [...texts]; // the driver takes only what looks like a template
    return sql(texts, ...all);
  };
  ask[READY] = true;
  return ask;
}

/** For `in`: one of these texts. The list goes along as one value, however long it is. */
export const oneOf = list => part`(select value from jsonb_array_elements_text(${JSON.stringify(list)}::jsonb))`;
/** The same for whole numbers. */
export const oneOfNumbers = list =>
  part`(select value::int from jsonb_array_elements_text(${JSON.stringify(list)}::jsonb))`;
/** Goes up when the rules for what others see change (collection/showcase.js), so it is worked out again. */
export const SHOWN = 3;
/** What others see of a player (accounts a), without the long lists that only the player's own page needs. */
export const LOOK = part`a.shown - 'own' - 'shiny' - 'found' - 'hides'`;
/** The other one of a friendship (friends f). */
export const friendOf = pid => part`case when f.a = ${pid} then f.b else f.a end`;
/** Are the two of a race (r) friends right now? */
export const RACERS_ARE_FRIENDS = part`exists (select 1 from friends f where f.state = 'yes' and (f.a = r.a and f.b = r.b or f.a = r.b and f.b = r.a))`;
/** Who may be on a list for everybody: with a nickname, an account, and nothing that waits for a look. For players p with a row w in weeks. */
export const IS_LISTED = part`p.name is not null and p.odd is null and exists (select 1 from accounts a where a.pid = w.pid)`;
/** The same with a row h in hardcore. */
export const IS_LISTED_HARDCORE = part`p.name is not null and p.odd is null and exists (select 1 from accounts a where a.pid = h.pid)`;
