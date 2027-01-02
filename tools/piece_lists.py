"""Reads and writes the lists in game/data that scripts make. They hold rows and nothing else, one row to a line: the code that uses them is by hand, in game/rules/.

The order of PIECES is for good. What players own is worked out again from a log that names things by their place in it, and by the pack they came out in
and their kind. So add_pieces() only ever adds at the end, and never changes a row that is there. To correct a name, change it in the list by hand.
"""
import json, os, subprocess, sys

DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../game/data/')
LINES = os.path.join(DATA, '../lines.json')
MOST = 36 * 36  # a log writes a place in two characters
PIECES_HEAD = '''// Everything there is to find, and what can be won. Written by the scripts in tools/ (piece_lists.py); only rows belong in here.
// NEVER change the order of PIECES, take a row out or put one in between: players' logs name things by their place. New ones go at the end.
//
// One row: id, name, the pack it came out in (its place in pack-list.js), kind (its place in KIND_NAMES, rules/packs/rarity.js), moving light in the opening, and
// for a card what her big picture is made of: d one picture and where Pepper is in it, f Pepper on top of a room, v a film;
// for an outfit (kind 10 and up) the ink her posters turn. Then, if there are any: how a prize is won, the painted place a fine outfit stands in
// (see outfit-stage.js), and the color of its light. Prizes have no pack: -1.'''
NINE_HEAD = '''// How the cards of "Nine Lives" shine, one row each. They were printed ahead, each with a frame of its own (art/cards/nine-lives/), see mountCard in foil-card.js.
// Written by tools/nine.py.'''
SIN_HEAD = '''// How the cards of "The Sin Pack" shine, one row each. They were printed ahead (art/cards/sin-pack/), see mountCard in foil-card.js.
// Written by tools/sin.py.'''


def exported(module, name):
    """What a script exports under this name, as plain data. It is asked, never searched for: a script may be written and formatted in any way.
    module: its path. Only for scripts that work without a page, like those in game/data."""
    ask = "const m = await import('file://' + process.argv[1]); if (!(process.argv[2] in m)) throw Error('no ' + process.argv[2]); console.log(JSON.stringify(m[process.argv[2]]))"
    out = subprocess.run(['node', '--input-type=module', '-e', ask, os.path.abspath(module), name], capture_output=True, text=True)
    if out.returncode: sys.exit(f'{module} has no {name} that can be read: {out.stderr.strip()[-400:]}')
    return json.loads(out.stdout)


def tight(row): return json.dumps(row, ensure_ascii=False, separators=(',', ':'))
def loose(row): return json.dumps(row, ensure_ascii=False)


def write(file, head, lists, text=tight):
    """lists: { name: rows }"""
    parts = [head]
    for name, rows in lists.items():
        parts.append(f'export const {name} = [\n' + ''.join(f'  {text(r)},\n' for r in rows) + '];')
    path = os.path.join(DATA, file)
    with open(path + '.tmp', 'w', encoding='utf-8') as f: f.write('\n'.join(parts) + '\n')
    os.replace(path + '.tmp', path)


def read(file, name): return exported(os.path.join(DATA, file), name)


def joined(known, given):
    """The known rows as they are, then the new ones. Stops when a known thing would be in another pack or of another kind."""
    there = {row[0]: row for row in known}
    wrong = [row[:4] for row in given if row[0] in there and there[row[0]][2:4] != row[2:4]]
    if wrong: sys.exit(f'These came out in another pack or as another kind, and a change would swap cards players own: {wrong}')
    new = [row for row in given if row[0] not in there]
    if len({row[0] for row in new}) < len(new): sys.exit('An id is used twice')
    return known + new


def add_pieces(rows, prizes=()):
    """Adds what is new to the end of the lists and says how many things there are now."""
    was, won = read('piece-list.js', 'PIECES'), read('piece-list.js', 'PRIZES')
    pieces, all_prizes = joined(was, rows), joined(won, list(prizes))
    if {r[0] for r in pieces} & {r[0] for r in all_prizes}: sys.exit('An id is used twice')
    if len(pieces) > MOST: sys.exit(f'A log can only name {MOST} things')
    write('piece-list.js', PIECES_HEAD, {'PIECES': pieces, 'PRIZES': all_prizes})
    print(f'{len(pieces) - len(was)} new things in packs, {len(pieces)} in all.')
    if len(pieces) > len(was): print(f"They are in no pack yet. Add a line to PACK_CONTENTS in game/data/pack-list.js: {{ pack: '<id>', things: {len(pieces)} }},")


def add_lines(lines):
    """The sentence under each name: { id: text }"""
    empty = [i for i, text in lines.items() if not text.strip()]
    if empty: print('Without a sentence:', ', '.join(empty))
    with open(LINES, encoding='utf-8') as f: all_ = json.load(f)
    all_.update(lines)
    with open(LINES, 'w', encoding='utf-8') as f: f.write(json.dumps(all_, ensure_ascii=False, indent=1) + '\n')
