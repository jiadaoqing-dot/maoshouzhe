"""Cuts the handwriting font (Xiaolai SC 3.11, SIL OFL 1.1) for Traditional Chinese: what Big5 and Cantonese writing
need beyond the GB2312 file, which stays as it is. The app fetches this second file only when such a character shows up.
python3 tools/art/hand_font.py <package>/XiaolaiSC-Regular.ttf    (npm @fontpkg/xiaolai-sc@3.11.0; needs fonttools, brotli)"""
import pathlib, sys
from fontTools import subset
from fontTools.ttLib import TTFont

fonts = pathlib.Path(__file__).resolve().parents[2] / 'fonts'
want = set()
for lead in range(0x81, 0xff):                       # every pair of bytes Big5 (Microsoft's 950) gives a meaning
    for tail in range(0x40, 0xff):
        try: want.update(map(ord, bytes([lead, tail]).decode('cp950')))
        except UnicodeDecodeError: pass
want.update(map(ord, '嘅咗喺哋嚟嗰啲冇睇攞嘢唔啱咁噉嗮'))   # Hong Kong: not in Big5
want.update(map(ord, '乚亅匸夊癶辵龰龱'))             # parts of characters, which a browser's wider Big5 table also has
have = TTFont(fonts / 'xiaolai-gb2312.woff2').getBestCmap()
f = TTFont(sys.argv[1]); options = subset.Options(); options.layout_features = ['*']; options.name_IDs = ['*']; options.notdef_outline = True
cut = subset.Subsetter(options); cut.populate(unicodes=sorted((want - set(have)) & set(f.getBestCmap()))); cut.subset(f)
f.flavor = 'woff2'; out = fonts / 'xiaolai-hant.woff2'; f.save(out); print(len(f.getBestCmap()), 'characters,', out.stat().st_size, 'bytes')
