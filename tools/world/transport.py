from environment import *
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree
from shapely.ops import substring

def length(path):
    return sum(hypot(x-u,y-v) for (x,y),(u,v) in zip(path,path[1:]))

def infrastructure_counts(track,grid,surface,nearest,lakes):
    """Estimate river/lake crossings and steep sections for a surface route."""
    line=LineString(track)
    bridges=sum(line.crosses(LineString([q[:2] for q in r['path']])) for r in surface.streams)+int(lakes.intersects(line))
    topo=[grid[k] for k in np.atleast_1d(nearest.query(track)[1])]
    tunnels=sum(p['slopeDeg']>=19 and (i==0 or topo[i-1]['slopeDeg']<19) for i,p in enumerate(topo))
    return bridges,tunnels,topo

def fillet(chain,country):
    """Round each corner between two short tangent sections. Preserve both endpoints."""
    pts=[chain[0]]
    for p in chain[1:]:
        if tuple(p)!=tuple(pts[-1]):pts.append(p)
    out=[pts[0]]
    for a,b,c in zip(pts,pts[1:],pts[2:]):
        x,y=b
        u,v=a[0]-x,a[1]-y
        h,k=c[0]-x,c[1]-y
        if abs(u*k-v*h)<1e-9 and u*h+v*k<0:continue
        d=min(1.3,.36*hypot(u,v),.36*hypot(h,k))
        left,right=d/hypot(u,v),d/hypot(h,k)
        for t in (0,.25,.5,.75,1):
            l,r=(1-t)**2*left,t*t*right
            out.append([round(x+u*l+h*r,7),round(y+v*l+k*r,7)])
    out.append(pts[-1])
    return out if country.covers(LineString(out)) else pts

def mesh(surface,regions):
    points=[]
    ids=list(regions)
    lookup=g.STRtree(list(regions.values()))
    # Sample cell interiors, clipping coastal cells in the land budget.
    for y in range(2,687,4):
        for x in range(2,729,4):
            idsHere=lookup.query(Point(x,y),predicate='within')
            if not len(idsHere):continue
            points.append(dict(x=x,y=y,districtId=ids[idsHere[0]],**surface.sample(x,y)))
    return points

def network(rows,geometry,nodes,surface,grid):
    cities=[q for q in rows if q['tier']=='city']
    capitals=[q for q in cities if q['capital']]
    table={q['id']:q for q in rows+nodes}
    country=surface.country
    g.prepare(country)
    coords={(p['x'],p['y']):i for i,p in enumerate(grid)}
    pts=list(coords)
    nearest=cKDTree(pts)
    origins=[];destinations=[];costs=[]
    lakes=g.union_all([g.affinity.scale(Point(x,y).buffer(1),a,b) for _,x,y,a,b,_ in LAKES])
    for i,(x,y) in enumerate(pts):
        p=grid[i]
        for dx,dy in [(4,0),(4,4),(0,4),(-4,4)]:
            j=coords.get((x+dx,y+dy))
            if j is None:continue
            segment=LineString([pts[i],pts[j]])
            if not country.covers(segment):continue
            q=grid[j]
            grade=abs(p['elevationM']-q['elevationM'])/(segment.length*1000)
            burden=(p['slopeDeg']+q['slopeDeg'])/120+grade*7
            burden+=.45*('石灰岩' in [p['rock'],q['rock']])+.5*('湿地' in [p['habitat'],q['habitat']])
            burden+=2.4*lakes.intersects(segment)+.19*surface.water.intersects(segment)
            origins.append(i);destinations.append(j);costs.append(segment.length*(1+burden))
    graph=csr_matrix((costs,(origins,destinations)),shape=(len(grid),len(grid)))
    cache={}
    def anchor(point):
        for i in nearest.query(point,32)[1]:
            if country.covers(LineString([point,pts[i]])):return i
        raise ValueError(point)
    def path(a,b):
        if hypot(b[0]-a[0],b[1]-a[1])<6 and country.covers(LineString([a,b])):return [a,b]
        i,j=anchor(a),anchor(b)
        if i not in cache:
            if len(cache)>80:cache.clear()
            cache[i]=dijkstra(graph,indices=i,directed=False,return_predecessors=True)[1]
        chain=[]
        while i!=j:
            chain.append(pts[j]);j=cache[i][j]
            if j<0:raise ValueError((a,b))
        chain.append(pts[i])
        raw=[a,*reversed(chain),b]
        # Remove reversal spurs where a settlement lies between two grid points.
        for end in range(2):
            if len(raw)>3 and country.covers(LineString([raw[0],raw[2]])):raw.pop(1)
            raw.reverse()
        return fillet(raw,country)
    routes=[];street=[];seen={}
    def link(mode,a,b,corridor=None):
        key=(mode,*sorted([a,b]))
        if key in seen:return seen[key]
        u,v=table[a]['center'],table[b]['center']
        track=[u,v] if mode=='航空' else path(u,v)
        line=LineString(track)
        bridges,tunnels,topo=infrastructure_counts(track,grid,surface,nearest,lakes)
        air=mode=='航空'
        if air:bridges=tunnels=0
        penalty=sum(p['slopeDeg']/50+.6*(p['rock']=='石灰岩')+.6*(p['habitat']=='湿地') for p in topo)/len(topo)
        cost=1 if air else 1+penalty+(bridges*2+tunnels*6)/line.length
        rid='T%04d'%len(routes)
        item=dict(id=rid,mode=mode,origin=a,destination=b,path=track,km=round(line.length,6),bridges=bridges,
                  tunnels=tunnels,costIndex=round(cost,4),corridor=corridor)
        routes.append(item);seen[key]=rid
        if not air:street.append(line)
        return rid
    corridors=load('source/corridors.json')
    for c in corridors:
        mode='高速铁路' if c['category']=='express' else '普通客运铁路'
        c['segments']=[link(mode,a,b,c['id']) for a,b in zip(c['stops'],c['stops'][1:])]
        c['km']=round(sum(routes[int(k[1:])]['km'] for k in c['segments']),6)
        c['timetableStatus']='legacy-proposal'
    def connect(group,n,mode):
        for a in group:
            closest=sorted(group,key=lambda b:hypot(*np.subtract(a['center'],b['center'])))
            for b in closest[1:n+1]:link(mode,a['id'],b['id'])
    connect(capitals,3,'国家高速公路')
    connect(cities,3,'市际公路')
    connect(capitals,2,'货运铁路')
    for c in cities:
        parent=next(v for v in capitals if v['parentId']==c['parentId'])
        if c!=parent:
            link('州内公路',c['id'],parent['id'])
            if c['population']>=250000:link('货运铁路',c['id'],parent['id'])
    for c in capitals[1:]:link('航空',capitals[0]['id'],c['id'])
    for d in rows:
        if d['tier']=='district' and tuple(table[d['serviceHub']]['center'])!=tuple(table[d['cityId']]['center']):
            link('普通公路',d['cityId'],d['serviceHub'])
    ports=[]
    for c in sorted([c for c in capitals if c['region']=='北部沿海'],key=lambda c:c['center'][0]):
        t=surface.coast.project(Point(c['center']))
        port=dict(id=c['id']+'/port',center=list(surface.coast.interpolate(t).coords[0]),chainage=t,cityId=c['id'])
        ports.append(port)
    for a,b in zip(ports,ports[1:]):
        sea=list(substring(surface.coast,a['chainage'],b['chainage']).coords)
        sea=[sea[0],*[(x,y-10) for x,y in sea],sea[-1]]
        routes.append(dict(id='T%04d'%len(routes),mode='沿海航运',origin=a['id'],destination=b['id'],path=sea,km=round(length(sea),6)))
    for river in surface.streams:
        if river['downstream']!='sea':continue
        track=[p[:2] for p in river['path'][-4:]]
        routes.append(dict(id=river['id']+'/ferry',mode='内河航运',path=track,km=round(length(track),6)))
    # Last-mile roads join real settlement centres to a larger, nearby node.
    # Outlying islands have a ferry rather than a highway through the sea.
    feeder=[]
    districts={q['id']:q for q in rows if q['tier']=='district'}
    anchors={k:[table[d['serviceHub']]] for k,d in districts.items()}
    for q in sorted(nodes,key=lambda n:-n['population']):
        group=anchors[q['districtId']]
        if q is group[0]:continue
        target=min(group,key=lambda t:hypot(*np.subtract(q['center'],t['center'])))
        a,b=q['center'],target['center']
        dx,dy=np.subtract(b,a)
        mid=[round(a[0]+.5*dx+.12*dy,6),round(a[1]+.5*dy-.12*dx,6)]
        track=[a,mid,b]
        mode='城乡客运' if q['population']>=1500 else '乡村道路'
        if not country.covers(LineString(track)):
            if country.covers(LineString([a,b])):track=[a,b]
            else:
                try:track=path(a,b)
                except ValueError:mode='渡轮';track=[a,b]
        if len(track)==3:track=fillet(track,country)
        feeder.append(dict(id='F/'+q['id'],origin=q['id'],destination=target['id'],mode=mode,path=track,km=round(length(track),6)))
        if q['population']>=1000:group.append(q)
    for c in cities:
        # Urban lines are clipped to the actual main footprint.
        outline=geometry[c['id']+'/main/0001']
        for k in range(1+min(6,c['main']//210000)):
            t=c['axis']+k*pi/5
            x,y=c['center']
            seg=LineString([(x+d*cos(t),y+d*sin(t)) for d in (-60,60)]).intersection(outline)
            if seg.geom_type!='LineString':seg=max(seg.geoms,key=lambda s:s.length)
            track=list(seg.coords)
            mode='城市轨道' if k>0 and c['main']>=360000 else '公交'
            bridges,tunnels,topo=infrastructure_counts(track,grid,surface,nearest,lakes)
            penalty=sum(p['slopeDeg']/50+.6*(p['rock']=='石灰岩')+.6*(p['habitat']=='湿地') for p in topo)/len(topo)
            cost=1+penalty+(bridges*2+tunnels*6)/seg.length
            routes.append(dict(id=c['id']+f'/urban/{k}',mode=mode,cityId=c['id'],km=round(seg.length,6),
                               path=track,bridges=bridges,tunnels=tunnels,costIndex=round(cost,4)))
    return dict(version=VERSION,status='candidate',frame=FRAME,corridors=corridors,ports=ports,
                routes=routes,feederFile='rural-links.json'),feeder,g.MultiLineString(street)
