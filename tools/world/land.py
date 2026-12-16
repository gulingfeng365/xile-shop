from environment import *
from collections import defaultdict

TARGETS={'agriculture':140000,'forest':98000,'grassShrub':35000,'bare':28000,'waterWetland':17500,'construction':21000,'other':10500}

def parcels(rows,geometry,surface,grid,roads,groups):
    # A parcel key is a district intersected with one 4 km cell minus the
    # occupied settlement polygons. Split the final cell of each national quota.
    remaining=dict(TARGETS)
    candidates={}
    masks={}
    assigned=defaultdict(dict)
    stations={(p['x'],p['y']):p for p in grid}
    index=g.STRtree(list(roads.geoms))
    districts=[q for q in rows if q['tier']=='district']
    for d in districts:
        code=d['id']
        poly=geometry[code]
        homes=g.union_all([geometry[n['id']] for n in groups[code]])
        free=poly.difference(homes)
        masks[code]=free
        remaining['construction']-=homes.area
        key=d['landKm2']={k:0. for k in TARGETS}
        key['construction']=homes.area
        x,y,x1,y1=poly.bounds
        for u in range(int(x//4)*4,int(x1)+1,4):
            for v in range(int(y//4)*4,int(y1)+1,4):
                piece=g.box(u,v,u+4,v+4).intersection(free)
                if piece.area<1e-10:continue
                pt=piece.representative_point()
                env=stations.get((u+2,v+2)) or surface.sample(pt.x,pt.y)
                elevation,slope,rain,water=[env[k] for k in ['elevationM','slopeDeg','rainMm','waterDistanceKm']]
                road=roads.geoms[index.nearest(pt)].distance(pt)
                access=pt.distance(Point(d['center']))
                soil=env['soil']
                climate=env['meanC']
                scores=dict(waterWetland=water+max(0,slope-5)*.25+max(0,elevation-350)*.04,
                   construction=road+.07*access+slope/6+elevation/450,
                   bare=-elevation/95-slope/5-max(0,470-rain)/11,
                   forest=-rain/190-slope/6-abs(sin(pt.y/52))+max(0,climate-13)*.6,
                   agriculture=slope*1.7+water*.31+road*.1+max(0,470-rain)*.2+max(0,8-climate)*5,
                   grassShrub=rain/300+abs(slope-8)/8+cos(pt.x/44))
                if env['landform']=='内陆水域':scores['waterWetland']=-100
                # Avoid unnaturally flat priority ties on river centre lines.
                candidates[code,u,v]=[piece,scores]
    lookup={d['id']:d for d in districts}
    def record(k,kind,area,cut=None):
        assigned[k][kind]=area
        if cut is not None:assigned[k]['splitX']=cut
        lookup[k[0]]['landKm2'][kind]+=area
        remaining[kind]-=area
    # A single nationwide sort used to exhaust the quota in the lowlands.
    # Reserve local infrastructure near every district hub and viable farm
    # and woodland plots before sharing the remaining national quotas.
    local=defaultdict(list)
    for k in candidates:local[k[0]].append(k)
    for kind in ['construction','agriculture','forest']:
        for code,pieces in local.items():
            eligible=[k for k in pieces if k in candidates and candidates[k][0].area>=1 and candidates[k][1]['waterWetland']>=0]
            def priority(k):
                parcel,scores=candidates[k]
                return scores[kind]+(.19*parcel.area if kind=='construction' else 0)
            chosen=min(eligible,key=priority)
            record(chosen,kind,candidates.pop(chosen)[0].area)
    for kind in ['waterWetland','construction','bare','agriculture','forest','grassShrub','other']:
        for k in sorted(candidates,key=lambda k:candidates[k][1].get(kind,0)):
            piece=candidates[k][0]
            need=remaining[kind]
            if kind!='other' and need<=1e-8:break
            if piece.area<=need+1e-8 or kind=='other':
                record(k,kind,piece.area)
                del candidates[k]
            else:
                x,y,u,v=piece.bounds
                lo,hi=x,u
                for _ in range(55):
                    mid=(lo+hi)/2
                    if piece.intersection(g.box(x-1,y-1,mid,v+1)).area>need:hi=mid
                    else:lo=mid
                left=piece.intersection(g.box(x-1,y-1,mid,v+1))
                record(k,kind,left.area,mid)
                candidates[k][0]=piece.difference(left)
    assert not candidates and max(map(abs,remaining.values()))<1e-5,remaining
    table('land-cells.json',[[k[0],k[1],k[2],items] for k,items in sorted(assigned.items())])
    for d in districts:
        e=d['environment']
        free=max(0,d['landKm2']['construction']-sum(d['builtKm2'].values()))
        factory=free*(.45 if d['industry'] in ['工业','能源','制造','矿业','船舶'] else .29)
        d['constructionKm2']=dict(settled=sum(d['builtKm2'].values()),industry=factory,transport=free*.39,
                                  expansion=free*.61-factory)
        d['economy']=dict(hazard=min(1,round(.28*(e['waterDistanceKm']<3)+e['slopeDeg']/61+.24*(e['rock']=='石灰岩'),3)),
             costIndex=round(1+e['slopeDeg']*.023+.32*(e['rock']=='石灰岩')+.18*(e['waterDistanceKm']<3),3),
             farmOutput=round(d['landKm2']['agriculture']*(.45+min(e['rainMm']/1000,1))*max(.2,1-e['slopeDeg']/42),2),
             energyPotential=round((d['landKm2']['bare']*.55+d['landKm2']['waterWetland']*.18+free*.4)*(1+e['elevationM']/4500),2),
             landValue=round(d['medianRent']*(1+d['density']/1200)/(1+e['slopeDeg']/24),2),
             visitorCapacity=round(.07*d['population']+5*d['landKm2']['forest']+8*d['landKm2']['waterWetland']),
             extractableIndex=round((1+d['landKm2']['bare']*.01)/(1+e['slopeDeg']/25),3))
    for tier in ['city','state','federal']:
        for q in rows:
            if q['tier']!=tier:continue
            for field in ['landKm2','constructionKm2']:
                q[field]={k:sum(r[field][k] for r in groups[q['id']]) for k in groups[q['id']][0][field]}
