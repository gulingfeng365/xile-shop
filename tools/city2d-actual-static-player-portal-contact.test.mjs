import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {expand} from '../site/city2d-roam.js';
import {region,simulate} from '../site/city2d-region.js';
import {streetX,streetY} from '../site/city2d-rebuild-block.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {openDistrict} from '../site/city2d-rebuild-district.js';
import {combineRebuildDistricts,measuredTile} from '../site/city2d-rebuild-world.js';
import {streetRow} from '../site/city2d-grid.js';
import {rail,express} from '../site/city2d-corridors.js';
import {arterialHalf} from '../site/city2d-network.js';
import {flows,replayRoadLevel,roadVehicleFootprint,junctionTraffic,createRoadClearance,ordinaryApproachGuard,stationaryRoadOverlap} from '../site/city2d-traffic.js';
import {clearDriveHull,sweptDriveGround} from '../site/city2d-drive-ground.js';
import {isSpecialStreetShape} from '../site/city2d-npc-street-mobility.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
const bytes=process.env.XILE_ACTUAL_YX_DISTRICT?await readFile(process.env.XILE_ACTUAL_YX_DISTRICT):null;
if(bytes)assert.equal(createHash('sha256').update(bytes).digest('hex'),'8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4');
const native=nativeProjection({isLegacy:()=>false}).streets(expand(region(simulate(0)),0,()=>{})),area=bytes?combineRebuildDistricts([openDistrict(JSON.parse(bytes))]):null,ground=area?streetGround(area,native):null,cache=new Map();
const world=Object.assign(Object.create(native),{at(x,y){const i=Math.floor(x/840),j=streetRow(y),k=i+','+j;if(!cache.has(k)){const q=ground.lookup(i,j);cache.set(k,q.changed?measuredTile(ground,area,i,j):q.tile)}return cache.get(k)}});
const host=await readFile(new URL('../site/city2d.js',import.meta.url),'utf8'),start=host.indexOf('function portalRoadPeers('),stop=host.indexOf('function carContactAt(',start);
assert.ok(start>=0&&stop>start);
assert.match(host,/const controlledRoadBody=car\?driverBody\(\):null;/);
assert.match(host,/const portalTrafficSolid=world63OwnerPlay&&controlledRoadBody&&[^\n]+portalTrafficSolidProjector\(world,controlledRoadBody\):null;/);
assert.match(host,/const obstacles=\[car\?controlledRoadBody:/);
assert.match(host,/keepRoadClear\(scheduled,closureFrame\.solid,ambientTime,localRoadBody,forcedStop,world,berths,portalTrafficSolid\)/);
assert.match(host,/contactStop:forcedStop,projectSolid:portalTrafficSolid,/);
assert.equal(host.match(/own-civil-portal-solid-v1/g)?.length,4,'both existing import styles version traffic and ambient together');
const makeProject=Function('rail','express','arterialHalf','isSpecialStreetShape',host.slice(start,stop)+';return portalTrafficSolidProjector')(rail,express,arterialHalf,isSpecialStreetShape);
const fp=v=>({...roadVehicleFootprint(v),level:replayRoadLevel(world,v),kind:v.bus?'bus':'car',route:v.route});
const driver=(x,y,angle)=>fp({x,y,angle,style:'sedan'});
const resumeGround=(from,to,b)=>sweptDriveGround({...from,heading:from.angle},{...to,heading:to.angle},(x,y,a)=>{const t=world.at(x,y);return t&&!t.place?.bend&&!t.avenue&&!t.network?.tunnel&&!t.lake&&clearDriveHull(world,[b.halfLength,b.halfWidth],x,y,a)});
function tileAt(i){const t=world.at(streetX(i),streetY(11583));assert.equal(t.avenue.road,'文昌快速路');assert.ok(t.network.tunnel&&t.network.spine&&!t.rebuild);return t}
function actual(i,ms,key){const tile=tileAt(i),v=flows(tile,ms,null,null,world).find(q=>q.route===key);assert.ok(v&&!v.bus&&!v.special&&!v.npcOwned&&!isSpecialStreetShape(v.shape));return {tile,v,b:fp(v)}}
function projector(player){const p=makeProject(world,player);assert.equal(typeof p,'function');return p}
function solver(tile,clearFactory=createRoadClearance,moveFactory=createAmbientMotion){
 const view={left:tile.x-1000,right:tile.x+1200,top:tile.y-1000,bottom:tile.y+1500},rules=new Map(),queue=junctionTraffic(),keep=clearFactory(),move=moveFactory();
 return (ms,solid,projectSolid=null,one=null)=>{
  const nominal=flows(tile,ms,null,null,world).filter(v=>!one||v.route===one),guarded=keep(queue(nominal,rules,ms,world,()=>true),solid,ms,fp,null,world,[],projectSolid);
  return move(guarded,ms,{world,footprint:fp,solid,viewport:view,isVisible:()=>true,canAdvance:ordinaryApproachGuard(rules),resumeGround,projectSolid});
 }
}
const shapeContact=(v,player)=>stationaryRoadOverlap({...fp(v),level:player.level},player);
const legal=b=>assert.ok(clearDriveHull(world,[b.halfLength,b.halfWidth],b.x,b.y,Math.atan2(b.s,b.c)),'original actual dry hull');
const cold=[
 [9405,0,'v9405/11583/1'],[9405,8760,'v9405/11585/-1'],
 [9429,0,'v9429/11583/1'],[9429,800,'v9429/11583/-1'],
 [9456,19800,'v9456/11578/1'],[9456,4800,'v9456/11584/-1']
];
for(const [i,ms,key] of cold)test('real cold lower ordinary car waits outside currently stationary civil driver '+key,{skip:!bytes},()=>{
 const {tile,v,b}=actual(i,ms,key),player=driver(v.x,v.y+v.d*(43+b.halfLength-4),v.angle);
 legal(player);assert.notEqual(player.level,b.level);const serial=JSON.stringify(player);
 const old=solver(tile)(ms,[player]).find(q=>q.route===key);assert.ok(old&&shapeContact(old,player),'original R1050 cold query incorrectly interpenetrates same actual road');
 const candidate=solver(tile)(ms,[player],projector(player)).find(q=>q.route===key);
 assert.ok(candidate,'legal provisional vehicle still has its original route');assert.equal(shapeContact(candidate,player),false);assert.ok((player.y-candidate.y)*v.d-b.halfLength-player.halfLength>=32,'original full bumper reserve retained');legal(fp(candidate));assert.equal(JSON.stringify(player),serial);
 const clone={...player},unrelated=solver(tile)(ms,[clone],projector(player)).find(q=>q.route===key);assert.deepEqual(unrelated,old,'only exact original controlled driver object receives projection');
});
const warm=[
 [9405,2380,'v9405/11583/1'],[9405,11260,'v9405/11585/-1'],
 [9429,2380,'v9429/11583/1'],[9429,3340,'v9429/11583/-1'],
 [9456,22380,'v9456/11578/1'],[9456,7340,'v9456/11584/-1']
];
for(const [i,ms,key] of warm)test('real warm ordinary car does not enter same stationary vehicle, resumes after clearance '+key,{skip:!bytes},t=>{
 const {tile,v,b}=actual(i,ms,key),player=driver(v.x,v.y+v.d*(43+b.halfLength-4),v.angle);legal(player);assert.notEqual(player.level,b.level);
 const old=solver(tile),next=solver(tile),p=projector(player);let priorOld=null,oldRed=0,oldSeen=0,newSeen=0,last=null,stop=null,firstResume=null;
 for(let tm=ms-1200;tm<=ms+300;tm+=40){
  const a=old(tm,[player]).find(q=>q.route===key),n=next(tm,[player],p).find(q=>q.route===key);
  if(a){const touching=shapeContact(a,player);if(priorOld&&!priorOld.touching&&touching&&fp(a).level!==player.level)oldRed++;priorOld={touching};oldSeen++;}
  if(n){assert.equal(shapeContact(n,player),false,'no actual full-body penetration');if(last){assert.ok((n.y-last.y)*v.d>=-.001,'no reverse to fake clearance');assert.ok(Math.hypot(n.x-last.x,n.y-last.y)<30,'bounded genuine movement');}last=n;newSeen++;}
 }
 assert.ok(oldRed>0&&oldSeen>=2);assert.ok(newSeen>=oldSeen-1&&last,'do not hide existing visible traffic');stop=last;
 for(let tm=ms+340;tm<=ms+1800;tm+=40){const n=next(tm,[],null).find(q=>q.route===key);if(n&&((n.y-stop.y)*v.d>2)){firstResume??=tm;assert.ok((n.y-stop.y)*v.d>=0);}}
 assert.ok(firstResume,'the same original body must resume after the stationary civil driver leaves');
 t.diagnostic(JSON.stringify({i,key,oldSeen,oldRed,newSeen,resume:firstResume}));
});
const V=[[9405,3800,'a11583/9/2/-1',1],[9405,0,'a11583/8/2/1',-1],[9429,3960,'a11583/33/2/-1',1],[9429,11880,'a11583/29/2/1',-1],[9456,3920,'a11583/60/2/-1',1],[9456,0,'a11583/59/2/1',-1]];
const H=[[9405,2800,'v9405/11583/1',1],[9405,160,'v9405/11583/1',-1],[9429,1120,'v9429/11583/-1',1],[9429,160,'v9429/11583/1',-1],[9456,5120,'v9456/11584/-1',1],[9456,7720,'v9456/11584/-1',-1]];
for(const [type,rows] of [['verticalDriver',V],['horizontalDriver',H]])for(const [i,ms,key,d] of rows)test('actual different layer civil stationary player does not move an unrelated legal road body '+type+'/'+i+'/'+d,{skip:!bytes},()=>{
 const {tile,v,b}=actual(i,ms,key),h=type==='verticalDriver'?d*Math.PI/2:d>0?0:Math.PI;
 const player=driver(type==='verticalDriver'?tile.x+420-d*36:v.x-d*(43+b.halfWidth-3),type==='verticalDriver'?tile.y+rail.mid-d*(express.half+2):tile.y+rail.mid+d*express.lanes.at(-1),h);legal(player);
 const none=solver(tile)(ms,[]).find(q=>q.route===key),old=solver(tile)(ms,[player]).find(q=>q.route===key);
 assert.ok(none&&old&&Math.hypot(none.x-old.x,none.y-old.y)>30,'R1050 physically unrelated cold road actor is falsely moved');
 const next=solver(tile)(ms,[player],projector(player)).find(q=>q.route===key);assert.deepEqual(next,none,'exact current actor pose and metadata, not a replacement');
});
test('stationary projector does not alter nonordinary actor or another vehicle reference',{skip:!bytes},()=>{
 const {v,b}=actual(9405,0,'v9405/11583/1'),player=driver(v.x,v.y+(43+b.halfLength-4),v.angle),p=projector(player);
 assert.equal(p({...v,bus:true},b,player),player);assert.equal(p({...v,special:true},b,player),player);assert.equal(p({...v,npcOwned:true},b,player),player);const clone={...player};assert.equal(p(v,b,clone),clone);
 const away=driver(streetX(9405),streetY(11582),0);assert.equal(makeProject(world,away),null);
});

test('no current civil portal solid retains exact original complete frame traces',{skip:!bytes},t=>{
 const scenes=[[tileAt(9405),805,'f72bc87343c1d8b4b100e59b0f4998afe7f1fa00acbfa78413396fe855e8143e'],[tileAt(9429),805,'99e1843bf964d306d015d92ed496ec12e72aab30b77a8140e931a6db77965d4d'],[tileAt(9456),805,'132878ae0de02d1231900713403781aff8ba177e81270bcf9b068bfaf1afd944'],[world.at(streetX(9404),streetY(11559)),483,'cf3b582820e039400cfff09912aa3690bf1106c73b34cdfcae140adedc65ffe5']];
 for(const [tile,expected,digest] of scenes){const run=solver(tile),hash=createHash('sha256');let total=0;for(let ms=0;ms<=16000;ms+=100){const out=run(ms,[],null);hash.update(JSON.stringify(out)+'\\n');total+=out.length}assert.equal(total,expected);assert.equal(hash.digest('hex'),digest);t.diagnostic(JSON.stringify({tile:[tile.x,tile.y],total,originalFrameFields:digest}));}
});
