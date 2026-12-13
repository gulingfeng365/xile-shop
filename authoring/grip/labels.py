from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
for k,name,en,bg,fg in [('tea','绿意补给茶','GREEN TEA','#185840','#f6d98c'),('soda','柑橘气泡饮','CITRUS SODA','#db5422','#ffe7a4'),('unsweetened-oolong','无糖乌龙茶','OOLONG','#593620','#f5ce88'),('noodles','夜读热汤面','MIDNIGHT NOODLES','#982d21','#ffdf96')]:
 im=Image.new('RGB',(1536,512),bg);d=ImageDraw.Draw(im)
 def txt(y,t,n):
  d.text((768,y),t,fill=fg,font=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc',n,index=2),anchor='mm')
 for y in [10,19,485,497]:d.line((0,y,1536,y),fill=fg,width=4)
 for x in range(0,1550,48):
  for y in [45,445]:d.arc((x-24,y,x+24,y+34),180,360,fill=fg,width=3)
 txt(100,'喜 乐   /   X I L E',31)
 d.ellipse((700,138,836,274),fill=fg)
 if k=='soda':
  for i in range(0,360,45):d.pieslice((710,148,826,264),i,i+39,fill=bg)
 elif k=='noodles':
  d.chord((721,182,815,252),0,180,fill=bg)
  for x in (750,767,784):d.arc((x,164,x+15,211),90,270,fill=bg,width=5)
 else:
  for x in (728,770):d.ellipse((x,175,x+35,230),fill=bg)
  d.line((768,243,768,195),fill=bg,width=4)
 txt(318,name,65);txt(395,en,27)
 im.save(Path(__file__).with_name(k+'.png'))
