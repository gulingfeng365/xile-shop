"""Build a proposed national dataset. No production credentials or database."""
from ledger import *
from land import parcels,TARGETS
from transport import mesh,network
from collections import Counter

def take(q,fields):
    return {k:q[k] for k in fields.split()}

def emit(rows,p,s,n,grid,t,f):
    cities=[r for r in rows if r['tier']=='city']
    districts=[r for r in rows if r['tier']=='district']
    meta=dict(version=VERSION,status='candidate',frame=FRAME)
    rules=dict(areaKm2=350000,population=25000000,unitsPerKm=24000,clockRate=50,
        density=71.4286,widthKm=729,heightKm=687,widthUnits=17496000,heightUnits=16488000,cellKm=4,
        targetsKm2=TARGETS,axes=['east','south'],origin='NW bounding box',
        gradeColumns='name minPopulation10k urbanMinPct urbanMaxPct coreMinPct coreMaxPct minDensity maxDensity'.split(),
        grades=LEVELS,distancesKm=dict(satellite=[10,30],cluster=[30,60],adjacent=[50,100],remote=[110,160],regional=[110,250]))
    write('city-scale-rules.json',dict(**meta,**rules,areaStatus='approved'))
    write('national-boundary.geojson',collection([feature('YD',p['YD'])]))
    write('administrative-boundaries.geojson',collection([feature(q['id'],p[q['id']],**take(q,'tier parentId name')) for q in rows[1:]]))
    # Compact geometry with local metric coordinates.
    with (OUT/'settlement-footprints.geojson').open('w') as out:
        out.write(json.dumps(collection([]))[:-2]+'\n')
        for i,q in enumerate(n):
            if i:out.write(',\n')
            out.write(json.dumps(feature(q['id'],p[q['id']],districtId=q['districtId']),separators=(',',':')))
        out.write(']}\n')
    table('territories.json',registry())
    table('population.json',[take(q,'id parentId tier name population areaKm2 density') for q in rows])
    table('population-structure.json',[take(q,'id population urban urbanRate rural '+' '.join(KINDS)) for q in rows])
    table('city-layout.json',[take(q,'id parentId name center axis grade population main mainShare mainDensity areaKm2 builtKm2 industry') for q in cities])
    table('settlements.json',n)
    table('terrain.json',grid)
    for layer,fields in [('geology','rock landform'),('climate','meanC rainMm'),('ecosystems','habitat soil crop'),('natural-resources','resource')]:
        write(layer+'.json',dict(**meta,zones=ZONES if layer=='geology' else None,
           districts={q['id']:take(q['environment'],fields) for q in districts}))
    write('hydrology.json',dict(**meta,rivers=s.streams,lakes=LAKES))
    table('land-use.json',[take(q,'id areaKm2 landKm2 constructionKm2') for q in rows])
    lines=[LineString(r['path']) for r in t['routes']]
    index=g.STRtree(lines)
    for q in rows:
        if q['tier'] not in ('district','city'):continue
        shape=p[q['id']]
        q['routeIds']=[t['routes'][i]['id'] for i in sorted(index.query(shape,predicate='intersects'))
                       if t['routes'][i]['mode']!='航空' or q['id'] in (t['routes'][i]['origin'],t['routes'][i]['destination'])]
        q['rivers']=[r['id'] for r,b in zip(s.streams,s.water.geoms) if b.intersects(shape)]
        q['zones']=[i for i,z in enumerate(ZONES) if g.affinity.scale(Point(z[:2]).buffer(1),*z[2:4]).intersects(shape)]
    table('regions.json',rows)
    table('rural-links.json',f)
    write('transport-network.json',t)
    fields='id name districtId kind center population density areaKm2 household occupancy housingUnits capacity homes perFloor floors buildings'.split()
    for c in cities:
        cid=c['id']
        subs=[d for d in districts if d['cityId']==cid]
        here=[v for v in n if v['cityId']==cid]
        heights=Counter()
        for v in here:
            for h,count in zip(v['floors'],v['homes']):heights[h]+=count
        data=dict(**meta,city=c,boundary=mapping(p[cid]),districts=subs,storeys=dict(sorted(heights.items())),
            expansion=dict(reserveKm2=c['constructionKm2']['expansion'],vacantCapacity=c['capacity']-c['population'],
                           firstDistrict=max(subs,key=lambda d:d['constructionKm2']['expansion']/d['economy']['costIndex'])['id']),
            settlementColumns=fields,settlements=[[v[k] for k in fields] for v in here])
        path=OUT/'cities'/f'{cid}.json'
        path.parent.mkdir(exist_ok=True)
        path.write_text(json.dumps(data,ensure_ascii=False,allow_nan=False,separators=(',',':')).replace('],["YD-','],\n["YD-')+'\n')
    print(rows[0]['population'],rows[0]['landKm2'],flush=True)

def build():
    r,p,s,n=survey()
    groups=aggregate(r,n)
    grid=mesh(s,{q['id']:p[q['id']] for q in r if q['tier']=='district'})
    t,f,b=network(r,p,n,s,grid)
    parcels(r,p,s,grid,b,groups)
    emit(r,p,s,n,grid,t,f)
    from atlas import atlas
    atlas()
if __name__=='__main__':build()
