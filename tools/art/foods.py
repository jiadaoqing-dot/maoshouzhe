"""Draws the food characters (e onigiri, f fried egg, g toast, h strawberry) and puts them into js/art.js.
python tools/art/foods.py, then node tools/art/foods_icons.js. Needs numpy, svgpathtools, shapely."""
import json, pathlib
R = pathlib.Path(__file__).resolve().parent
src = (R / 'draw.py').read_text(encoding='utf-8'); exec(src[:src.index('exec(open(')])
class T(Art):
    t = (1, 0, 0)
    def tr(s, d):
        k, x, y = s.t
        return parse_path(d).scaled(k, k, origin=0).translated(complex(x, y)).d()
    def fill(s, d, c=PAPER): Art.fill(s, s.tr(d), c)
    def line(s, d, *a, **k): k.setdefault('a', 1.6); Art.line(s, s.tr(d), *a, **k)

# Bodies are centred on 0,0 and about 300 wide. small: for the icon, only what still reads at that size
def eyes(A, small, y, x=46, r=10):
    r += 4 * small
    for s in (-x, x): A.dot(s, y, r, r * 1.15)
def smile(A, y, w=17, h=16): A.line(f'M{-w} {y}C{-w*.7} {y+h} {w*.7} {y+h} {w} {y}', .8)
def cheeks(A, y, x):
    for s in (-x, x): A.line(f'M{s-9} {y+8}L{s-4} {y-6}M{s+5} {y+8}L{s+10} {y-6}', .5, a=.5)
def onigiri(A, small):
    A.line('M0 -150C36 -150 58 -122 78 -88L142 36C172 96 144 134 92 134L-92 134C-144 134 -172 96 -142 36L-78 -88C-58 -122 -36 -150 0 -150Z', fill=PAPER)
    A.fill('M-62 62C-20 56 20 56 62 61L66 134L-66 135Z', INK)
    eyes(A, small, -10); smile(A, 8)
    if not small:
        cheeks(A, 22, 84)
        for x, y in ((-14, -104), (22, -84), (-40, -62)): A.line(f'M{x} {y}L{x+7} {y+9}', .6, a=.3)
def egg(A, small):
    A.line('M-40 -132C6 -164 44 -120 86 -126C142 -132 172 -84 148 -40C134 -10 170 22 152 68C134 114 86 98 54 124C16 154 -32 144 -58 116C-84 92 -130 116 -154 72C-176 28 -134 4 -146 -36C-160 -88 -92 -98 -40 -132Z', fill=PAPER)
    A.line('M0 -82C112 -82 112 82 0 82C-112 82 -112 -82 0 -82Z', fill=PAPER)
    for s in (-32, 32): A.line(f'M{s-14} 0C{s-9} -18 {s+9} -18 {s+14} 0', .85 + .1 * small)
    smile(A, 18, 13, 15)
    if not small: A.line('M-58 -36C-52 -48 -44 -56 -34 -62', .6); A.line('M108 -78C118 -76 126 -70 128 -60M-122 50C-120 62 -114 70 -104 74', .6)
def toast(A, small):
    A.line('M-112 -34C-164 -52 -156 -134 -84 -138L86 -140C158 -136 164 -52 114 -34L116 112C116 128 108 136 92 136L-94 138C-108 138 -116 130 -116 114Z', fill=PAPER)
    if not small: A.line('M-92 -48C-130 -62 -124 -112 -78 -116L78 -118C126 -114 132 -62 94 -48L95 104C95 112 92 115 84 115L-84 117C-92 117 -95 113 -95 106Z', .5)
    A.line('M-34 -104L30 -112C38 -112 42 -108 43 -100L46 -66C46 -58 42 -54 34 -53L-28 -47C-36 -47 -40 -50 -41 -58L-44 -92C-44 -100 -41 -103 -34 -104Z', .7, fill=PAPER)   # butter
    if not small: A.line('M-24 -88L4 -91M-22 -74L-10 -75', .5, a=.3)
    eyes(A, small, 0)
    A.line('M-24 22C-22 58 22 58 24 21Z', .8, fill=INK)
    if not small: cheeks(A, 30, 70)
def berry(A, small):
    A.line('M0 -98C60 -132 142 -106 146 -34C150 44 62 146 0 152C-62 146 -150 44 -146 -34C-142 -106 -60 -132 0 -98Z', fill=PAPER)
    A.line('M0 -112C4 -140 14 -154 30 -164', 1.1)
    A.line('M0 -116C-34 -146 -72 -142 -98 -122C-82 -114 -74 -104 -70 -88C-54 -94 -42 -92 -32 -82C-22 -78 -10 -66 0 -54C10 -66 22 -78 32 -82C42 -92 54 -94 70 -88C74 -104 82 -114 98 -122C72 -142 34 -146 0 -116Z', .6, fill=INK)
    A.dot(-46, -6, 10 + 4 * small, 11.5 + 4 * small); A.line('M34 -6C42 -16 54 -16 62 -5', .85)   # a wink
    smile(A, 14)
    if not small: cheeks(A, 24, 82)
    for x, y in ((-104, -44), (104, -44), (-60, 66), (60, 66), (0, 58), (0, 106)): A.line(f'M{x} {y}L{x} {y+11}', .75 + .35 * small, a=.3)
FOODS = dict(e=onigiri, f=egg, g=toast, h=berry)
FEET = dict(e=130, f=122, g=134, h=112)   # where the legs leave the body

def big(k):
    A = T(11, 3); s = 1.12; A.t = (s, 256, 226)
    y = FEET[k]
    for x in (-40, 40): A.line(f'M{x} {y-14}L{x} {y+48}C{x} {y+54} {x-14} {y+52} {x-20} {y+53}', 1)
    # one arm waves, the other rests on the side
    A.line('M140 24C170 14 184 -10 188 -38' if k != 'g' else 'M112 30C146 20 162 -8 168 -40', 1)
    A.line('M-138 30C-168 44 -178 64 -166 86' if k != 'g' else 'M-112 32C-144 44 -154 64 -144 86', 1)
    FOODS[k](A, False)
    A.line('M176 -92L190 -118M196 -78L220 -94M-172 -88L-188 -112M-190 -70L-212 -82', .6, a=.5)
    return A.svg()
def ico(k):
    A = T(23, 3); A.t = (1.42, 256, 256 if k != 'h' else 262); FOODS[k](A, True); return A.svg()
def walk(k, f):   # faces left; what it carries is laid over x 108..300, then "hold" over that
    A = T(11, 7); A.t = (.98, 424, 236); y = FEET[k]
    for x, dx in ((-34, -44), (38, 40)) if f == 0 else ((-20, 18), (24, -16)):
        A.line(f'M{x} {y-14}L{x+dx} 208C{x+dx-6} 214 {x+dx-18} 212 {x+dx-26} 213', 1)
    FOODS[k](A, False)
    return A.svg()
def hold():
    A = T(11, 2); A.line('M322 262C304 268 288 274 270 276M322 312C304 322 288 328 268 328', 1.15); return A.svg()
def peek(k):
    A = T(13, 5); A.t = (.84, 256, 204); FOODS[k](A, False); A.t = (1, 0, 0)
    A.line('M92 312L30 352L62 390L108 350', fill=PAPER); A.line('M420 310L482 348L452 388L406 348', fill=PAPER)
    A.line('M90 312L422 309L402 464L112 467Z', fill=PAPER)
    for x in (166, 322): A.line(f'M{x} 296C{x-2} 330 {x+24} 332 {x+24} 295', .9, fill=PAPER)
    return A.svg()

p = R.parent.parent / 'js/art.js'; s = p.read_text(encoding='utf-8'); head = s[:s.index('window.ART')]
art = json.loads(s[s.index('{'):s.rindex(';')])
for k in FOODS: art.update({'big_' + k: big(k), 'ico_' + k: ico(k), 'walk0_' + k: walk(k, 0), 'walk1_' + k: walk(k, 1), 'peek_' + k: peek(k)})
art['hold'] = hold()
p.write_text(head + 'window.ART = ' + json.dumps(art, indent=0) + ';\n', encoding='utf-8', newline='\n')
