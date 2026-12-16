from geography import *
from shapely.ops import nearest_points

# Piecewise valley axes descend toward the north coast. Sources and mouths
# are snapped to the mainland and branch confluences share exact vertices.
AXES=[
 ('青木河',[(201.154079, 507.176282),(171.054381, 446.990385),(147.561934, 377.262821),(162.244713, 308.269231),(171.78852, 236.339744),(126.271903, 179.823718),(90.299094, 130.647436),(76.350453, -14.679487)]),
 ('银杏江',[(410.383686, 608.464744),(393.498489, 543.141026),(360.462236, 477.083333),(321.55287, 419.099359),(334.033233, 349.371795),(350.18429, 281.112179),(372.942598, 207.714744),(339.172205, 133.583333),(287.782477, 46.974359),(273.833837, -14.679487)]),
 ('霁川',[(582.172205, 648.833333),(598.323263, 580.573718),(618.145015, 515.983974),(552.072508, 441.852564),(502.151057, 366.253205),(473.519637, 290.653846),(499.94864, 215.788462),(492.607251, 155.602564),(501.416918, 86.608974),(496.277946, -14.679487)]),
 ('寒水河',[(691.558912, 486.625),(647.510574, 397.814103),(634.296073, 320.012821),(592.450151, 227.532051),(608.601208, 157.804487),(621.81571, -14.679487)])]
LAKES=[('镜湖',510.226586,374.326923,11.746224,5.871795,'构造湖'),('松泽湖',289.250755,319.278846,4.404834,2.935897,'堰塞湖'),('雪松天池',540.326284,178.355769,2.202417,1.467949,'火山口湖'),
       ('玉沙盐湖',275.302115,470.477564,3.670695,1.467949,'盐湖'),('石阶水库',368.537764,222.394231,5.873112,2.201923,'水库')]
# center x,y; horizontal and vertical influence; bedrock; landforms
ZONES=[
 (411.117825,622.410256,70.477341,51.378205,'花岗岩','高山 冰川 高山积雪 冰斗 冰蚀谷 山口'),
 (594.652568,602.592949,64.60423,62.387821,'石灰岩','喀斯特 峰林 峰丛 溶洞 天坑 地下河 天然石桥'),
 (340.640483,536.535256,55.794562,38.900641,'红色砂砾岩','丹霞 岩柱 峡谷 悬崖'),
 (543.26284,181.291667,39.643505,40.36859,'玄武岩','火山 火山口湖 熔岩台地 地热温泉'),
 (272.365559,470.477564,53.592145,35.230769,'蒸发岩','干旱盆地 盐碱地 盐湖 沙丘 半荒漠 戈壁 风蚀岩 荒漠'),
 (370.740181,221.660256,71.21148,49.910256,'白云岩','低山 中山 山间盆地 石林 岩石荒原'),
 (607.867069,211.384615,61.667674,51.378205,'变质岩','高原 山谷 峡谷'),
 (253.277946,58.717949,74.882175,48.442308,'海相沉积层','海岸沙丘 沙滩 海湾 潟湖'),
 (502.885196,353.775641,70.477341,51.378205,'湖相沉积层','河谷平原 湿地 沼泽 泥炭地'),
 (167.383686,358.913462,99.108761,58.717949,'砂岩','丘陵 低山 台地 草甸'),
 (103.513595,114.5,66.072508,52.846154,'砂岩','海蚀崖 半岛 海岛'),
 (492.607251,90.278846,66.072508,46.240385,'冲积层','河口三角洲 滩涂 沿海平原')]
def plume(x,y,z):
    a,b,w,h=z[:4]
    return ((x-a)/w)**2+((y-b)/h)**2

def river_system(country):
    mainland=max(country.geoms,key=lambda q:q.area)
    streams=[]
    for n,(name,path) in enumerate(AXES):
        section=LineString(path).intersection(mainland)
        assert section.geom_type=='LineString'
        points=list(section.coords)
        mouth=points[-1][1]
        base=lambda y:round(max(0,y-mouth)*.28,5)
        streams.append(dict(id=f'R{n}',name=name,downstream='sea',path=[[x,y,base(y)] for x,y in points]))
        for i,(x,y) in enumerate(points[1:-1],1):
            u=.73*(-1 if (i+n)%2 else 1)*min(62,38+4*i)
            line=LineString([(x,y),(x+u*.55,y+15),(x+u,y+46)]).intersection(mainland)
            if line.geom_type!='LineString' or line.length<18:continue
            pts=list(reversed(line.coords))
            streams.append(dict(id=f'R{n}.{i}',name=name+str(i)+'支流',downstream=f'R{n}',path=[
                [a,b,round(base(y)+hypot(a-x,b-y)*1.8,5)] for a,b in pts]))
    return streams

class Surface:
    def __init__(self,country):
        self.country=country
        self.streams=river_system(country)
        self.water=g.MultiLineString([[p[:2] for p in q['path']] for q in self.streams])
        self.segments=[]
        for river in self.streams:
            for a,b in zip(river['path'],river['path'][1:]):
                self.segments.append((a,b))
        self.index=g.STRtree([LineString([a[:2],b[:2]]) for a,b in self.segments])
        self.coast=LineString(sorted(set(p for p in max(country.geoms,key=lambda s:s.area).exterior.coords if p[1]<131)))
    def sample(self,x,y):
        pt=Point(x,y)
        (a,b,c),(u,v,w)=self.segments[self.index.nearest(pt)]
        t=max(0,min(1,((x-a)*(u-a)+(y-b)*(v-b))/((u-a)**2+(v-b)**2)))
        d=hypot(x-a-t*(u-a),y-b-t*(v-b))
        level=c+t*(w-c)
        lake=min(hypot((x-h)/rx,(y-k)/ry) for _,h,k,rx,ry,_ in LAKES)
        z=min(ZONES,key=lambda q:plume(x,y,q))
        geology=z[4] if plume(x,y,z)<1 else '沉积岩'
        relief=90+36*sin(x/54+y/37)+23*cos(y/18-x/21)
        relief+=sum(peak*exp(-plume(x,y,q)*1.4) for peak,q in zip([3650,1870,985,1230,210,1290,1540,70,0,380,119,0],ZONES))
        relief+=690*exp(-((y-606-46*sin(x/90))/74)**2)
        # Smooth regional uplift plus local relief, incised by the valley.
        height=max(0,level*exp(-d/9)+(1-exp(-d/9))*(relief+y*.29))
        if y<133:height*=1-.78*max(0,1-self.coast.distance(pt)/28)*min(1,d/5)
        slope=min(53,round(1.2+abs(sin(x/11-y/17))*min(32,relief/55)+height/190,2))
        temperature=9.7+.009*y-.0065*height
        rain=710+115*sin(x/133)+100*cos(y/150)+.21*height-630*exp(-plume(x,y,ZONES[4]))
        if d<3 and height<400:geology='冲积层'
        if lake<=1:land='内陆水域'
        elif y<132 and self.coast.distance(pt)<10:land='海岸'
        elif height>2900:land='冰川积雪'
        elif rain<270:land='荒漠'
        elif d<3 and height<400:land='冲积平原'
        elif height>1450:land='高山'
        elif height>720:land='中山'
        elif height>430:land='低山'
        elif height>260:land='丘陵'
        else:land='平原'
        soil='盐碱土' if rain<350 else '冲积土' if d<8 else '山地薄土' if slope>16 else '棕壤'
        habitat='水生' if lake<1 else '高山草甸' if height>2100 else '灌丛' if rain<350 else '湿地' if d<2 and slope<6 else '针叶林' if temperature<8 else '混交林' if temperature<12 else '阔叶林'
        crop='牧场' if rain<400 or slope>16 or temperature<7 else '茶园梯田' if slope>9 and rain>760 else '水田' if d<6 and temperature>12 else '葡萄园' if rain<610 and temperature>11 else '果园' if slope>7 else ['小麦','玉米','油菜'][int((x+y)/40)%3]
        ore={'玄武岩':'地热','石灰岩':'石灰石','蒸发岩':'岩盐','变质岩':'铁矿','白云岩':'镁矿','砂岩':'石材'}.get(geology,'水能' if d<6 else '风能' if y<147 else '林木')
        return dict(elevationM=round(height,2),slopeDeg=slope,waterDistanceKm=round(d,2),rainMm=round(rain),
                    meanC=round(temperature,2),rock=geology,landform=land,soil=soil,habitat=habitat,crop=crop,resource=ore)
