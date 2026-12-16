"""Validate the archived export, independently of the live simulation."""
from collections import Counter,defaultdict
from math import ceil,isclose,dist
from shapely.geometry import shape
from ledger import registry,COUNTS
from settlements import *
from land import TARGETS
from environment import Surface

def close(a,b,epsilon=1e-5):
    assert abs(a-b)<epsilon,(a,b)

def indexed(rows):
    items={q['id']:q for q in rows}
    assert len(items)==len(rows)
    return items

def shapes(file):
    data=load(file+'.geojson')
    assert data['localFrame']==FRAME and data['version']==VERSION
    result={}
    for k,f in indexed(data['features']).items():
        geom=shape(f['geometry'])
        assert geom.is_valid and geom.area>0,(k,g.is_valid_reason(geom))
        close(geom.area,f['properties']['areaKm2'])
        result[k]=geom
    return result

def verify():
    assert __debug__,'Run without -O'
    rules=load('city-scale-rules.json')
    assert (rules['unitsPerKm'],rules['clockRate'],rules['areaKm2'],rules['population'])==(24000,50,350000,25000000)
    assert rules['targetsKm2']==TARGETS and sum(TARGETS.values())==350000
    assert registry()==load('territories.json')
    r=indexed(load('regions.json'))
    n=indexed(load('settlements.json'))
    assert list(r)==[q['id'] for q in registry()]
    for q in registry():assert q.items()<=r[q['id']].items()
    for key in ['population','population-structure','land-use','city-layout']:
        source=indexed(load(key+'.json'))
        assert set(source)=={k for k,v in r.items() if key!='city-layout' or v['tier']=='city'}
        for i,q in source.items():assert all(r[i][k]==a for k,a in q.items())
    assert Counter(q['tier'] for q in r.values())=={'state':12,'city':63,'district':296,'federal':1}
    p={**shapes('national-boundary'),**shapes('administrative-boundaries')}
    country=p['YD']
    assert set(r)==set(p)
    assert np.allclose(country.bounds,[0,0,729,687],atol=1e-5),country.bounds
    close(country.area,350000)
    close(r['YD']['density'],71.4286,.00005)
    for k,v in TARGETS.items():close(r['YD']['landKm2'][k],v)
    assert r['YD']['population']==25000000
    cities=[q for q in r.values() if q['tier']=='city']
    assert len(list((OUT/'cities').glob('*.json')))==63
    assert [q['population'] for q in cities]==[v*10000 for pops,*_ in REGIONS for v in pops]
    assert [sum(level(q['population'])==i for q in cities) for i in range(6)]==[1,3,8,15,24,12]
    grouped=defaultdict(list)
    for q in [*r.values(),*n.values()]:grouped[q.get('districtId',q.get('parentId'))].append(q)
    footprints=shapes('settlement-footprints')
    assert set(footprints)==set(n)
    tree=g.STRtree(list(footprints.values()))
    pairs=tree.query(list(footprints.values()),predicate='intersects')
    assert (pairs[0]==pairs[1]).all(),pairs[:,pairs[0]!=pairs[1]][:,:5]
    counts=Counter(q['kind'] for q in n.values())
    assert counts['main']==63 and counts['town']+counts['satellite']==1500 and counts['village']==12000
    for k,q in n.items():
        geo=footprints[k]
        assert p[q['districtId']].covers(geo) and geo.contains(Point(q['center'])),k
        assert r[q['districtId']]['parentId']==q['cityId']
        close(q['population']/q['density'],geo.area)
        close(q['areaKm2'],geo.area)
        assert q['population']>0 and q['capacity']>=q['population']
        assert q['requiredUnits']==ceil(q['population']/q['household']/q['occupancy'])<=q['housingUnits']
        assert q['housingUnits']==sum(h*(1 if i==0 else q['floors'][i]*q['perFloor'][i]) for i,h in enumerate(q['homes']))
        assert q['capacity']==int(q['housingUnits']*q['household']*q['occupancy'])
        if q['kind']=='satellite':assert 10<=dist(q['center'],r[q['cityId']]['center'])<=30
    for k,q in r.items():
        sub=grouped[k]
        close(p[k].area,q['areaKm2'])
        if 'center' in q:assert p[k].covers(Point(q['center']))
        for key in COUNTS:close(q[key],sum(v[key] for v in sub))
        assert q['population']==q['urban']+q['rural']
        assert q['urban']==sum(q[t] for t in KINDS[:3]) and q['rural']==sum(q[t] for t in KINDS[3:])
        for t in KINDS:
            close(q[t],sum((v['population'] if v['kind']==t else 0) if 'kind' in v else v[t] for v in sub))
            close(q['builtKm2'][t],sum((v['areaKm2'] if v['kind']==t else 0) if 'kind' in v else v['builtKm2'][t] for v in sub))
        close(sum(q['landKm2'].values()),q['areaKm2'])
        close(sum(q['constructionKm2'].values()),q['landKm2']['construction'])
        close(sum(q['builtKm2'].values()),q['constructionKm2']['settled'])
        assert min(q['landKm2'].values())>=0
        assert min(q['constructionKm2'].values())>0
        assert q['landKm2']['agriculture']>0
        assert q['schoolSeats']>=q['pupilDemand'] and q['clinicVisitsDay']>=q['clinicDemand']
        if q['tier']!='district':
            union=g.union_all([p[v['id']] for v in sub])
            close(sum(v['areaKm2'] for v in sub),union.area)
            close(p[k].symmetric_difference(union).area,0)
            for key in TARGETS:close(sum(v['landKm2'][key] for v in sub),q['landKm2'][key])
        if q['tier']=='city':
            title,_,a,b,c,d,e,f=LEVELS[level(q['population'])]
            assert q['grade']==title and a<=q['urbanRate']*100<=b and c<=q['main']/q['urban']*100<=d and e<=q['mainDensity']<=f
            close(q['main']/q['mainDensity'],q['builtKm2']['main'])
            file=load('cities/'+k+'.json')
            assert file['city']==q and file['districts']==sub and shape(file['boundary']).equals(p[k])
            assert sum(file['storeys'].values())==q['residentialBuildings']
            assert len(file['settlements'])==q['settlementCount']
            for row in file['settlements']:
                assert row==[n[row[0]][name] for name in file['settlementColumns']]
    print('District budgets, population and footprints OK',counts,flush=True)
    check_land(p,r,grouped,footprints)
    check_transport(country,r,n)
    check_environment(country,p)
    sites=indexed(load('landmarks.json'))
    for q in sites.values():close(p[q['districtId']].distance(Point(q['center'])),0)
    tiles=load('spatial-index.json')
    assert {i for t in tiles for i in t.get('settlements',[])}==set(n)
    assert {i for t in tiles for i in t.get('landmarks',[])}==set(sites)
    assert {i for t in tiles for i in t.get('terrain',[])}==set(range(len(load('terrain.json'))))
    print(len(sites),'sites,',len(tiles),'tiles OK')
    print('PASS',VERSION,'350000 km²',r['YD']['population'],'residents',r['YD']['housingUnits'],'units',r['YD']['buildings'],'buildings')

def check_land(p,r,grouped,footprints):
    masks={}
    totals=defaultdict(Counter)
    seen=set()
    for k,x,y,alloc in load('land-cells.json'):
        if k not in masks:
            masks[k]=p[k].difference(g.union_all([footprints[v['id']] for v in grouped[k]]))
            totals[k]['construction']=r[k]['constructionKm2']['settled']
        assert (k,x,y) not in seen and x%4==y%4==0
        seen.add((k,x,y))
        cell=g.box(x,y,x+4,y+4).intersection(masks[k])
        cut=alloc.pop('splitX',None)
        if cut is not None:close(cell.intersection(g.box(x,y,cut,y+4)).area,next(iter(alloc.values())))
        assert len(alloc)==1+(cut is not None) and set(alloc)<=TARGETS.keys() and min(alloc.values())>=0
        close(sum(alloc.values()),cell.area)
        totals[k].update(alloc)
    assert len(masks)==296
    for k,amounts in totals.items():
        for key in TARGETS:close(amounts[key],r[k]['landKm2'][key])
    print(len(seen),'exclusive cells OK',flush=True)

def check_transport(country,r,n):
    t=load('transport-network.json')
    routes=indexed(t['routes'])
    f=indexed(load('rural-links.json'))
    table={**r,**n,**indexed(t['ports'])}
    g.prepare(country)
    for q in [*routes.values(),*f.values()]:
        path=q['path']
        length=sum(dist(a,b) for a,b in zip(path,path[1:]))
        close(q['km'],length,1e-6)
        assert length>0
        if 'origin' in q:
            assert path[0]==table[q['origin']]['center'] and path[-1]==table[q['destination']]['center'],q['id']
        if q['mode'] not in ['内河航运','沿海航运','航空','渡轮']:assert country.covers(LineString(path)),q['id']
    assert len(t['corridors'])==16
    for c in t['corridors']:close(c['km'],sum(routes[k]['km'] for k in c['segments']))
    assert set(n)=={q['origin'] for q in f.values()}|{q['serviceHub'] for q in r.values() if q['tier']=='district'}
    print(len(routes),'routes',len(f),'feeders OK',flush=True)

def check_environment(country,p):
    surface=Surface(country)
    streams=indexed(load('hydrology.json')['rivers'])
    for t in streams.values():
        path=t['path']
        assert all(a[2]>b[2] for a,b in zip(path,path[1:]))
        if t['downstream']=='sea':close(country.boundary.distance(Point(path[-1][:2])),0)
        else:assert path[-1] in streams[t['downstream']]['path']
    mesh=load('terrain.json')
    heights={}
    for q in mesh:
        x,y=q['x'],q['y']
        assert p[q['districtId']].covers(Point(x,y)) and (x,y) not in heights
        expected=surface.sample(x,y)
        assert all(q[k]==v for k,v in expected.items())
        if q['crop']=='茶园梯田':assert q['rainMm']>=760 and q['slopeDeg']>=9
        if q['landform']=='冰川积雪':assert q['meanC']<0
        if q['landform']=='荒漠':assert q['rainMm']<=270
        heights[x,y]=q['elevationM']
    delta=max(abs(z-heights.get((x+dx,y+dy),z)) for (x,y),z in heights.items() for dx,dy in [(4,0),(0,4)])
    print(len(mesh),'samples, maximum elevation difference in 4 km',delta)
    assert delta<2200
if __name__=='__main__':verify()
