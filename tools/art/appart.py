import json
src=open('draw.py').read(); src=src[:src.index("exec(open(")]; exec(src); exec(open('cats.py').read())
class T(Art):
    t=(1,0,0)
    def tr(s,d):
        k,x,y=s.t
        return parse_path(d).scaled(k,k,origin=0).translated(complex(x,y)).d() if s.t!=(1,0,0) else d
    def fill(s,d,c=PAPER): Art.fill(s,s.tr(d),c)
    def line(s,d,*a,**k): Art.line(s,s.tr(d),*a,**k)
def head(A,k):   # centred on 0,0, about 300 wide
    dark=k in'bc'
    A.line('M-150 40C-162 -10 -152 -56 -132 -80L-138 -172C-108 -162 -78 -140 -56 -120C-22 -130 22 -130 56 -120C78 -142 108 -164 138 -174L132 -80C152 -56 162 -10 150 40C132 104 70 128 0 128C-70 128 -132 104 -150 40Z',fill=INK if dark else PAPER)
    if k=='a': A.fill('M-136 -168C-108 -160 -80 -140 -58 -120C-48 -88 -50 -60 -58 -40L-146 -38C-148 -56 -142 -70 -132 -80Z',INK)
    if k=='d': A.fill('M138 -172C108 -162 78 -140 58 -120C70 -96 96 -80 132 -80Z',INK)
    if k in'ad':
        for x in(-68,68):
            if k=='a': A.line(f'M{x-34} -34L{x+34} -36',1); A.dot(x-12,-16,16,16)
            else: A.line(f'M{x-26} -14C{x-16} -38 {x+16} -38 {x+26} -14',1.05)
    else:
        for x in(-78,78):
            if k=='b': A.fill(f'M{x-42} -34C{x-20} -44 {x+20} -44 {x+42} -34C{x+40} 14 {x-38} 16 {x-42} -34Z',PAPER); A.dot(x-10,-20,14,18)
            else: A.dot(x,-12,34,34,PAPER); A.dot(x-10,-8,16,18)
    if k=='c': A.line('M-22 -96L-18 -70M0 -100L0 -68M22 -96L18 -70',.55,PAPER)
    A.fill('M-18 24C-6 19 6 19 18 24C16 38 6 46 0 47C-8 44 -16 36 -18 24Z',PAPER if dark else INK)
def mouth(A,k):
    if k in'bc':
        A.line('M0 46L0 58M0 58C-6 70 -26 72 -34 62M0 58C6 70 26 72 34 62',.5,PAPER)
    else: A.line('M0 46L0 58M0 58C-6 70 -26 72 -34 62M0 58C6 70 26 72 34 62',.6)
def walk(k,f):
    A=T(15,7); coat=INK if k in'bc' else PAPER
    A.line('M548 250C604 232 624 176 600 128C590 104 566 98 552 112',2.6 if coat==INK else 2.2,a=1.5)
    L=[(300,-46),(345,40),(478,-34),(525,50)] if f==0 else [(312,12),(334,-20),(492,18),(510,-16)]
    for i,(x,dx) in enumerate(L):
        A.line(f'M{x-28} 300L{x+dx-26} 420C{x+dx-44} 424 {x+dx-52} 446 {x+dx-32} 448L{x+dx+20} 447L{x+34} 300Z',fill=coat)
    A.line('M250 206C320 176 430 176 500 196C556 212 574 254 560 300C546 336 500 344 440 342C380 350 320 348 280 336C240 320 224 250 250 206Z',fill=coat)
    if k in'ad': A.fill('M400 182C450 182 500 190 522 206C530 246 480 264 440 250C410 240 396 210 400 182Z',INK)
    A.t=(.82,205,175); head(A,k); return A.svg()
def fangs():
    A=T(15,2);A.t=(.82,205,175)
    for x in(-40,20): A.fill(f'M{x-6} 58L{x+30} 57C{x+26} 82 {x+18} 98 {x+12} 104C{x+4} 94 {x-3} 78 {x-6} 58Z',INK);A.fill(f'M{x+2} 60L{x+22} 59C{x+20} 74 {x+16} 84 {x+12} 89C{x+7} 82 {x+3} 72 {x+2} 60Z',PAPER)
    return A.svg()
def peek(k):
    A=T(16,5); A.t=(.86,256,196); head(A,k); mouth(A,k); A.t=(1,0,0)
    A.line('M92 312L30 352L62 390L108 350',fill=PAPER); A.line('M420 310L482 348L452 388L406 348',fill=PAPER)
    A.line('M90 312L422 309L402 464L112 467Z',fill=PAPER)
    for x in(158,300): A.line(f'M{x} 306C{x-6} 350 {x+8} 362 {x+28} 362C{x+50} 362 {x+60} 346 {x+54} 305',fill=INK if k in'bc' else PAPER)
    return A.svg()
def bback(v):
    A=T(6.5,20+v)
    A.line('M42 112L362 108L378 158L24 160Z',fill='var(--inside)')
    return A.svg()
def bfront(v):
    A=T(7.5,40+v)
    if v==0:
        A.line('M24 158L4 196L20 210L34 186',fill=PAPER);A.line('M378 156L397 192L382 208L368 184',fill=PAPER)
        A.line('M22 158L379 155L364 330L38 333Z',fill=PAPER);A.line('M182 158L183 178L190 173L198 180L206 173L215 179L217 157',.6)
    if v==1:
        A.line('M14 156L388 153L386 184L16 186Z',fill=PAPER);A.line('M26 186L376 184L370 330L32 333Z',fill=PAPER)
        A.line('M166 170L236 169',1.2);A.dot(46,206,4);A.dot(356,204,4);A.dot(50,314,4);A.dot(352,312,4)
    if v==2:
        A.line('M22 158C130 150 270 164 379 155C384 220 374 290 358 324C260 338 130 336 42 328C28 280 20 220 22 158Z',fill=PAPER)
        for i in range(12): x=36+i*29.5; A.line(f'M{x} 164L{x+9} 182L{x+19} 163',.5,a=1)
        A.line('M28 192C140 186 260 198 374 189',.6)
        for x in(58,96,300,338): A.line(f'M{x} 306L{x+16} 316M{x+16} 304L{x} 318',.5,a=1)
    return A.svg()
I=dict(plus='M256 90L254 424M88 258L424 254',
box='M70 190L444 186L420 430L94 434ZM70 190L130 92L386 90L444 186M206 262L306 260',
bell='M110 366C150 330 132 190 170 140C210 88 304 88 342 140C380 190 362 330 402 366ZM216 420C232 446 282 446 298 420M256 96L256 62',
gear='M256 176C366 176 366 338 256 338C146 338 146 176 256 176ZM256 60L256 116M256 398L256 454M58 257L114 257M398 257L454 257M116 116L156 156M356 356L396 396M396 116L356 156M156 356L116 396',
back='M320 84L136 256L324 430',next='M200 84L380 256L196 430',
camera='M58 160L160 156L196 98L318 96L352 154L454 158L450 416L62 420ZM256 206C356 206 356 362 256 362C156 362 156 206 256 206Z',
image='M62 90L450 86L446 424L66 428ZM72 370L186 236L270 330L328 270L440 384M332 150C376 150 376 208 332 208C290 208 290 150 332 150Z',
link='M222 290C176 244 196 214 226 182L304 108C360 56 456 146 404 206L356 256M290 222C336 268 316 298 286 330L208 404C152 456 56 366 108 306L156 256',
pencil='M86 426L110 316L346 78L432 160L196 400ZM300 126L384 208',
trash='M84 140L428 136M124 142L148 436L364 434L390 140M196 134L204 74L308 72L316 134M218 206L224 370M294 206L288 370',
paste='M110 110L402 106L406 446L106 448ZM186 66L326 64L324 142L188 144ZM170 230L342 228M170 304L340 302M170 376L270 374',
check='M80 270L206 400L434 116',undo='M196 88L84 192L200 292M90 192C300 176 430 230 424 330C416 420 320 430 200 424',
bag='M92 168L420 164L444 440L68 444ZM170 226C150 60 362 60 342 224',
clock='M256 64C506 64 506 448 256 448C6 448 6 64 256 64ZM256 150L256 262L336 316',
open='M300 84L432 82L430 214M424 90L236 280M216 120L90 124L94 424L392 420L394 300',
close='M110 110L404 402M402 108L108 404',down='M256 70L256 330M140 222L256 340L374 220M84 430L430 426',up='M256 340L256 80M140 190L256 72L374 192M84 430L430 426',
tag='M70 80L252 70L446 268L272 446L72 256ZM150 128C186 128 186 176 150 176C116 176 116 128 150 128Z')
I['search']='M226 78C420 78 420 366 226 366C32 366 32 78 226 78ZM334 330L438 436'
out={}
base=json.load(open('cats.json'))
for k in'abcd':
    out['big_'+k],out['ico_'+k]=base[k]; out['walk0_'+k]=walk(k,0); out['walk1_'+k]=walk(k,1); out['peek_'+k]=peek(k)
out['fangs']=fangs()
for v in range(3): out[f'bb{v}']=bback(v);out[f'bf{v}']=bfront(v)
for n,d in I.items():
    A=T(36,len(n));A.line(d,a=4);out['i_'+n]=A.svg().replace(INK,'currentColor')
A=T(5,9);A.line('M4 10L996 10',a=3);out['rule']=A.svg()
import os
os.makedirs('/home/user/CapFrameX/home-stash/js',exist_ok=True)
open('/home/user/CapFrameX/home-stash/js/art.js','w').write('// Generated by tools/draw: original artwork, one SVG fragment per key.\nwindow.ART = '+json.dumps(out,indent=0)+';\n')
h='<body style="margin:0;--paper:#fffdf7;--ink:#1b1917;--inside:#d9cfb9;background:#f4ecdc">'
sv=lambda k,vb,w:f'<svg viewBox="{vb}" width={w}>{out[k]}</svg>'
for k in'abcd': h+=sv('walk0_'+k,'0 0 640 470',300)+sv('walk1_'+k,'0 0 640 470',300)+sv('peek_'+k,'0 0 512 512',180)+('<br>' if k in'bd' else'')
for v in range(3): h+=f'<span style="position:relative;display:inline-block;width:300px;height:255px">'+''.join(f'<svg viewBox="0 0 400 340" width=300 style="position:absolute">{out[b+str(v)]}</svg>' for b in('bb','bf'))+'</span>'
h+='<br>'+''.join(sv('i_'+n,'0 0 512 512',48) for n in I)
open('prev.html','w').write(h)
