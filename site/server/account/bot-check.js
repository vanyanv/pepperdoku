// Asks Vercel whether a request comes from a player's browser. When it can't be asked, the answer is "not sure".
import { checkBotId } from 'botid/server';

/** Is this a person? */
export async function isPerson() {
  let t;
  try {
    const r = await Promise.race([
      checkBotId({ developmentOptions: { isDevelopment: false } }),
      new Promise((_, no) => {
        t = setTimeout(no, 4000, new Error('slow'));
      }),
    ]);
    if (!r.isHuman) console.log('bot check: not a person');
    return r.isHuman === true;
  } catch (e) {
    console.error('bot check', e.message);
    return false;
  } finally {
    clearTimeout(t);
  }
}
