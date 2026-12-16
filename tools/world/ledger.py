from settlements import *
from environment import Surface,LAKES,ZONES
from collections import defaultdict
import subprocess

def registry():
    raw=subprocess.check_output(['node','--input-type=module','-e',
        "import {territories} from './site/city2d-territories.js';console.log(JSON.stringify(territories))"],cwd=ROOT)
    return json.loads(raw)

def survey():
    rows=registry()
    states=[r for r in rows if r['tier']=='state']
    cities=[r for r in rows if r['tier']=='city']
    districts=[r for r in rows if r['tier']=='district']
    assert (len(states),len(cities),len(districts))==(12,63,296)
    country=border()
    geometry={'YD':country}
    surface=Surface(country)
    for n,(s,province,pattern) in enumerate(zip(states,divide(country,[r[1][0] for r in REGIONS]),REGIONS)):
        code=s['id']
        geometry[code]=province
        pops,seats,region,industries=pattern
        members=[c for c in cities if c['parentId']==code]
        assert len(members)==len(pops)==len(seats)==len(industries.split())
        s.update(center=seats[0],region=region)
        for j,(c,b,ind) in enumerate(zip(members,divide(province,seats),industries.split())):
            cid=c['id']
            geometry[cid]=b
            sub=[d for d in districts if d['parentId']==cid]
            ordinal=cities.index(c)
            bearing=np.subtract(seats[j or 1],seats[0])
            c.update(center=seats[j],industry=ind,capital=not j,region=region,population=pops[j]*10000,
                     ordinal=ordinal,axis=round(float(np.arctan2(bearing[1],bearing[0])),6))
            structure(c,surface)
            centers=district_centers(b,seats[j],len(sub),ordinal,c['main']/c['mainDensity'])
            for d,seed,part in zip(sub,centers,divide(b,centers)):
                geometry[d['id']]=part
                d.update(center=seed,industry=ind,stateId=code,cityId=cid,environment=surface.sample(*seed))
    for q in rows:q['areaKm2']=geometry[q['id']].area
    for field,n,total in [('townCount','town',1500-sum(c['satelliteCount'] for c in cities)),('villageCount','village',12000)]:
        for c,count in zip(cities,apportion(total,[c[n]**.62 for c in cities],5)):
            c[field]=count
    nodes=[]
    for c in cities:
        sub=[d for d in districts if d['parentId']==c['id']]
        print(c['name'],flush=True)
        nodes.extend(populate(c,sub,surface,geometry))
    return rows,geometry,surface,nodes

COUNTS=['population','housingUnits','jobs','employed','residentialBuildings','buildings','farmJobs','capacity',
        'pupilDemand','clinicDemand','passengerTrips','waterM3Day','consumption','powerKw','publicServiceDemand']
def aggregate(rows,nodes):
    groups=defaultdict(list)
    for n in nodes:groups[n['districtId']].append(n)
    for q in rows:groups[q['parentId']].append(q)
    for tier in ['district','city','state','federal']:
        for q in rows:
            if q['tier']!=tier:continue
            subs=groups[q['id']]
            for k in COUNTS:q[k]=round(sum(r[k] for r in subs),4)
            q['facilities']={k:sum(r['facilities'][k] for r in subs) for k in subs[0]['facilities']}
            for k in KINDS:
                q[k]=sum((r['population'] if r['kind']==k else 0) if tier=='district' else r[k] for r in subs)
            q['urban']=sum(q[k] for k in KINDS[:3])
            q['rural']=q['population']-q['urban']
            q['urbanRate']=q['urban']/q['population']
            q['density']=q['population']/q['areaKm2']
            q['builtKm2']={k:sum((r['areaKm2'] if r['kind']==k else 0) if tier=='district' else r['builtKm2'][k] for r in subs) for k in KINDS}
            q['settlementCount']=len(subs) if tier=='district' else sum(r['settlementCount'] for r in subs)
            q['buildingsByType']=[sum((r['homes'] if tier=='district' else r['buildingsByType'])[i] for r in subs) for i in range(3)]
            # A district can host education & health services for small villages.
            if tier=='district':
                q['medianRent']=round(290+q['urbanRate']*490+min(q['density']*.24,750))
                q['serviceHub']=max(subs,key=lambda r:r['population'])['id']
                q['sharedSchools']=max(0,ceil(q['pupilDemand']/850)-q['facilities']['school'])
                q['sharedClinics']=max(0,ceil(q['clinicDemand']/60)-q['facilities']['clinic'])
            else:
                for k in ['sharedSchools','sharedClinics']:q[k]=sum(r[k] for r in subs)
            q['schoolSeats']=(q['sharedSchools']+q['facilities']['school'])*850
            q['clinicVisitsDay']=(q['sharedClinics']+q['facilities']['clinic'])*60
    return groups
