import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
process.env.CITY_NATIONAL='1';
const root=process.env.NATIONAL_FOOT_MAP_ROOT??new URL('../../../site/',import.meta.url).pathname;
const get=name=>import(new URL(name,'file://'+(root.endsWith('/')?root:root+'/')).href);
const {expand}=await get('city2d-roam.js'),{region,simulate}=await get('city2d-region.js'),
 {blocker}=await get('city2d-geometry.js'),streets=await get('city2d-streets.js'),guide=await get(process.env.FOOT_GUIDE_MODULE??'city2d-journey-guide.js'),
 {roadVehicleFootprint,pedestrianVehicleBlocked,occupiedLanding}=await get('city2d-traffic.js'),{nextProvenWalkingChunk}=await get('city2d-traffic-clock.js');
const map=expand(region(simulate(0)),0,()=>{}),foot=[7894656,8351499],door={x:7895350,y:8350028},target={x:7888570,y:8368274},
 walk=(x,y)=>!blocker('street',x,y,map,true),road=(x,y)=>streets.pedestrianRoadPlace(map.at(x,y),x,y),
 ground=(x,y,u,v)=>{const n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)/2));for(let i=1;i<=n;i++)if(!walk(x+(u-x)*i/n,y+(v-y)*i/n))return false;return true};
const full=fs.readFileSync(process.env.FOOT_SURVEY_SOURCE??new URL('./actual-composed-slices.js',import.meta.url),'utf8');
const start=fs.readFileSync(process.env.FOOT_START_SOURCE??new URL('./actual-composed-slices.js',import.meta.url),'utf8');
const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);return s.slice(i,j<0?s.length:j)};
const code=cut(start,'function startFootSegment','function updateBridgeApproach');
const ctx=vm.createContext({findFootPath:guide.findFootPath,performance});vm.runInContext(cut(full,'function* surveyBoardingWalk','function* surveyBusWalks'),ctx);
const opts={width:map.w,passable:walk,roadway:(x,y)=>road(x,y)==='road'?1:road(x,y)==='zebra'?.18:0,walkCost:(x,y)=>streets.pedestrianWalkingPenalty(map.at(x,y),x,y)};
const g=ctx.surveyBoardingWalk(door,target,opts);let r;do{r=g.next()}while(!r.done);const original=r.value;
const body=(x,y,shape='v-bean',angle=Math.PI)=>({...roadVehicleFootprint({x,y,angle,shape,...(shape==='bus'?{bus:true,mode:'公交'}:{})}),level:'surface'});
const car=body(foot[0],8351524); // synthetic ordinary car, current actual horizontal lane center; not a claim about a live driver
const exit=[7894656,8351466];
function fixture(bodies,{role='scope',liveRole=role,station='大学路东·东里东行',liveStation=station,walkers=[],validProof=true}={}){
 const p={...structuredClone(original),cursor:45},point={...target,exactBusPoint:true,walkingProof:p},t={...target,name:station,mode:'步行',station:{name:station,point}};
 if(!validProof)t.walkingProof=structuredClone(p);
 const c=vm.createContext({world:map,x:foot[0],y:foot[1],world63OwnerPlay:true,pedestrianRoadFramePending:false,watching:false,walkable:walk,roadBodies:bodies,roadWalkers:walkers,outerCrossings:[],
 pedestrianVehicleBlocked,occupiedLanding,nextProvenWalkingChunk,performance,UI_PATH_SLICE_MS:14,footCrossingWait:guide.createVerifiedCrossingWait?.()??{reset(){}},
 footEscapeQueue:guide.createProgressFootQueue(),footEscapeContext:()=>({owner:t,scene:map,from:[c.x,c.y],target:t}),
 autoTrip:{state:'approach',scope:role,leg:{from:liveStation}},society:{visualReturnScope:()=>liveRole,sessionRejected:()=>false},silverRightSurvey:{relevant:()=>false},waypoint:t,nav:'',path:[],curbEgressPath:null,refresh:()=>{},stopWatching:()=>{},...guide,...streets});
 c.route=(tx,ty,opts)=>guide.findFootPath([c.x,c.y],[tx,ty],{width:map.w,...opts});
 vm.runInContext(code,c);
 return {c,p,t,point,run:()=>c.startFootSegment(t),move(path){for(const [x,y] of path){assert.ok(ground(c.x,c.y,x,y));assert.ok(!pedestrianVehicleBlocked(c.roadBodies.concat(c.roadWalkers),c.x,c.y,x,y));c.x=x;c.y=y}path.length=0}};
}
const plain=r=>r==null?null:JSON.parse(JSON.stringify(r));
function safePath(a,path,bodies=[]){let u=a;for(const v of path){assert.ok(ground(...u,...v));assert.ok(!pedestrianVehicleBlocked(bodies,...u,...v));u=v}return u}
test('witnessed actual approach proof, foot on marked zebra and same connected pavement',()=>{
 assert.equal(original.points.length,523);assert.ok(Math.abs(original.distance-25040.558718802182)<1e-6);
 assert.deepEqual(original.points[44],[7894656,8351472]);assert.deepEqual(original.points[45],[7894656,8351520]);assert.equal(road(...foot),'zebra');
 assert.equal(road(...exit),null);assert.ok(ground(...foot,...exit));assert.ok(!occupiedLanding([car],...foot));assert.ok(pedestrianVehicleBlocked([car],...foot,...original.points[45]));
});
test('actual full bus approach cannot continue through blocked forward proof, retreats only onto safe pavement and resumes same proof after car clears',()=>{
 const f=fixture([car]),out=f.run();assert.deepEqual(plain(out),[exit]);assert.equal(f.c.curbEgressPath,out);assert.equal(f.point.walkingProof,f.p);assert.equal(f.p.cursor,45);assert.equal(f.c.autoTrip.state,'approach');
 f.move(out);assert.deepEqual([f.c.x,f.c.y],exit);
 const still=f.run();if(still){safePath(exit,still,[car]);assert.ok(still.every(p=>!occupiedLanding([car],...p)))}
 f.c.roadBodies=[];const recovered=f.run();assert.ok(recovered?.length);safePath(exit,recovered);assert.equal(f.point.walkingProof,f.p);assert.equal(f.c.autoTrip.leg.from,f.t.name);assert.notDeepEqual(plain(recovered),[exit]);assert.ok(recovered.some(p=>p[1]>=original.points[45][1]));f.move(recovered);assert.ok(f.c.y>=original.points[45][1]);console.log({retreat:exit,clearedForward:[f.c.x,f.c.y]});
});
test('clear approach retains original forward path, never retreats when not blocked',()=>{
 const f=fixture([]),p=f.run();assert.ok(p?.length>1);assert.deepEqual(plain(p[0]),original.points[45]);safePath(foot,p);assert.equal(f.point.walkingProof,f.p)
});
test('wrong role, changed station or different proof cannot authorize a safe retreat',()=>{
 for(const o of [{liveRole:'changed'},{liveStation:'wrong'},{validProof:false}]){const f=fixture([car],o),p=f.run();assert.notDeepEqual(plain(p),[exit]);if(p)safePath(foot,p,[car])}
});
test('retreat physically occupied by other walkers is not forced',()=>{
 const walkers=[-20,0,20].map(dx=>({x:foot[0]+dx,y:8351476,c:1,s:0,halfLength:8.25,halfWidth:8.25,level:'surface',kind:'pedestrian'}));
 assert.ok(pedestrianVehicleBlocked(walkers,...foot,...exit));const f=fixture([car],{walkers}),p=f.run();assert.notDeepEqual(plain(p),[exit]);if(p)safePath(foot,p,[car,...walkers])
});
