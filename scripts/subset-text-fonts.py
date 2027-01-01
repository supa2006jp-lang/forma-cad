"""Make the small everyday versions of the Noto fonts in assets/fonts.

Run: python scripts/subset-text-fonts.py   (needs: pip install fonttools)

They hold the characters of JIS X 0213 level 1-3 plus Latin, Greek and Cyrillic.
Outlines and metrics are copied unchanged. The application loads the complete
font as soon as a text needs any other character.
"""
import pathlib
from fontTools import subset

fonts = pathlib.Path(__file__).resolve().parent.parent / 'assets' / 'fonts'
chars = set(range(0x20, 0x250)) | set(range(0x370, 0x460)) | set(range(0x2000, 0x2070)) | set(range(0x3000, 0x3100)) | set(range(0xff00, 0xfff0))
for lead in range(0xa1, 0xff):
    for trail in range(0xa1, 0xff):
        for codec in ('euc_jp', 'euc_jisx0213'):
            try:
                chars.update(map(ord, bytes([lead, trail]).decode(codec)))
            except UnicodeDecodeError:
                pass
for lead in range(0x81, 0xfd):
    for trail in range(0x40, 0xfd):
        try:
            chars.update(map(ord, bytes([lead, trail]).decode('cp932')))
        except UnicodeDecodeError:
            pass
chars = {c for c in chars if not 0xe000 <= c < 0xf900}

for name in ('NotoSansCJKjp-Regular', 'NotoSansCJKjp-Bold', 'NotoSerifCJKjp-Regular'):
    options = subset.Options(hinting=False, name_IDs='*', name_languages='*', notdef_outline=True,
                             recalc_timestamp=False, recalc_bounds=False)
    options.layout_features = ['*']
    font = subset.load_font(fonts / (name + '.otf'), options)
    job = subset.Subsetter(options)
    job.populate(unicodes=chars)
    job.subset(font)
    target = fonts / (name + '-common.otf')
    subset.save_font(font, target, options)
    print(target.name, len(font.getBestCmap()), 'characters', target.stat().st_size, 'bytes')
