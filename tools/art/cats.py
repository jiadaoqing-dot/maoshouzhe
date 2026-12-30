def box(A,small):
    # head behind the box
    A.line('M132 312C120 262 124 214 138 178L142 84C168 92 194 110 214 130C242 122 274 122 300 130C320 108 346 92 374 82L374 178C390 214 394 262 382 312',fill=PAPER)
    A.fill('M146 92C168 98 192 114 210 134C226 160 224 184 216 204L134 206C132 196 134 186 138 178Z',INK)   # patch over one ear and eye
    # sideways, unimpressed eyes
    for x,l in((192,INK),(318,INK)):
        if l==PAPER: A.fill(f'M{x-34} 206L{x+34} 206C{x+34} 248 {x-34} 250 {x-34} 206Z',PAPER)
        A.line(f'M{x-36} 205L{x+36} 203',.9,INK)
        A.dot(x+14,221,15+3*small,15+3*small)
    A.fill('M240 244L276 243C274 258 264 264 258 265C250 262 242 256 240 244Z',INK)
    if not small:
        A.line('M258 262C256 280 236 284 226 274M258 262C262 280 280 284 292 273',.6)
        A.line('M112 236L62 226M112 258L66 266',.5); A.line('M402 236L452 224M402 258L450 266',.5)
    # box
    A.line('M92 312L30 352L62 390L108 350',fill=PAPER); A.line('M420 310L482 348L452 388L406 348',fill=PAPER)
    A.line('M90 312L422 309L402 464L112 467Z',fill=PAPER)
    # paws over the edge
    for x in(158,300):
        A.line(f'M{x} 306C{x-6} 350 {x+8} 362 {x+28} 362C{x+50} 362 {x+60} 346 {x+54} 305',fill=PAPER)
        if not small: A.line(f'M{x+20} 340L{x+20} 358M{x+37} 340L{x+37} 358',.5)
    if not small: A.line('M218 412L292 410',.7); A.line('M236 432L276 431',.5)
    return A
def bottle(A,small):
    A.line('M96 296C76 236 88 184 112 158L104 54C140 66 176 92 200 118C236 108 276 108 312 118C338 90 372 66 408 56L400 158C426 186 436 238 416 296C392 372 330 402 256 402C182 402 120 372 96 296Z',fill=INK)
    # drowsy eyes
    for x in(176,336):
        A.fill(f'M{x-44} 204C{x-20} 194 {x+20} 194 {x+44} 204C{x+42} 254 {x-40} 256 {x-44} 204Z',PAPER)
        A.dot(x,218,15+3*small,20)
    A.fill('M238 262C250 257 264 257 276 262C274 276 262 284 257 285C248 282 240 274 238 262Z',PAPER)
    # empty bottle, crosswise
    A.line('M60 330C60 318 66 314 78 314L306 312C334 312 344 330 366 332L402 331L403 384L366 385C344 387 336 404 306 405L78 407C66 407 60 402 60 392Z',fill=PAPER)
    A.line('M403 322L436 321L437 394L404 395Z',fill=PAPER if not small else INK)
    # fangs
    for x in(212,282): A.fill(f'M{x-6} 304L{x+34} 303C{x+30} 326 {x+20} 344 {x+15} 350C{x+7} 340 {x-2} 324 {x-6} 304Z',INK); A.fill(f'M{x+3} 306L{x+25} 305C{x+23} 320 {x+18} 330 {x+14} 336C{x+9} 330 {x+4} 320 {x+3} 306Z',PAPER)
    if not small:
        A.line('M108 336L107 384',.6); A.line('M130 336L130 384',.6)
        A.line('M456 420C444 438 442 452 456 454C470 452 468 438 456 420Z',.6,a=1)
        A.line('M60 250L18 240M62 274L14 282',.5); A.line('M452 250L494 238M450 274L498 280',.5)
    return A
def jar(A,small):
    # tail out of the top
    A.line('M300 150C318 96 286 66 306 38C324 14 366 26 362 58',1.9 if not small else 1.7,a=1.5)
    # jar
    A.line('M152 158C104 176 90 200 90 240L92 420C92 456 108 472 144 472L368 470C404 470 420 454 420 418L421 240C420 200 406 176 360 157',fill=PAPER)
    # cat poured inside: ears squashed against the shoulders
    A.line('M108 262C104 236 110 214 122 198C146 206 168 214 184 226C230 214 282 214 328 226C346 212 368 204 390 198C402 214 408 238 404 262L404 400C404 438 392 452 358 452L156 454C122 454 108 440 108 400Z',.55 if not small else .7,fill=INK)
    for x in(188,324):
        A.dot(x,292,34,34,PAPER); A.dot(x+(9 if x<256 else -9),294,15+2*small,18)
    A.fill('M240 322L274 321C272 334 262 341 257 342C249 339 242 333 240 322Z',PAPER)
    if not small:
        A.line('M257 340C255 356 238 360 228 350M257 340C261 356 276 360 286 349',.5,PAPER)
        # stripes
        A.line('M232 234L236 262M256 230L256 264M281 234L277 262',.55,PAPER)
    # paws flattened on the glass
    for x in(168,344):
        A.dot(x,406,34,28,PAPER)
        A.dot(x,414,12,9)
        if not small: A.dot(x-17,398,5); A.dot(x,392,5); A.dot(x+17,398,5)
    A.line('M136 124L376 122L377 158L137 160Z',fill=PAPER)
    if not small: A.line('M438 268L440 340',.5); A.line('M439 362L439 376',.5)
    return A
def tick(A,small):
    # tail = tick
    A.line('M212 372C244 392 270 420 292 448C330 352 384 254 468 168',2.9 if not small else 2.2,a=1.5)
    # seated body, back to us
    A.line('M112 256C64 306 40 372 48 424C52 456 78 464 112 464L236 463C262 461 270 448 266 420C262 356 238 300 208 256',fill=PAPER)
    A.fill('M104 262C80 290 64 320 56 352C96 356 124 330 130 268Z',INK)
    # head looking over the shoulder
    A.line('M66 214C52 176 58 146 72 126L62 48C90 56 116 74 134 92C158 86 182 86 204 92C222 72 246 56 272 48L268 126C286 150 292 180 278 214C262 254 220 272 172 272C122 272 82 254 66 214Z',fill=PAPER)
    A.fill('M262 60C244 66 226 78 212 94C222 114 242 128 268 132L274 50Z',INK)
    # smug closed eyes
    A.line('M94 184C104 164 128 162 140 182',1); A.line('M200 182C212 162 236 164 246 184',1)
    A.fill('M156 200L188 199C186 212 177 218 172 219C164 216 158 210 156 200Z',INK)
    if not small:
        A.line('M172 218C170 234 154 238 144 228M172 218C176 234 192 238 202 227',.6)
        A.line('M48 196L12 188M50 216L14 224',.5); A.line('M298 194L330 184M298 214L332 218',.5)
        A.line('M112 462C112 440 118 430 132 424',.6)
    return A
