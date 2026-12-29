// Local isolated Workerd fixture only. No deploy or official authority.
globalThis.process??={env:{}};globalThis.process.env.CITY_NATIONAL='1';
const {region,simulate,width,originY}=await import('../../site/city2d-region.js'),{expand}=await import('../../site/city2d-roam.js'),{createAnonymousCurrentStreetGeometry,formalPopSceneAuthority}=await import('./world63-pop-formal-local-scene.mjs'),{createCurrentAnonymousStreetReader,anonymousCurrentStreetAuthority:A}=await import('./world63-current-anonymous-street-reader.mjs'),{sampleAnonymousCurrentStreetPlan}=await import('../../site/city2d-anonymous-current-street-overlay.js');
let map;
export default {async fetch(request,env){
 if(request.headers.get('x-isolated-qa')!=='fixture')return new Response('unauthorized',{status:403});
 map??=expand(region(simulate(0)),0,()=>{});
 const path=new URL(request.url).pathname,parity=path.startsWith('/parity'),mode=path.endsWith('live')?'live-v1':'historical-v1',worldMs=mode==='live-v1'?(parity?1805061031409:1805046631409):1805065807469,scope={district:'YD-XL-XLC-YX',epochId:'national-initial-world.formal.v2',epochAt:1802479753842,worldVersion:6644,worldMs,topologyRevision:1};
 const i=9403,j=11569,observer={room:'street',city:0,position:[i*width+420,originY(j)+220]},visibleTiles=[];
 for(const [u,v] of [[0,0],[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]]){const tile=map.at((i+u)*width+420,originY(j+v)+220);if(tile&&!visibleTiles.some(t=>t.key===tile.key))visibleTiles.push(tile)}
 const geometry=createAnonymousCurrentStreetGeometry({map,observer,scope,visibleTiles,samplingPolicy:parity?'surveyed-parity-v2':'public-only-v1'},formalPopSceneAuthority),start=Date.now(),r=await createCurrentAnonymousStreetReader({archive:env.ARCHIVE,input:env.INPUT,enabled:()=>true}).read({scope,observer,geometry,mode},A);
 const p=r.plans[0],q=p&&sampleAnonymousCurrentStreetPlan(p,r,worldMs),q2=p&&sampleAnonymousCurrentStreetPlan(p,r,worldMs+19000);
 return Response.json({available:r.available,reason:r.reason,sequence:r.sealSequence,plans:r.plans.length,population:r.modelPopulation,districtPopulation:r.districtPopulation,policy:r.samplingPolicy,lanes:r.lanesRead,checked:r.ordinalsChecked,routeAttempts:r.routeAttempts,destination:p?.destination.name,routePoints:p?.pathPoints.length,moves:q&&q2&&(q.x!==q2.x||q.y!==q2.y),frozen:q&&q2&&q.x===q2.x&&q.y===q2.y,formalWrites:r.formalWrites,elapsed:Date.now()-start});
}};
