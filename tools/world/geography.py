"""Candidate national survey, local cartesian kilometres. East/right, south/down."""
import json
from pathlib import Path
from math import sin,cos,pi,hypot,exp
import numpy as np
import shapely as g
from shapely.geometry import Polygon,Point,MultiPoint,LineString,mapping

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'design/world'
VERSION='XL-GEO-1.0-rc1'
FRAME='XL-KM-SE-1'
def load(file):return json.loads((OUT/file).read_text())
def write(file,obj):
    path=OUT/file
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(json.dumps(obj,ensure_ascii=False,allow_nan=False,indent=1 if not isinstance(obj,list) or len(obj)<80 else None,separators=(',',':'))+'\n')
def table(file,rows):
    with (OUT/file).open('w') as stream:
        stream.write('[\n')
        for i,r in enumerate(rows):
            if i:stream.write(',\n')
            stream.write(json.dumps(r,ensure_ascii=False,allow_nan=False,separators=(',',':')))
        stream.write('\n]\n')

def border():
    raw=load('source/outline.json')
    # Keep the four extrema pinned and bow the east/west flanks inwards.
    islands=[Polygon([(104.247734, 50.644231),(108.652568, 45.50641),(118.196375, 46.974359),(120.398792, 50.644231),(112.323263, 53.580128)]),
             Polygon([(368.537764, 36.698718),(376.613293, 32.294872),(386.1571, 35.964744),(378.81571, 39.634615)])]
    lo,hi=0,0.1
    for _ in range(60):
        k=(lo+hi)/2
        land=Polygon([(x+k*(364.5-x)*sin(pi*x/729),y) for x,y in raw])
        p=g.union_all([land,*islands])
        if p.area>350000:lo=k
        else:hi=k
    return p

def divide(parent,seeds):
    """Hierarchical clipped Voronoi. Assign tiny offshore parcels to the nearest mainland seat."""
    parts=sorted(g.get_parts(parent),key=lambda x:-x.area)
    core=parts[0]
    assert all(core.contains(Point(x)) for x in seeds),seeds
    cells=g.voronoi_polygons(MultiPoint(seeds),extend_to=core.envelope,ordered=True)
    out=[core.intersection(c) for c in cells.geoms]
    for extra in parts[1:]:
        j=min(range(len(out)),key=lambda i:out[i].distance(extra))
        out[j]=out[j].union(extra)
    return out

def apportion(total,weights,minimum=0):
    rest=total-len(weights)*minimum
    assert rest>=0 and sum(weights)>0
    shares=[rest*v/sum(weights) for v in weights]
    values=[int(a)+minimum for a in shares]
    for i in sorted(range(len(values)),key=lambda i:int(shares[i])-shares[i])[:total-sum(values)]:
        values[i]+=1
    return values

# One row per official state, capitals first. Seats steer the hierarchy;
# city anchors are kept independently of the order in which tiles load.
REGIONS=[
 ([300,55,48,23,21,8],[(328.89426, 347.903846),(372.208459, 320.746795),(292.187311, 326.61859),(278.238671, 381.666667),(350.18429, 394.878205),(397.903323, 375.794872)],'中部','金融 教育 科研 山地旅游 水利 粮食'),
 ([160,50,42,23,19,8],[(281.909366, 45.50641),(230.519637, 57.25),(332.564955, 80.003205),(201.888218, 99.820513),(278.97281, 103.490385),(323.021148, 120.371795)],'北部沿海','旅游 金融 船舶 盐业 渔业 旅游'),
 ([100,34,20,16,6],[(171.78852, 231.201923),(121.132931, 197.439103),(218.773414, 205.512821),(205.558912, 267.900641),(113.057402, 259.092949)],'北部内陆','工业 林业 旅游 物流 农业'),
 ([75,29,17,14,5],[(360.462236, 204.044872),(300.996979, 173.951923),(414.78852, 176.153846),(394.232628, 248.817308),(306.135952, 237.073718)],'北部内陆','能源 矿业 物流 工业 林业'),
 ([135,38,22,19,7],[(499.214502, 358.179487),(453.697885, 331.75641),(548.401813, 328.820513),(539.592145, 405.153846),(464.70997, 403.685897)],'中部','科研 旅游 农业 渔业 水利'),
 ([95,47,39,21,18,7],[(605.664653, 510.846154),(568.223565, 466.073718),(650.44713, 458.733974),(676.876133, 505.708333),(609.335347, 568.830128),(555.743202, 557.820513)],'南部','制造 物流 工业 农业 水利 旅游'),
 ([65,14,12,4],[(587.311178, 224.596154),(526.377644, 204.044872),(642.371601, 189.365385),(614.47432, 273.772436)],'北部内陆','能源 林业 矿业 旅游'),
 ([60,27,16,13,5],[(152.700906, 377.262821),(106.450151, 341.298077),(208.495468, 349.371795),(189.407855, 421.301282),(117.462236, 413.227564)],'中部','生态 林业 渔业 农业 林业'),
 ([85,34,19,17,6],[(422.864048, 533.599359),(383.954683, 480.019231),(463.975831, 484.423077),(479.392749, 574.701923),(361.930514, 551.214744)],'南部','制造 粮食 水利 矿业 农业'),
 ([85,32,18,15,6],[(86.628399, 129.913462),(139.486405, 111.564103),(54.326284, 171.75),(42.58006, 128.445513),(146.827795, 76.333333)],'北部沿海','港口 旅游 渔业 船舶 旅游'),
 ([155,52,45,24,20,9],[(501.416918, 94.682692),(446.356495, 85.875),(557.21148, 82.205128),(607.867069, 99.820513),(535.92145, 138.721154),(452.229607, 137.253205)],'北部沿海','港口 贸易 船舶 物流 工业 渔业'),
 ([75,28,17,14,7],[(250.34139, 480.753205),(201.888218, 469.009615),(284.111782, 444.054487),(306.135952, 517.451923),(235.65861, 503.50641)],'南部','制造 农业 矿业 旅游 能源')
]
LEVELS=[
 ('全国中心行政市',300,90,95,75,85,5000,8000),
 ('特大型行政市',120,85,92,70,85,4500,7000),
 ('大型行政市',60,75,88,65,85,4000,6000),
 ('中型行政市',25,65,80,60,80,3500,5500),
 ('小型行政市',10,50,70,55,80,2500,4500),
 ('城镇型行政市',0,35,60,45,75,1500,3000)]
def feature(id,geom,**metadata):
    return dict(type='Feature',id=id,properties=dict(id=id,areaKm2=geom.area,**metadata),geometry=mapping(geom))
def collection(features):
    return dict(type='FeatureCollection',version=VERSION,status='candidate',localFrame=FRAME,features=features)
def district_centers(region,seat,count,seed,coreArea):
    core=max(g.get_parts(region),key=lambda a:a.area)
    rng=np.random.default_rng(seed)
    x,y,u,v=core.bounds
    a=rng.uniform((x,y),(u,v),(420,2))
    a=a[g.contains_xy(core,*a.T)]
    outer=a[np.linalg.norm(a-np.array(seat),axis=1)>1.34*coreArea**.5]
    if len(outer)>=count*2:a=outer
    clearance=g.distance(g.points(a),core.boundary)
    selected=[seat]
    while len(selected)<count:
        distance=np.min(np.linalg.norm(a[:,None,:]-np.array(selected),axis=2),axis=1)
        selected.append(a[np.argmax(np.minimum(clearance*2.1,distance))].tolist())
    return selected
