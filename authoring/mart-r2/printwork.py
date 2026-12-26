"""Original Xile packaging and shelf cards. Coordinates are in print pixels."""
import math as m
from functools import lru_cache
from PIL import Image, ImageDraw, ImageFont
import numpy as np

@lru_cache(None)
def font(size, bold):
    face = 'SerifCJK-Bold' if bold else 'SansCJK-Regular'
    return ImageFont.truetype('/usr/share/fonts/opentype/noto/Noto' + face + '.ttc', size, index=2)


def atlas():
    sheet = Image.new('RGB',(2048,1024))
    for i,(name,latin,amount,paper,ink,accent) in enumerate([
        ('银杏牛乳','FRESH MILK','1 L','#f1f6ee','#11446b','#327eaa'),
        ('花 茶','JASMINE TEA','125 g','#145346','#ffefb6','#d1ac63'),
        ('蜜橘汁','MANDARIN','750 mL','#fff1c2','#8e300e','#f37d17'),
        ('手工燕麦','ROLLED OATS','400 g','#903728','#fff4db','#e5b071')]):
        p=Image.new('RGB',(512,1024),paper)
        d=ImageDraw.Draw(p)
        def txt(x,y,s,size,color,bold=False):
            d.text((x,y),s,fill=color,font=font(size,bold),anchor='mm')
        def roundel(x,y,r,c):
            d.ellipse((x-r,y-r,x+r,y+r),fill=c)
        def leaf(x,y,r,a,c):
            pts=[]
            for k in range(24):
                t=k*m.pi/12
                u=r*m.cos(t)
                v=r*.42*m.sin(t)*abs(m.sin(t))**.4
                pts.append((x+u*m.cos(a)-v*m.sin(a),y+u*m.sin(a)+v*m.cos(a)))
            d.polygon(pts,fill=c)
            d.line((x-.8*r*m.cos(a),y-.8*r*m.sin(a),x+.5*r*m.cos(a),y+.5*r*m.sin(a)),fill=paper,width=1)
        if i==0:
            for j,(y,c) in enumerate([(373,'#d0e9ed'),(405,'#92bcc8'),(446,'#4984a1'),(478,'#235578')]):
                ridge=[(u,y+23*m.sin(u/57+j*2)+10*m.cos(u/30+j)) for u in range(513)]
                d.polygon(ridge+[(512,640),(0,640)],fill=c)
            roundel(320,327,28,'#edb353')
            for x,y,h in [(171,441,53),(190,438,74),(213,431,40),(343,432,54),(360,432,75)]:
                d.polygon([(x-h*.2,y),(x,y-h),(x+h*.2,y)],fill=ink)
            d.polygon([(241,400),(241,354),(264,338),(287,354),(287,400)],fill='#fffdf2')
            d.polygon([(231,357),(264,333),(295,357),(287,357),(264,341),(240,357)],fill=ink)
            d.rectangle((260,369,270,398),fill=accent)
            d.rectangle((2,10,510,27),fill=ink)
            d.rectangle((0,542,511,640),fill=ink)
        elif i==1:
            for j in (24,36,590,602):d.line((0,j,512,j),fill=accent,width=3)
            for x,y,r,a in [(235,417,81,1.18),(296,467,63,-.63),(194,443,54,.44),(322,346,60,-1.0),(204,337,65,.52)]:
                leaf(x,y,r,a,'#4c8c65')
            for x,y,r in [(256,399,54),(307,331,28),(192,376,21)]:
                for k in range(7):
                    a=k*m.tau/7
                    leaf(x+.54*r*m.cos(a),y+.54*r*m.sin(a),r*.57,a,'#fff7da')
                roundel(x,y,r*.17,'#e8aa35')
        elif i==2:
            d.polygon([(0,0),(512,0),(512,39),(275,65),(0,44)],fill='#2d6741')
            d.rectangle((0,506,511,639),fill='#e9810b')
            for x,y,r in [(218,401,80),(303,440,71)]:
                for j,c in [(r,'#cc5706'),(r-5,'#ff9320'),(r-12,'#ffebad')]:roundel(x,y,j,c)
                for j in range(10):
                    h=r-16
                    d.pieslice((x-h,y-h,x+h,y+h),j*36+2,j*36+34,fill=['#f8980a','#ffab04','#f38913'][j%3])
                roundel(x,y,7,'#fff5cf')
            leaf(284,322,57,-.42,'#286439')
            leaf(218,309,38,.6,'#659437')
        else:
            for x in range(0,512,7):
                d.line((x,0,x,47),fill='#c86944',width=3)
                d.line((x,595,x,640),fill='#ce8059',width=3)
            d.rounded_rectangle((114,72,398,560),radius=102,outline=accent,width=4)
            d.rounded_rectangle((123,83,389,550),radius=95,outline=accent,width=2)
            for x,angle in [(195,-.49),(253,-.08),(316,.44)]:
                u=x-138*m.sin(angle)
                d.line((u,485,x,347),fill=accent,width=4)
                for k in range(5):
                    for side in (-1,1):
                        leaf(x+(u-x)*k/6+side*12,343+k*21,19,angle+side*.85,'#edc77f')
                leaf(x,319,19,angle+1.57,'#fff0c0')
        # Front mark and typography. The two side panels wrap around round stock.
        txt(256,112,'喜 乐    /    X I L E',19,ink,True)
        txt(256,200,name,[58,79,70,58][i],ink,True)
        txt(256,266,latin,24,ink)
        txt(256,520 if i==3 else 554,amount,23,'#fffae1' if i in (0,2) else ink,True)
        for x in (53,459):
            txt(x,150,'喜 乐',18,ink,True)
            d.line((x-39,173,x+39,173),fill=ink,width=3)
            for j in range(6):
                d.line((x-37,198+j*21,x+31-(j%3)*4,198+j*21),fill=ink,width=2)
            txt(x,343,amount,15,ink)
            d.rectangle((x-39,368,x+39,450),fill='#fef8de')
            for j in range(22):
                d.line((x-32+j*3,379,x-32+j*3,435),fill='#1a3028',width=1+(j*7%3==0))
        # Small swatches for trim, closure, shoulder and base. Keep clear mip gutters.
        for j,col in enumerate([paper,ink,accent,'#e3c27c','#ec9920','#2a6045','#e7eaed','#534233']):
            d.rectangle((j*64,656,j*64+63,765),fill=col)
        d.rectangle((0,777,511,893),fill='#30623b' if i==2 else accent)
        for x in range(0,512,8):
            d.line((x,785,x,887),fill='#21482e' if i==2 else ink,width=3)
        d.rectangle((0,897,511,1023),fill='#f7f2dd')
        d.rectangle((0,898,60,1023),fill=accent)
        txt(176,958,name,46,'#182f2f',True)
        txt(355,958,amount,35,'#403f33')
        for j in range(15):
            d.line((429+4*j,930,429+4*j,983),fill='#263531',width=1+(j%3==0))
        sheet.paste(p,(512*i,0))
    return sheet
