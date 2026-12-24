import sys; import os; sys.path.insert(0, os.path.dirname(__file__))
from glyphs import G
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
PX = 125; ROWS = 7; GAP = 1
def notch(rows):
    # cut outer corners of solid 2x2+ blocks for the rounded chunky look: a pixel with no neighbour
    # both above and left (or above-right, below-left, below-right) and on the shape's edge is removed.
    h=len(rows); w=max(len(r) for r in rows); R=[list(r.ljust(w,'.')) for r in rows]
    on=lambda y,x: 0<=y<h and 0<=x<w and R[y][x]=='#'
    out=[r[:] for r in R]
    for y in range(h):
        for x in range(w):
            if not on(y,x): continue
            for dy,dx in ((-1,-1),(-1,1),(1,-1),(1,1)):
                if not on(y+dy,x) and not on(y,x+dx) and on(y-dy,x) and on(y,x-dx) and on(y-dy,x-dx):
                    out[y][x]='.'
    return [''.join(r) for r in out]
names=['.notdef','space']; glyphs={}; metrics={}; cmap={32:'space'}
pen=TTGlyphPen(None); glyphs['.notdef']=pen.glyph(); metrics['.notdef']=(500,0)
pen=TTGlyphPen(None); glyphs['space']=pen.glyph(); metrics['space']=(4*PX,0)
for ch,rows in G.items():
    pass
    name='u%04X'%ord(ch); names.append(name)
    w=max(len(r) for r in rows)
    pen=TTGlyphPen(None)
    for ry,row in enumerate(rows):
        x=0
        while x<len(row):
            if row[x]=='#':
                x0=x
                while x<len(row) and row[x]=='#': x+=1
                top=(ROWS-ry)*PX; bot=top-PX
                pen.moveTo((x0*PX,bot)); pen.lineTo((x0*PX,top)); pen.lineTo((x*PX,top)); pen.lineTo((x*PX,bot)); pen.closePath()
            else: x+=1
    glyphs[name]=pen.glyph(); metrics[name]=((w+GAP)*PX,0)
    cmap[ord(ch)]=name
    if ch.isalpha(): cmap[ord(ch.lower())]=name
fb=FontBuilder(1000,isTTF=True)
fb.setupGlyphOrder(names); fb.setupCharacterMap(cmap); fb.setupGlyf(glyphs); fb.setupHorizontalMetrics(metrics)
fb.setupHorizontalHeader(ascent=1000,descent=-200)
fb.setupNameTable({'familyName':'Critical Pixel','styleName':'Regular','uniqueFontIdentifier':'CriticalPixel-Regular','fullName':'Critical Pixel','psName':'CriticalPixel-Regular','version':'1.0'})
fb.setupOS2(sTypoAscender=1000,sTypoDescender=-200,usWinAscent=1000,usWinDescent=200,sCapHeight=875,sxHeight=875)
fb.setupPost(); fb.setupDummyDSIG() if hasattr(fb,'setupDummyDSIG') else None
fb.save('src/assets/fonts/CriticalPixel.ttf')
from fontTools.ttLib import TTFont
f=TTFont('src/assets/fonts/CriticalPixel.ttf'); f.flavor='woff2'
try:
    f.save('src/assets/fonts/CriticalPixel.woff2'); print('woff2 ok')
except Exception as e: print('woff2 fail', e)
print(len(G),'glyphs')
