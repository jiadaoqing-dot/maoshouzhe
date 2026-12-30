import math, random, json, sys
import numpy as np
from svgpathtools import parse_path
from shapely.geometry import Point, MultiPoint, Polygon
from shapely.ops import unary_union
PAPER='var(--paper)'; INK='var(--ink)'
def noise(rng,n):
    ph=[rng.uniform(0,6.28) for _ in range(4)]
    return lambda s: (math.sin(s/61+ph[0])+.7*math.sin(s/27+ph[1])+.35*math.sin(s/13+ph[2]))/2.05
def sample(d,step=5):
    out=[]
    for sub in parse_path(d).continuous_subpaths():
        pts=[]
        for seg in sub:
            k=max(2,int(seg.length()/step))
            pts+=[seg.point(i/k) for i in range(k)]
        pts.append(sub[-1].end); out.append([(p.real,p.imag) for p in pts])
    return out
def wob(pts,rng,a):
    nx,ny=noise(rng,0),noise(rng,0); s=0;o=[];q=pts[0]
    for p in pts:
        s+=math.dist(p,q);q=p;o.append((p[0]+a*nx(s),p[1]+a*ny(s)))
    if math.dist(pts[0],pts[-1])<1:   # closed: blend ends
        o[-1]=o[0]
    return o
def poly(g):
    gs=g.geoms if hasattr(g,'geoms') else [g]
    r=''
    for p in gs:
        for ring in [p.exterior,*p.interiors]:
            c=list(ring.coords)[:-1]; r+='M'+'L'.join(f'{x:.1f} {y:.1f}' for x,y in c)+'Z'
    return r
class Art:
    def __init__(s,W,seed=3): s.W=W; s.r=random.Random(seed); s.o=[]
    def fill(s,d,c=PAPER): s.o.append(f'<path d="{d}" fill="{c}"/>')
    def line(s,d,w=1,c=INK,a=2.2,taper=0,fill=None):
        for pts in sample(d):
            pts=wob(pts,s.r,a)
            if fill: s.o.append('<path d="M'+'L'.join(f'{x:.1f} {y:.1f}' for x,y in pts)+f'Z" fill="{fill}"/>')
            n=noise(s.r,0);L=0;q=pts[0];cs=[];T=sum(math.dist(x,y) for x,y in zip(pts,pts[1:]))
            for p in pts:
                L+=math.dist(p,q);q=p
                r=s.W*w/2*(1+.2*n(L))
                if taper: r*=1-taper*(1-min(1,min(L,T-L)/(T*.45)))
                cs.append(Point(p).buffer(max(r,1),6))
            g=unary_union([MultiPoint([*a_.exterior.coords,*b.exterior.coords]).convex_hull for a_,b in zip(cs,cs[1:])]).simplify(.35)
            s.o.append(f'<path d="{poly(g)}" fill="{c}" fill-rule="evenodd"/>')
    def dot(s,x,y,rx,ry=None,c=INK):
        ry=ry or rx
        s.fill(f'M{x-rx} {y}C{x-rx} {y-ry*1.3} {x+rx*1.05} {y-ry*1.36} {x+rx} {y}C{x+rx*.95} {y+ry*1.32} {x-rx*1.02} {y+ry*1.28} {x-rx} {y}Z',c)
    def svg(s): return ''.join(s.o)
exec(open('cats.py').read())
out={k:[f(Art(16),0).svg(),f(Art(25),1).svg()] for k,f in dict(a=box,b=bottle,c=jar,d=tick).items()}
json.dump(out,open('cats.json','w'))
