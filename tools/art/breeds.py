"""Draws the four cats with colours (i orange, j ragdoll, k siamese, l maine coon) and puts them into js/art.js.
python tools/art/breeds.py, then node tools/art/foods_icons.js ijkl and node tools/art/pixel.js. Needs numpy, svgpathtools, shapely."""
import json, pathlib
from shapely.geometry import LineString
R = pathlib.Path(__file__).resolve().parent
src = (R / 'draw.py').read_text(encoding='utf-8'); exec(src[:src.index('exec(open(')])
DARK, PINK, WHITE = '#2b211c', '#e59a92', '#fffaf0'   # fixed: a coat looks the same in every look, only the outline is the look's ink
SEAM = '#2b211d'   # a thin dark line inside each outline: in a dark look the ink is light and would melt into light fur
class T(Art):
    t = (1, 0, 0)
    def tr(s, d):
        k, x, y = s.t
        return parse_path(d).scaled(k, k, origin=0).translated(complex(x, y)).d()
    def fill(s, d, c=PAPER): Art.fill(s, s.tr(d), c)
    def line(s, d, *a, **k): k.setdefault('a', 1.6); Art.line(s, s.tr(d), *a, **k)
    def shape(s, d, coat, marks=(), w=1):   # a coat with markings that stop at its edge, then the outline over both
        pts = wob(sample(s.tr(d))[0], s.r, 1.8); P = Polygon(pts).buffer(0); s.o.append(f'<path d="{poly(P)}" fill="{coat}"/>')
        for md, c in marks:
            for sub in sample(s.tr(md)):
                g = Polygon(sub).buffer(0).intersection(P)
                for q in getattr(g, 'geoms', [g]):
                    if q.geom_type == 'Polygon' and q.area > 4: s.o.append(f'<path d="{poly(q.simplify(.4))}" fill="{c}"/>')
        Art.line(s, 'M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in pts) + 'Z', w, a=0); Art.line(s, 'M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in pts) + 'Z', w * .42, SEAM, a=0)
def tufts(x0, y0, x1, y1, n, h):   # fur along a line, pointing outwards on a path drawn clockwise; goes on from x0,y0
    dx, dy = (x1 - x0) / n, (y1 - y0) / n; l = math.hypot(dx, dy); nx, ny = dy / l * h, -dx / l * h
    return ''.join(f'Q{x0+dx*(i+.25)+nx*.7:.1f} {y0+dy*(i+.25)+ny*.7:.1f} {x0+dx*(i+.75)+nx:.1f} {y0+dy*(i+.75)+ny:.1f}L{x0+dx*(i+1):.1f} {y0+dy*(i+1):.1f}' for i in range(n))

EAR = 'M-128 -96L-130 -150C-110 -144 -94 -134 -80 -122ZM128 -96L130 -150C110 -144 94 -134 80 -122Z'
MUZZLE = 'M0 8C26 8 40 22 58 34C88 54 82 96 60 140L-60 140C-82 96 -88 54 -58 34C-40 22 -26 8 0 8Z'
COAT = dict(
    i=dict(coat='#eda254', dark='#c9742c', legs=WHITE, belly=WHITE),
    j=dict(coat='#f6ecdd', dark='#93705c', legs=WHITE, belly=WHITE),
    k=dict(coat='#f1e2c8', dark='#5a4134', legs='#5a4134', belly='#f8eedb'),
    l=dict(coat='#b28a62', dark='#674a35', legs='#b28a62', belly='#eddcc2'))
def head(A, k, small=False):   # centred on 0,0, about 300 wide, like the other cats
    c = COAT[k]; dark = c['dark']
    if k == 'i':
        A.shape('M-166 44C-178 -8 -160 -56 -134 -82L-140 -166C-108 -160 -78 -142 -54 -120C-22 -129 22 -129 54 -120C78 -142 108 -160 140 -168L134 -82C160 -56 178 -8 166 44C146 108 76 130 0 130C-76 130 -146 108 -166 44Z', c['coat'],
            [(EAR, PINK), ('M-9 -140L9 -140C10 -110 7 -88 0 -70C-7 -88 -10 -110 -9 -140ZM-48 -140L-26 -140C-22 -114 -26 -98 -32 -84C-42 -100 -48 -118 -48 -140ZM48 -140L26 -140C22 -114 26 -98 32 -84C42 -100 48 -118 48 -140ZM-190 -22C-150 -24 -132 -16 -116 -6C-136 0 -160 0 -190 0ZM190 -22C150 -24 132 -16 116 -6C136 0 160 0 190 0ZM-190 26C-150 24 -132 28 -118 36C-138 44 -160 46 -190 48ZM190 26C150 24 132 28 118 36C138 44 160 46 190 48Z', dark), (MUZZLE, WHITE)])
        for x in (-70, 70): A.line(f'M{x-28} -12C{x-16} -40 {x+16} -40 {x+28} -12', 1.1 + .3 * small, DARK)   # well fed
    if k == 'j':
        A.shape('M-136 -82L-138 -166C-106 -158 -78 -141 -56 -120C-22 -129 22 -129 56 -120C78 -141 106 -158 138 -168L136 -82C152 -56 158 -22 154 10C160 22 170 30 182 36C172 46 160 50 148 50C150 62 156 72 166 80C150 88 134 88 122 84C92 118 48 130 0 130C-48 130 -92 118 -122 84C-134 88 -150 88 -166 80C-156 72 -150 62 -148 50C-160 50 -172 46 -182 36C-170 30 -160 22 -154 10C-158 -22 -152 -56 -136 -82Z', c['coat'],
            [('M-220 -220L220 -220L220 20L150 44C110 66 70 50 52 22L0 -104L-52 22C-70 50 -110 66 -150 44L-220 20Z', dark), (EAR, '#d9b3a4')])
        for x in (-72, 72): A.dot(x, -12, 33, 31, DARK); A.dot(x, -12, 28, 26, '#6fb0e6'); A.dot(x, -11, 13, 18, DARK); A.dot(x + 9, -22, 7, 7, WHITE)
    if k == 'k':   # round face, big round eyes; the dark mask stays small, or it looks cross
        A.shape('M-158 34C-166 -12 -152 -56 -128 -80C-142 -112 -152 -146 -150 -172C-118 -168 -82 -146 -56 -120C-22 -129 22 -129 56 -120C82 -146 118 -168 150 -174C152 -146 142 -112 128 -80C152 -56 166 -12 158 34C142 102 74 130 0 130C-74 130 -142 102 -158 34Z', c['coat'],
            [('M-122 -74L-200 -200L-40 -200L-60 -114C-86 -106 -108 -92 -122 -74ZM122 -74L200 -200L40 -200L60 -114C86 -106 108 -92 122 -74Z', dark), ('M-126 -98C-134 -120 -138 -138 -138 -154C-116 -148 -98 -136 -82 -120ZM126 -98C134 -120 138 -138 138 -154C116 -148 98 -136 82 -120Z', '#d9a79a'),
             ('M0 -62C22 -62 30 -34 44 -14C66 8 92 32 86 64C80 98 44 112 0 112C-44 112 -80 98 -86 64C-92 32 -66 8 -44 -14C-30 -34 -22 -62 0 -62Z', '#a98468'), ('M0 -30C16 -28 22 -6 34 8C54 26 70 42 66 64C60 88 34 98 0 98C-34 98 -60 88 -66 64C-70 42 -54 26 -34 8C-22 -6 -16 -28 0 -30Z', dark)])
        for s in (-1, 1):
            x = s * 76; A.dot(x, -12, 36, 35, DARK); A.dot(x, -12, 31, 30, '#7cc0f0'); A.dot(x, -10, 18, 21, DARK); A.dot(x + 10, -24, 9, 9, WHITE); A.dot(x - 9, 2, 4, 4, WHITE); A.dot(s * 118, 42, 17, 10, '#f0b7a2')
    if k == 'l':
        for s in (-1, 1): A.line(f'M{s*138} -174L{s*154} -204M{s*130} -172L{s*136} -200', .75, a=.6)   # the tips of a lynx
        A.shape('M-136 -84L-144 -182C-108 -170 -78 -146 -56 -120C-22 -129 22 -129 56 -120C78 -146 108 -170 144 -184L136 -84C148 -58 152 -30 150 -6C158 12 174 22 194 26C180 42 166 48 150 48C154 66 166 78 184 84C166 98 146 100 128 94C124 110 130 124 142 134C118 142 96 138 80 126C54 140 28 142 0 142C-28 142 -54 140 -80 126C-96 138 -118 142 -142 134C-130 124 -124 110 -128 94C-146 100 -166 98 -184 84C-166 78 -154 66 -150 48C-166 48 -180 42 -194 26C-174 22 -158 12 -150 -6C-152 -30 -148 -58 -136 -84Z', c['coat'],
            [('M-128 -96L-134 -162C-112 -150 -94 -136 -80 -120ZM128 -96L134 -162C112 -150 94 -136 80 -120Z', '#e3c3a6'), ('M-66 -62L-52 -126L-34 -126L0 -84L34 -126L52 -126L66 -62L48 -62L40 -96L8 -60L-8 -60L-40 -96L-48 -62ZM-210 -24C-154 -26 -132 -16 -112 -4C-134 2 -160 0 -210 2ZM210 -24C154 -26 132 -16 112 -4C134 2 160 0 210 2ZM-210 30C-150 26 -128 32 -112 42C-134 50 -160 52 -210 56ZM210 30C150 26 128 32 112 42C134 50 160 52 210 56Z', dark), (MUZZLE, '#f4e6cf')])
        for x in (-72, 72): A.fill(f'M{x-36} -22C{x-16} -40 {x+18} -40 {x+36} -22C{x+32} 14 {x-32} 14 {x-36} -22Z', DARK); A.fill(f'M{x-30} -20C{x-14} -33 {x+15} -33 {x+30} -20C{x+26} 8 {x-26} 8 {x-30} -20Z', '#d8c04e'); A.dot(x, -14, 9, 15, DARK)
    A.fill('M-18 24C-6 19 6 19 18 24C16 38 6 46 0 47C-8 44 -16 36 -18 24Z', PINK if k in 'ij' else '#a9604f' if k == 'l' else '#f0a79c')
def mouth(A, k):
    if k == 'k': A.line('M0 46L0 56M0 56C-6 69 -24 70 -33 60M0 56C6 69 24 70 33 60', .5, '#f3d9c6'); A.fill('M-11 66C-4 62 4 62 11 66C11 82 6 88 0 88C-6 88 -11 82 -11 66Z', '#ee9a94'); return   # never stops talking
    A.line('M0 46L0 58M0 58C-6 72 -26 74 -36 62M0 58C6 72 26 74 36 62', .6, DARK)
def whiskers(A, x):
    for s in (-1, 1): A.line(f'M{s*x} 8L{s*(x+36)} 0M{s*x} 30L{s*(x+36)} 34' if x > 190 else f'M{s*x} 40L{s*(x+38)} 32M{s*x} 62L{s*(x+38)} 68', .5, a=.5)
def tail(A, d, k, w=2.6):
    c = COAT[k]; col = c['dark'] if k in 'jk' else c['coat']
    if k in 'jl': w *= 1.55
    if k == 'k': w *= .8
    L = [LineString(p) for p in sample(A.tr(d))][0]; r = A.W * w / 2
    g = L.buffer(r + A.W * .5); inner = L.buffer(r - A.W * .5)
    if k in 'jl':   # bushy: spikes along both sides
        sp = [spike(L, t, r, s, A.W) for t in (.3, .45, .6, .75, .9) for s in (-1, 1)]; g = unary_union([g] + [q.buffer(A.W * .8, join_style=1) for q in sp]); inner = unary_union([inner] + sp)
    A.o.append(f'<path d="{poly(g.simplify(.4))}" fill="{INK}"/><path d="{poly(inner.buffer(A.W * .3).simplify(.4))}" fill="{SEAM}"/><path d="{poly(inner.simplify(.4))}" fill="{col}"/>')
    if k in 'il':
        for t in (.35, .55, .75):
            p = L.interpolate(t, normalized=True); band = p.buffer(A.W * .62 * (1.2 if k == 'l' else 1)); n = L.interpolate(t + .01, normalized=True); a = math.atan2(n.y - p.y, n.x - p.x) + math.pi / 2
            s = LineString([(p.x - 60 * math.cos(a), p.y - 60 * math.sin(a)), (p.x + 60 * math.cos(a), p.y + 60 * math.sin(a))]).buffer(A.W * .42).intersection(inner)
            s = max(getattr(s, 'geoms', [s]), key=lambda q: q.area); A.o.append(f'<path d="{poly(s)}" fill="{c["dark"]}"/>')
def spike(L, t, r, side, W):
    p, n = L.interpolate(t, normalized=True), L.interpolate(min(1, t + .02), normalized=True); a = math.atan2(n.y - p.y, n.x - p.x); ux, uy = math.cos(a), math.sin(a); vx, vy = -uy * side, ux * side
    q = lambda u, v: (p.x + ux * u + vx * v, p.y + uy * u + vy * v)
    return Polygon([q(-W * 1.1, r * .5), q(W * .9, r + W * .55), q(W * 1.1, r * .5)])
def walk(k, f):   # faces left, in the same place as the other cats: what it carries is laid over it
    A = T(13, 7); c = COAT[k]
    tail(A, 'M530 244C604 232 624 176 600 120' if k in 'ik' else 'M526 250C578 240 592 190 578 134', k)
    L = [(300, -46), (345, 40), (478, -34), (525, 50)] if f == 0 else [(312, 12), (334, -20), (492, 18), (510, -16)]
    for x, dx in L:
        A.shape(f'M{x-28} 290L{x+dx-26} 420C{x+dx-44} 424 {x+dx-52} 446 {x+dx-32} 448L{x+dx+20} 447L{x+34} 290Z', c['coat'], [(f'M{x-120} {[405,385,368,412]["ijkl".index(k)]}L{x+120} {[405,385,368,412]["ijkl".index(k)]}L{x+120} 470L{x-120} 470Z', c['legs'] if k != 'l' else c['belly'])])
    marks = [('M260 352C330 312 470 316 548 340L540 380L260 380Z', c['belly'])] if k != 'k' else []
    if k in 'il': marks += [(f'M{x} 160L{x+22} 160C{x+26} 200 {x+20} 232 {x+8} 262C{x-2} 232 {x-4} 200 {x} 160Z', c['dark']) for x in (356, 402, 448, 494)]
    if k == 'j': marks += [('M330 160L580 160L580 262C520 250 460 262 420 236C380 226 340 210 330 160Z', '#d9c2aa')]
    under = {'i': 'C546 352 500 362 440 360C380 364 320 360 280 344', 'k': 'C548 326 500 326 440 322C380 330 320 330 280 322'}.get(k) or 'C548 334 540 340 530 342' + tufts(530, 342, 290, 342, 5 if k == 'j' else 6, 16 if k == 'j' else 24)
    A.shape('M250 206C320 176 430 172 500 192C556 208 574 254 560 318' + under + 'C240 320 224 250 250 206Z', c['coat'], marks)
    if k in 'jl': A.t = (1, 0, 0); A.shape('M150 236L340 214' + tufts(340, 214, 300, 330, 3, 16) + tufts(300, 330, 170, 300, 3, 20) + 'Z', c['belly'])   # ruff
    A.t = (.82, 205, 175); head(A, k); return A.svg()
def big(k):
    A = T(11, 5); c = COAT[k]
    tail(A, 'M350 424C432 430 470 380 448 318C442 298 446 284 458 276', k, 3)
    marks = [('M256 262C310 270 322 360 306 480L206 480C190 360 202 270 256 262Z', c['belly'])] if k != 'k' else []
    if k in 'il': marks += [(f'M{x0} {y}C{x1} {y-2} {x1} {y+4} {x2} {y+12}C{x1} {y+20} {x1} {y+20} {x0} {y+22}Z', c['dark']) for y in (330, 372, 414) for x0, x1, x2 in ((110, 150, 186), (402, 362, 326))]
    if k == 'j': marks += [('M100 250L190 250C176 330 150 360 100 400ZM412 250L322 250C336 330 362 360 412 400Z', '#d9c2aa')]
    side = dict(i=('C116 320 102 400 126 452', 'C410 400 396 320 352 268'), j=('C132 320 124 400 138 452', 'C388 400 380 320 348 268'), k=('C134 320 126 400 142 452', 'C386 400 378 320 344 268'), l=('C124 320 112 400 130 452', 'C400 400 388 320 352 268'))[k]
    bottom = {'i': 386, 'j': 374, 'k': 370, 'l': 382}[k]
    A.shape(f'M{512-int(side[1].split()[-2])} 268{side[0]}C170 474 342 474 {bottom} 452{side[1]}Z', c['coat'], marks)
    for x in (214, 298): A.shape(f'M{x-30} 452C{x-38} 424 {x-20} 412 {x} 412C{x+22} 412 {x+38} 424 {x+30} 452C{x+22} 472 {x-22} 472 {x-30} 452Z', c['legs'] if k != 'l' else c['belly']); A.line(f'M{x-9} 450L{x-9} 462M{x+9} 450L{x+9} 462', .5, DARK if k != 'k' else '#c9a58f', a=.3)
    if k in 'jl': A.shape('M166 262L346 262' + tufts(346, 262, 322, 340, 2, 16) + tufts(322, 340, 190, 340, 4, 24) + tufts(190, 340, 166, 262, 2, 16) + 'Z', c['belly'], w=.8)
    A.t = (.94 if k != 'l' else .92, 256, 180 if k != 'l' else 196); head(A, k); mouth(A, k); whiskers(A, dict(i=180, j=198, k=174, l=206)[k])
    return A.svg()
def ico(k): A = T(20, 3); A.t = (1.34, 256, 284 if k != 'l' else 300); head(A, k, True); mouth(A, k); return A.svg()
def peek(k):
    A = T(14, 5); c = COAT[k]; A.t = (.86, 256, 196); head(A, k); mouth(A, k); A.t = (1, 0, 0)
    A.line('M92 312L30 352L62 390L108 350', fill=PAPER); A.line('M420 310L482 348L452 388L406 348', fill=PAPER)
    A.line('M90 312L422 309L402 464L112 467Z', fill=PAPER)
    for x in (158, 300): A.shape(f'M{x} 304C{x-6} 350 {x+8} 362 {x+28} 362C{x+50} 362 {x+60} 346 {x+54} 304Z', c['legs'])
    return A.svg()
def fangs():   # as "fangs", but white in a dark look too
    A = T(15, 2); A.t = (.82, 205, 175)
    for x in (-40, 20): A.fill(f'M{x-6} 58L{x+30} 57C{x+26} 82 {x+18} 98 {x+12} 104C{x+4} 94 {x-3} 78 {x-6} 58Z', DARK); A.fill(f'M{x+2} 60L{x+22} 59C{x+20} 74 {x+16} 84 {x+12} 89C{x+7} 82 {x+3} 72 {x+2} 60Z', WHITE)
    return A.svg()

p = R.parent.parent / 'js/art.js'; s = p.read_text(encoding='utf-8'); top = s[:s.index('window.ART')]
art = json.loads(s[s.index('{'):s.rindex(';')])
for k in COAT: art.update({'big_' + k: big(k), 'ico_' + k: ico(k), 'walk0_' + k: walk(k, 0), 'walk1_' + k: walk(k, 1), 'peek_' + k: peek(k)})
art['fangs2'] = fangs()
p.write_text(top + 'window.ART = ' + json.dumps(art, indent=0) + ';\n', encoding='utf-8', newline='\n')
