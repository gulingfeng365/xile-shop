"""Derived spatial index and site candidates, independent of production NPCs."""
from geography import *
from shapely.geometry import shape
from collections import defaultdict

def atlas():
    districts=[r for r in load('regions.json') if r['tier']=='district']
    city={r['id']:r for r in load('city-layout.json')}
    grid=load('terrain.json')
    areas={r['id']:shape(r['geometry']) for r in load('administrative-boundaries.geojson')['features']}
    hydro=load('hydrology.json')
    nation=shape(load('national-boundary.geojson')['features'][0]['geometry'])
    coast=max(nation.geoms,key=lambda a:a.area).exterior
    island=min(nation.geoms,key=lambda a:a.area).representative_point()
    mouths=[q['path'][-1][:2] for q in hydro['rivers'] if q['downstream']=='sea']
    sites=[]
    samples=defaultdict(list)
    for row in grid:samples[row['districtId']].append(row)
    for q in districts:
        k=q['id']
        env=q['environment']
        group=samples[k]
        def locate(category,node,kind):
            sites.append(dict(id=k+'/'+category,districtId=k,kind=kind,center=[node['x'],node['y']],layer=category))
        if not group:continue
        farm=min(group,key=lambda a:a['slopeDeg']+a['waterDistanceKm']/5+max(0,450-a['rainMm'])/10)
        energy=max(group,key=lambda a:a['elevationM']-a['waterDistanceKm']*4)
        wild=max(group,key=lambda a:a['slopeDeg']+hypot(*np.subtract(q['center'],[a['x'],a['y']]))/7)
        locate('rural',farm,{'水田':'水田灌渠与养殖塘','茶园梯田':'山地茶园及制茶工坊','牧场':'牧场和饲草仓','葡萄园':'葡萄种植与乡村集市','果园':'果园及农产品冷库'}.get(farm['crop'],farm['crop']+'农庄、粮仓与温室'))
        locate('energy',energy,'地热供暖站' if energy['rock']=='玄武岩' else '小型水电站' if energy['waterDistanceKm']<2 and energy['slopeDeg']>4 else '光伏电站' if energy['rainMm']<500 else '山脊风电场' if energy['elevationM']>700 else '生物质能源站')
        locate('habitat',wild,'高山积雪保护区' if wild['elevationM']>2800 else wild['habitat']+'生态廊道')
        # These candidate sites overlay the land budget. A parcel permit is
        # still required before any facility consumes expansion reserves.
        if env['resource'] in ['铁矿','石灰石','镁矿','石材','岩盐']:locate('resource',dict(zip(['x','y'],q['center'])),env['resource']+'资源勘查区')
        if q['main']:
            c=city[q['cityId']]
            locate('industry',dict(zip(['x','y'],c['center'])),c['industry']+'产业园')
    for z,(x,y,a,b,rock,types) in enumerate(load('geology.json')['zones']):
        group=[v for v in grid if v['rock']==rock and ((v['x']-x)/a)**2+((v['y']-y)/b)**2<=1]
        for j,kind in enumerate(types.split()):
            eligible=group
            if kind in ['冰川','高山积雪','冰蚀谷','冰斗']:eligible=[v for v in group if v['meanC']<=0]
            if kind in ['荒漠','沙丘','戈壁','半荒漠']:eligible=[v for v in group if v['rainMm']<350]
            if rock=='石灰岩':eligible=[v for v in group if v['rainMm']>650]
            if not eligible:continue
            node=min(eligible,key=lambda v:hypot(v['x']-x-.5*a*sin(j*2.4),v['y']-y-.5*b*cos(j*2.4)))
            center=[node['x'],node['y']]
            if kind in ['海岸沙丘','沙滩','海湾','潟湖','海蚀崖','半岛','滩涂']:
                center=list(coast.interpolate(coast.project(Point(center))).coords[0])
            if kind=='海岛':center=list(island.coords[0])
            if kind in ['火山口湖','盐湖']:center=next(v[1:3] for v in hydro['lakes'] if v[-1]==kind)
            if kind=='河口三角洲':center=min(mouths,key=lambda pt:hypot(pt[0]-x,pt[1]-y))
            if kind in ['湿地','沼泽','泥炭地']:
                near=min(group,key=lambda v:v['waterDistanceKm']+v['slopeDeg']*.3+hypot(v['x']-center[0],v['y']-center[1])*.05)
                center=[near['x'],near['y']]
            point=Point(center)
            owner=min(districts,key=lambda d:areas[d['id']].distance(point))['id']
            sites.append(dict(id=f'Z{z}/{j}',districtId=owner,kind=kind,center=center,layer='geomorphology',zone=z))
    table('landmarks.json',sites)
    # Index tile addresses are fixed and bounded. Use full silhouettes and
    # lines, not only anchors, for spatial discovery of crossing features.
    layers=dict(areas=areas,settlements={q['id']:shape(q['geometry']) for q in load('settlement-footprints.geojson')['features']},
        terrain={i:Point(q['x'],q['y']) for i,q in enumerate(grid)},
        roads={q['id']:LineString(q['path']) for q in load('transport-network.json')['routes']+load('rural-links.json')},
        water={q['id']:LineString([v[:2] for v in q['path']]) for q in load('hydrology.json')['rivers']},
        landmarks={q['id']:Point(q['center']) for q in sites})
    index=defaultdict(dict)
    for name,records in layers.items():
        tree=g.STRtree(list(records.values()))
        keys=list(records)
        for i in range(46):
            for j in range(43):
                ids=sorted(keys[k] for k in tree.query(g.box(16*i,16*j,16*i+16,16*j+16),predicate='intersects'))
                if ids:index[f'{i}/{j}'][name]=ids
    table('spatial-index.json',[dict(tile=k,**v) for k,v in sorted(index.items())])
    print(len(sites),'site suggestions,',len(index),'indexed tiles')
if __name__=='__main__':atlas()
