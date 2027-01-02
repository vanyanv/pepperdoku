"""The lighter way into a 1v1, as a page to tap through: made-up friends, played by the computer. Nothing reaches a server.
python3 tests/demo/lighter.py <folder>"""
import os, subprocess, sys, shutil
D = os.path.dirname(os.path.abspath(__file__)); O = sys.argv[1].rstrip('/'); subprocess.check_call([sys.executable, D + '/duel.py', O])
def ed(f, *pairs):
    s = open(f'{O}/{f}').read()
    for a, b in pairs: assert a in s, a; s = s.replace(a, b, 1)
    open(f'{O}/{f}', 'w').write(s)
ed('practice.js', ("export const BOTS = [", "export const PALS = [\n  { id: 'd-zoe', name: 'Zoe', wear: 'frostqueen', pace: 1.2, awake: true, pal: true, won: 3, lost: 1 },\n  { id: 'd-tuna', name: 'Tuna Tornado', wear: 'pirate', pace: 1, awake: true, pal: true, won: 0, lost: 0 },\n  { id: 'd-pim', name: 'Pim', wear: 'none', awake: false, won: 0, lost: 0 },\n  { id: 'd-noor', name: 'Noor', wear: 'none', awake: false, won: 0, lost: 0 },\n];\nexport const BOTS = ["),
   ("BOTS.find(b => b.id === id)", "[...PALS, ...BOTS].find(b => b.id === id)"), ("setTimeout(f, 1600)", "setTimeout(f, 2600)"))
ed('duel.js', ("import { BOTS, practice }", "import { BOTS, PALS, practice }"), ("[...(online() && list ? [...list.friends].sort((a, b) => b.awake - a.awake) : [])", "[...PALS"),
   ("const words = () =>", "const words = () => 1 ? 'Tap a friend to race.' :"), ("acts: [online() ?", "acts: [1 ? ['Add a friend', () => toast('Not in this test page.')] : online() ?"), ("...(people.api ? [['More', more]] : [])", "['More', more]"),
   ("f.bot ? practice : net", "practice"))
os.makedirs(O + '/art/outfits', exist_ok=True)
p = O + '/index.html'; s = open(p).read(); import re
s = re.sub('<title>.*?</title>', '<title>PepperDoku 1v1, the lighter way</title>', s, count=1); open(p, 'w').write(s)
