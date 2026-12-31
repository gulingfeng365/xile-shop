// CITY_NATIONAL=1 XILE_LEGACY_UNDERPASS_PUBLIC_ROOT=/absolute/captured-old-world node --test tools/city2d-legacy-native-underpass.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
assert.equal(process.env.CITY_NATIONAL,'1');assert.ok(process.env.XILE_LEGACY_UNDERPASS_PUBLIC_ROOT);
const root=resolve(process.env.XILE_LEGACY_UNDERPASS_PUBLIC_ROOT),path=n=>resolve(root,'site',n),sig=b=>createHash('sha256').update(b).digest('hex');
const m=JSON.parse(readFileSync(new URL('../development/world63-legacy-native-underpass-packed-patch.json',import.meta.url),'utf8'));
for(const [p,h]of Object.entries(m.publicLegacyDependencies))assert.equal(sig(readFileSync(resolve(root,p))),h,'exact older public static source '+p);
assert.equal(sig(readFileSync(path('city2d-boulevard.js'))),m.currentLegacyBoulevard,'exact R1094 older official common-clock boulevard');
const apply=(name,anchors)=>{
 const variant=m.variants.find(v=>v.n===name),old=readFileSync(path(name),'utf8');assert.equal(sig(old),variant.before,'exact current old packed member '+name);
 let next=old;for(const [a,b]of anchors){assert.equal(next.split(a).length,2);next=next.replace(a,()=>b);}
 assert.equal(sig(next),variant.after);
 let reverse=next;for(const [a,b]of [...anchors].reverse()){assert.equal(reverse.split(b).length,2);reverse=reverse.replace(b,()=>a);}
 assert.equal(reverse,old);return {old,next};
};
const tf=apply('city2d-traffic.js',m.legacyTraffic),af=apply('city2d-ambient-motion.js',m.legacyAmbient),host=apply('city2d.js',m.legacyHost);
assert.ok(host.next.includes('wideBlocks,world63OwnerPlay?world:undefined));'),'only real original physical lead receives actual world');
const local=async n=>import(pathToFileURL(path(n)).href);
const link=async(s,n)=>import('data:text/javascript;base64,'+Buffer.from(s.replace(/from '(\.\/[^']+)'/g,(_m,p)=>"from '"+new URL(p,pathToFileURL(path(n))).href+"'")).toString('base64'));
const oldT=await link(tf.old,'city2d-traffic.js'),newT=await link(tf.next,'city2d-traffic.js');
const {createAmbientMotion:oldMotion}=await link(af.old,'city2d-ambient-motion.js'),{createAmbientMotion:newMotion}=await link(af.next,'city2d-ambient-motion.js');
const {region,simulate}=await local('city2d-region.js'),{expand}=await local('city2d-roam.js'),{streetTop,streetInset,streetRow}=await local('city2d-grid.js');
const {crossing,instruction}=await local('city2d-junction.js'),{clearDriveHull,sweptDriveGround}=await local('city2d-drive-ground.js');
const {roadVehicleFootprint,replayRoadLevel,ordinaryApproachGuard,createRoadClearance,junctionTraffic,stationaryRoadOverlap}=oldT;
const world=expand(region(simulate(0)),0,()=>{}),row=11583,columns=[9405,9429,9456];
const tile=(i,j=row)=>world.at(i*840+420,streetTop(j)+streetInset(j)+280),fp=v=>({...roadVehicleFootprint(v),route:v.route,level:replayRoadLevel(world,v),kind:v.bus?'bus':'car'});
const localTiles=i=>[tile(i,row-1),tile(i),tile(i,row+1)];
for(const i of columns)test('actual older native underpass '+i+' restores the same legal original vertical ID through all three blocks',t=>{
 const tiles=localTiles(i),middle=tiles[1],wide=new Set(tiles.filter(q=>q.fourLane).map(q=>q.key));
 assert.ok(middle.network?.tunnel&&middle.network.spine&&tiles[0].network.spine.number===middle.network.spine.number&&tiles[2].network.spine.number===middle.network.spine.number);
 const prev=new Map(),trips=new Map();let count=0,oldCount=0,max=0;
 for(let ms=-8000;ms<=16000;ms+=50){
  const curr=new Map();oldCount+=oldT.flows(middle,ms,null,wide,world).filter(v=>v.axis===1).length;
  for(const q of tiles)for(const v of newT.flows(q,ms,null,wide,world)){
   if(v.axis!==1)continue;assert.ok(!curr.has(v.route),'one original physical nominal identity');curr.set(v.route,v);
   const b=fp(v);if(q===middle){count++;assert.equal(v.underpassSlot,true);assert.ok(clearDriveHull(world,[b.halfLength,b.halfWidth],v.x,v.y,v.angle),'actual full native hull must pass');}
   const p=prev.get(v.route);if(p){const step=Math.hypot(v.x-p.x,v.y-p.y);max=Math.max(max,step);assert.ok((v.y-p.y)*v.d>=-.001&&step<=30);assert.equal(v.x,p.x,'same exact physical lane at both seams');assert.equal(v.shape,p.shape);assert.deepEqual(v.owner,p.owner);assert.equal(v.d,p.d);}
   const rs=trips.get(v.route)||new Set();rs.add(streetRow(v.y));trips.set(v.route,rs);
  }
  prev.clear();for(const [k,v]of curr)prev.set(k,v);
 }
 assert.equal(oldCount,0);assert.ok(count>400);
 const complete=[...trips].filter(([,rs])=>rs.size===3).map(([id])=>id);
 assert.ok(complete.some(id=>id.endsWith('/1'))&&complete.some(id=>id.endsWith('/-1')));
 t.diagnostic(JSON.stringify({oldMiddle:oldCount,newMiddle:count,complete,max}));
});
for(const i of columns)test('actual old underpass '+i+' cold reload and upper/lower overlap retain original layer-specific collisions',t=>{
 const middle=tile(i),adj=[tile(i,row-1),tile(i,row+1)],wide=new Set([middle,...adj].filter(q=>q.fourLane).map(q=>q.key));
 for(const d of [-1,1]){
  let pair=null;for(let ms=0;ms<=10000&&!pair;ms+=40){const nom=newT.flows(middle,ms,null,wide,world),b=nom.find(v=>v.axis===1&&v.d===d&&fp(v).level==='underpass'&&clearDriveHull(world,[fp(v).halfLength,fp(v).halfWidth],v.x,v.y,v.angle));
   if(!b)continue;const above=nom.find(v=>v.axis===0&&stationaryRoadOverlap(fp(v),{...fp(b),level:'surface'}));if(above)pair={above,below:b,ms};
  }
  assert.ok(pair,'actual simultaneous projected overlap at a genuine original phase');
  const {above,below,ms}=pair,a=fp(above),b=fp(below);assert.equal(a.level,'surface');assert.equal(b.level,'underpass');assert.equal(stationaryRoadOverlap(a,b),false);
  for(let reload=0;reload<2;reload++){
   const out=newMotion()([above,below],ms,{world,footprint:fp,isVisible:()=>true});
   assert.deepEqual(out.map(v=>[v.route,v.x,v.y]).sort(),[above,below].map(v=>[v.route,v.x,v.y]).sort());
  }
  const other=[16000,32000,48000,64000,80000,96000].flatMap(offset=>newT.flows(middle,ms+offset,null,wide,world))
   .find(v=>v.axis===1&&v.d===d&&v.route!==below.route&&fp(v).level==='underpass'&&stationaryRoadOverlap(fp(v),b));
  assert.ok(other,'genuine different original lower-layer lane occupant');
  const out=newMotion()([above,below],ms,{world,footprint:fp,isVisible:()=>true,solid:[fp(other)]});
  assert.ok(!out.some(v=>v.route===below.route)&&out.some(v=>v.route===above.route));
  t.diagnostic(JSON.stringify({d,ms,above:above.route,below:below.route,blockedBy:other.route}));
 }
});
test('no invented second road through tram/nonspine or unavailable/wrong original middle or adjoining spine, and adjacent legacy rows remain exact',()=>{
 for(const i of columns){
  const middle=tile(i),adj=[tile(i,row-1),tile(i,row+1)],wide=new Set([middle,...adj].filter(q=>q.fourLane).map(q=>q.key));
  for(let ms=0;ms<8000;ms+=200){
   const wrong={at:(x,y)=>y<middle.y?tile(i===9405?9429:9405,row-1):world.at(x,y)};
   const stale={at:(x,y)=>streetRow(y)===row?tile(i+1):world.at(x,y)};
   for(const fake of [wrong,stale,{at:()=>null},undefined])assert.ok(newT.flows(middle,ms,null,wide,fake).every(v=>v.axis===0));
   for(const q of adj)assert.deepEqual(newT.flows(q,ms,null,wide,world),oldT.flows(q,ms,null,wide,world));
  }
 }
 const tram=tile(9405,11596),segment=tile(9406);assert.ok(tram.avenue.tram&&segment.avenue&&!segment.network?.spine);
 for(let ms=0;ms<8000;ms+=200){
  assert.ok(newT.flows(tram,ms,null,null,world).every(v=>v.axis===0)&&newT.flows(segment,ms,null,null,world).every(v=>v.axis===0));
  assert.deepEqual(newT.flows(tram,ms,null,null,world),oldT.flows(tram,ms,null,null,world));
  assert.deepEqual(newT.flows(segment,ms,null,null,world),oldT.flows(segment,ms,null,null,world));
 }
});
for(const i of columns)test('actual older native underpass '+i+' full queue body physically clears both original portals in both directions, not just a nominal route',t=>{
 const middle=tile(i),five=[tile(i,row-2),...localTiles(i),tile(i,row+2)],wide=new Set(five.filter(q=>q.fourLane).map(q=>q.key));
 const visible=v=>v.x>=middle.x&&v.x<middle.x+840&&v.y>=five[0].y&&v.y<=five.at(-1).y+720;
 const ground=(a,b,q)=>sweptDriveGround({...a,heading:a.angle},{...b,heading:b.angle},(x,y,h)=>{const t=world.at(x,y);return t&&!t.place?.bend&&!t.avenue&&!t.network?.tunnel&&!t.lake&&clearDriveHull(world,[q.halfLength,q.halfWidth],x,y,h)});
 function physical(T,Motion,strict){
  const mq=junctionTraffic(),clear=createRoadClearance(),move=Motion(),history=new Map(),trips=new Map();let movements=0,max=0;
  for(let ms=0;ms<=25000;ms+=50){
   const rules=new Map(five.map(t=>{const n=crossing(t);return[t,n&&{node:n,...instruction(n,ms*50,[],[],ms)}]}).filter(([,v])=>v));
   const nominal=five.flatMap(q=>T.flows(q,ms,null,wide,world));
   const out=move(clear(mq(nominal,rules,ms,world,visible),[],ms,fp,null,world),ms,{world,footprint:fp,canAdvance:ordinaryApproachGuard(rules),isVisible:visible,resumeGround:ground});
   if(strict)assert.equal(new Set(out.map(v=>v.route)).size,out.length);
   const vertical=out.filter(q=>q.axis===1&&q.route.startsWith('v'+i+'/'));
   if(strict)for(let a=0;a<vertical.length;a++)for(let b=a+1;b<vertical.length;b++)assert.equal(stationaryRoadOverlap({...fp(vertical[a]),level:'surface'},{...fp(vertical[b]),level:'surface'}),false,'same old lower road may not interpenetrate during either portal handoff');
   for(const v of vertical){
    const p=history.get(v.route);if(p&&p.ms===ms-50){const step=Math.hypot(v.x-p.x,v.y-p.y);max=Math.max(max,step);if(step>.001)movements++;if(strict)assert.ok((v.y-p.y)*v.d>=-.001&&step<=245*.05+.001);}
    if(strict&&streetRow(v.y)===row)assert.ok(clearDriveHull(world,[fp(v).halfLength,fp(v).halfWidth],v.x,v.y,v.angle));
    const rs=trips.get(v.route)||new Set();rs.add(streetRow(v.y));trips.set(v.route,rs);history.set(v.route,{x:v.x,y:v.y,ms});
   }
  }
  return {movements,max,full:[...trips].filter(([,rs])=>[row-1,row,row+1].every(r=>rs.has(r))).map(([id])=>id)};
 }
 const prior=physical(oldT,oldMotion,false),next=physical(newT,newMotion,true);
 assert.ok(next.movements>100&&next.full.some(id=>id.endsWith('/1'))&&next.full.some(id=>id.endsWith('/-1')));
 t.diagnostic(JSON.stringify({prior,next}));
});
