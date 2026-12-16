from geography import *
from math import ceil,sqrt

# A unit is an occupied or vacant dwelling. Heights are storeys, not metres.
KINDS=('main','satellite','town','village','hamlet','dispersed')
def level(pop):
    return next(i for i,l in enumerate(LEVELS) if pop>=l[1]*10000)
def structure(city,surface):
    rank=level(city['population'])
    title,_,a,b,c,d,e,f=LEVELS[rank]
    job=city['industry']
    env=surface.sample(*city['center'])
    urban=job in ('金融','工业','港口','船舶','制造','贸易','物流')
    farm=job in ('粮食','农业','林业','渔业','生态')
    k=city['ordinal']
    mix=.45+.22*urban-.22*farm+.13*city['capital']+.13*sin(k*5)-min(.14,env['slopeDeg']/180)
    rate=round(a+(b-a)*mix,2)
    core=round(c+(d-c)*(.48+.11*urban+.24*cos(k*3)),2)
    density=round(e+(f-e)*(.39+.20*urban+.12*city['capital']+.17*sin(k)))
    if k==0:rate,core,density=90,80,6000
    u=round(city['population']*rate/100)
    m=round(u*core/100)
    r=city['population']-u
    sc=[6,4,2,1,0,0][rank]
    satellite=round((u-m)*(.29+.06*(k%4))) if sc else 0
    village=round(r*(.66+.04*(k%5)))
    hamlet=round((r-village)*.67)
    city.update(grade=title,urbanRate=rate/100,mainShare=core/100,mainDensity=density,
                satelliteCount=sc,urban=u,rural=r,environment=env,
                seasonalVisitors=round(u*(.23 if '旅游' in job else .025)))
    city.update(dict(zip(KINDS,[m,satellite,u-m-satellite,village,hamlet,r-village-hamlet])))

def capacities(n,density,kind,env):
    rural=kind in KINDS[3:]
    household=round((3.06 if rural else 2.58)-min(.32,density/23000),3)
    occupancy=.91 if rural else .94 if density>=4000 else .92
    units=ceil(n/household/occupancy)
    high=density>4100
    mix=[93,7,0] if rural else [6,44,50] if high else [18,67,15] if density>2000 else [46,54,0]
    floors=[1 if rural else 2,3 if rural else 6, min(36,12+int(density/450))]
    per=[1,2 if rural else 4,6]
    targets=apportion(units,mix)
    buildings=[ceil(t/(1 if i==0 else floors[i]*per[i])) for i,t in enumerate(targets)]
    supply=sum(v*(1 if i==0 else floors[i]*per[i]) for i,v in enumerate(buildings))
    return dict(household=household,occupancy=occupancy,requiredUnits=units,housingUnits=supply,
                capacity=int(supply*occupancy*household),homes=buildings,floors=floors,perFloor=per,
                residentialBuildings=sum(buildings))

def buildings(pop,area,env,rural):
    speed=1+env['slopeDeg']/25
    # Small settlements pool specialised facilities at district level.
    count=lambda load,radius,threshold:0 if pop<threshold else max(ceil(pop/load),ceil(area*speed/(pi*radius**2)))
    return dict(shop=count(1600,1,220),supermarket=count(9000,3,2500),mall=count(100000,7,65000),
        school=count(5100,2,1000),college=count(160000,9,85000),vocational=count(55000,6,25000),
        research=count(220000,10,190000),clinic=count(4800,3,480),hospital=count(75000,8,28000),
        civic=count(28000,5,1500),culture=count(22000,4,2000),park=count(8200,1.5,1100),
        sports=count(18000,3,2200),office=count(440,1.2,2000),workshop=count(2100,4,650),
        busStop=count(1100,.65 if not rural else 2,200),metro=count(45000,1.35,360000),
        railStation=count(350000,12,22000),waterWorks=count(85000,10,3800),substation=count(41000,7,1600),
        telecom=count(7800,4,280),sewer=count(60000,9,3000))

def service(row,env):
    pop=row['population']
    rural=row['kind'] in KINDS[3:]
    units=capacities(pop,row['density'],row['kind'],env)
    facilities=buildings(pop,row['areaKm2'],env,rural)
    jobs=round(pop*(.43 if rural else .53))
    row.update(units,facilities=facilities,jobs=jobs,employed=round(.93*jobs),
         farmJobs=round(jobs*(.53 if rural else .02)),pupilDemand=ceil(pop*.16),
         clinicDemand=ceil(pop*.012),passengerTrips=ceil(pop*(.65 if rural else 1.35)),
         consumption=round(pop*(.78 if rural else 1.12),2),waterM3Day=round(pop*(.12 if rural else .17),2),
         powerKw=ceil(pop*(.41 if rural else .79)),publicServiceDemand=ceil(pop/80),
         buildings=units['residentialBuildings']+sum(v for k,v in facilities.items() if k not in ['park','busStop','metro']))
    return row

def outline(x,y,area,angle,env,seed,large):
    # Development follows a transport axis and the local valley. Older
    # frontage pulls one lobe outward. Normalise only after making the ring.
    stretch=1.04+min(.4,env['slopeDeg']/45)+.09*sin(seed)
    pts=[]
    for k in range(24 if large else 9):
        t=k*2*pi/(24 if large else 9)
        r=1+.13*sin(3*t+seed)+.09*cos(5*t+seed/2)+.07*cos(t)
        u,v=r*stretch*cos(t),r*sin(t)/stretch
        pts.append((u*cos(angle)-v*sin(angle),u*sin(angle)+v*cos(angle)))
    scale=sqrt(area/Polygon(pts).area)
    return Polygon([(x+u*scale,y+v*scale) for u,v in pts])

def populate(city,districts,surface,geometry):
    code=city['id']
    rng=np.random.default_rng(15000+city['ordinal'])
    groups=[1,city['satelliteCount'],city['townCount'],city['villageCount'],max(len(districts)*2,ceil(city['hamlet']/290)),max(len(districts),ceil(city['dispersed']/450))]
    result=[]
    existing=[]
    center=np.array(city['center'])
    county=geometry[code]
    region=[geometry[q['id']] for q in districts]
    for b in region:g.prepare(b)
    # Stable addresses: spatial node IDs are not electoral identifiers.
    indices=[0]*len(districts)
    for kind,count in zip(KINDS,groups):
        if not count:continue
        shares=apportion(city[kind],(rng.uniform(.45,1.75,count)**1.65).tolist(),1)
        weights=[b.area**.7*(.18 if i==0 and kind in KINDS[3:] else 1) for i,b in enumerate(region)]
        quotas=apportion(count,weights,1 if count>=len(region) else 0)
        owners=[i for i,num in enumerate(quotas) for _ in range(num)]
        for j,pop in enumerate(shares):
            density=city['mainDensity'] if kind=='main' else round(rng.uniform(*{
                'satellite':(2100,3900),'town':(1400,3000),'village':(820,1650),
                'hamlet':(650,1200),'dispersed':(510,950)}[kind]))
            area=pop/density
            owner=owners[j]
            attempts=0
            while True:
                attempts+=1
                if attempts%150==0 and kind in KINDS[2:]:owner=int(rng.integers(len(region)))
                if attempts>5000:raise RuntimeError((code,kind,j,area,owner))
                if kind=='main':
                    x,y=center;owner=0
                elif kind=='satellite':
                    theta=rng.uniform(0,2*pi)
                    x,y=center+rng.uniform(10,30)*np.array([cos(theta),sin(theta)])
                    owner=next((i for i,b in enumerate(region) if g.contains_xy(b,x,y)),None)
                    if owner is None:continue
                else:
                    x0,y0,x1,y1=region[owner].bounds
                    x,y=rng.uniform([x0,y0],[x1,y1])
                    if not g.contains_xy(region[owner],x,y):continue
                x,y=round(float(x),6),round(float(y),6)
                site=Point(x,y)
                env=surface.sample(x,y)
                if env['landform']=='内陆水域' or env['elevationM']>2600:continue
                if kind!='main' and attempts<30 and (env['slopeDeg']>18 or env['waterDistanceKm']>40):continue
                angle=city['axis']+rng.uniform(-.4,.4)
                poly=outline(x,y,area,angle,env,j+attempts,kind in KINDS[:3])
                if not region[owner].contains(poly):continue
                if any((u-x)**2+(v-y)**2<(r+sqrt(area)*1.4)**2 and poly.intersects(other) for u,v,r,other in existing):continue
                break
            existing.append((x,y,sqrt(area)*1.6,poly))
            district=districts[owner]
            indices[owner]+=1
            key=f'{code}/{kind}/{j+1:04}'
            label=city['name'] if kind=='main' else district['name']+{
                'satellite':'卫星城','town':['集镇','工贸镇','山居镇','农贸镇','车站镇'][j%5],
                'village':['新村','田园村','农庄村','河湾村'][j%4],
                'hamlet':'农庄','dispersed':'散居组'}[kind]+str(indices[owner])
            row=dict(id=key,name=label,districtId=district['id'],cityId=code,kind=kind,
                     center=[x,y],population=pop,density=density,areaKm2=area,
                     elevationM=env['elevationM'],soil=env['soil'],crop=env['crop'])
            geometry[key]=poly
            result.append(service(row,env))
    return result
