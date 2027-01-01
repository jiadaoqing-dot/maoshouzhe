"""Joins the subsets of Fusion Pixel Font (SIL OFL 1.1) into the one file the pixel look uses.
python3 tools/art/pixel_font.py <package>/dist/12px/proportional/zh_hans    (npm @vp-tw/cjk-web-fonts-fusion-pixel-font; needs fonttools, brotli)"""
import pathlib, sys
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

glyphs, cmap, metrics, names = {}, {}, {'.notdef': (600, 0)}, {}
glyphs['.notdef'] = TTGlyphPen(None).glyph()
for path in sorted(pathlib.Path(sys.argv[1]).glob('*.woff2')):
    f = TTFont(path); shapes = f.getGlyphSet(); head = f['head']; hhea = f['hhea']
    for code, name in f.getBestCmap().items():
        if code in cmap: continue
        new = f'u{code:05X}'; pen = TTGlyphPen(None); shapes[name].draw(pen); g = pen.glyph()
        glyphs[new] = g; cmap[code] = new; g.recalcBounds(None)
        metrics[new] = (f['hmtx'][name][0], getattr(g, 'xMin', 0))
order = ['.notdef'] + sorted(n for n in glyphs if n != '.notdef')
b = FontBuilder(head.unitsPerEm, isTTF=True)
b.setupGlyphOrder(order); b.setupCharacterMap(cmap); b.setupGlyf(glyphs); b.setupHorizontalMetrics(metrics)
b.setupHorizontalHeader(ascent=hhea.ascent, descent=hhea.descent)
b.setupNameTable({'familyName': 'Mao Pixel', 'styleName': 'Regular'})
b.setupOS2(sTypoAscender=hhea.ascent, sTypoDescender=hhea.descent, usWinAscent=hhea.ascent, usWinDescent=-hhea.descent); b.setupPost(keepGlyphNames=False)
b.font.flavor = 'woff2'
out = pathlib.Path(__file__).resolve().parents[2] / 'fonts/pixel.woff2'
b.save(out); print(len(cmap), 'characters,', out.stat().st_size, 'bytes')
