"""Build the OFL-licensed subset from Pretendard Variable 1.3.9."""
from pathlib import Path
import sys
from fontTools import subset
from fontTools.ttLib import TTFont
web=Path(__file__).resolve().parent.parent/'web'
font=TTFont(sys.argv[1])
chars=set(''.join(p.read_text() for p in [*web.glob('*.js'),web/'index.html',web/'guide.html',web/'db/index.json']))
opts=subset.Options()
s=subset.Subsetter(options=opts)
s.populate(unicodes=sorted(set(range(32,127))|set(range(0x3130,0x318f))|set(map(ord,chars))))
s.subset(font)
for rec in font['name'].names:
    if 'Pretendard' in rec.toUnicode() and rec.nameID in (1,3,4,6,16,17,25):
        rec.string=rec.toUnicode().replace('Pretendard','DongulSans').encode(rec.getEncoding())
font.flavor='woff2'
font.save(web/'dongul-sans.woff2')
