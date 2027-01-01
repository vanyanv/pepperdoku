// Numbers as players read them.

/** 1,204. Anything that is no number counts as 0. */
export const formatNumber = number => (Number(number) || 0).toLocaleString('en-US');

/** Only the word, for where the number stands apart or isn't shown: plural(1, 'life', 'lives') is "life". */
export const plural = (number, one, many = one + 's') => (number === 1 ? one : many);

/** The number with its word: "1 card", "1,204 cards". */
export const counted = (number, one, many = one + 's') => `${formatNumber(number)} ${plural(number, one, many)}`;

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
/** "No", "One" ... "Ten", and digits from 11 on. */
export const numberWord = number => WORDS[number] || String(number);
