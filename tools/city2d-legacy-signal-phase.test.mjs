import test from 'node:test';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
assert.equal(process.env.CITY_NATIONAL,'1','actual national geometry');
assert.ok(process.env.XILE_LEGACY_SIGNAL_PHASE_PUBLIC_ROOT,'require captured exact old native public assets');
const captured=resolve(process.env.XILE_LEGACY_SIGNAL_PHASE_PUBLIC_ROOT),root=resolve(captured,'site'),local=n=>import(pathToFileURL(resolve(root,n)).href);
const manifest=JSON.parse(readFileSync(new URL('../development/world63-legacy-signal-phase-packed-patch.json',import.meta.url),'utf8')),sig=b=>createHash('sha256').update(b).digest('hex');
for(const [file,hash]of Object.entries(manifest.publicLegacyDependencies))assert.equal(sig(readFileSync(resolve(captured,file))),hash,'actual old public '+file);
function patch(s,pairs){let z=s;for(const [a,b]of pairs){assert.equal(z.split(a).length,2);z=z.replace(a,()=>b);}
 let inv=z;for(const [a,b]of [...pairs].reverse()){assert.equal(inv.split(b).length,2);inv=inv.replace(b,()=>a);}assert.equal(inv,s);return z;
}
const inverse=ps=>ps.map(([a,b])=>[b,a]).reverse();
const primary=manifest.rootHost,all=[primary,...manifest.alternateHosts,manifest.variants[0]],capturedHost=readFileSync(resolve(root,'city2d.js'),'utf8'),current=all.find(v=>v.before===sig(capturedHost));
assert.ok(current,'current actual old host exact supported independent release order');
let baseHost=capturedHost;
for(const name of [...current.patches].reverse())baseHost=patch(baseHost,inverse(manifest.otherHostPatches[name]));
assert.equal(sig(baseHost),primary.before);
const patchedBase=patch(baseHost,manifest.legacyHost);assert.equal(sig(patchedBase),primary.after);
let old,candidate;
for(const item of all){
 let src=baseHost,already=patchedBase;
 for(const name of item.patches){src=patch(src,manifest.otherHostPatches[name]);already=patch(already,manifest.otherHostPatches[name]);}
 assert.equal(sig(src),item.before);assert.equal(sig(already),item.after);assert.equal(patch(src,manifest.legacyHost),already);
 if(item.patches.length===3){old=src;candidate=already;
  let alternative=baseHost,afterAlternative=patchedBase;
  for(const name of [...item.patches].reverse()){alternative=patch(alternative,manifest.otherHostPatches[name]);afterAlternative=patch(afterAlternative,manifest.otherHostPatches[name]);}
  assert.equal(alternative,src);assert.equal(afterAlternative,already);
 }
}
const ambient=manifest.ambientForValidation,capturedAmbient=readFileSync(resolve(root,'city2d-ambient-motion.js'),'utf8');
let oldAmbient,newAmbient;if(sig(capturedAmbient)===ambient.before){oldAmbient=capturedAmbient;newAmbient=patch(oldAmbient,ambient.pairs);}
else{assert.equal(sig(capturedAmbient),ambient.after);newAmbient=capturedAmbient;oldAmbient=patch(newAmbient,inverse(ambient.pairs));}
assert.equal(sig(oldAmbient),ambient.before);assert.equal(sig(newAmbient),ambient.after);
const link=async(s,n)=>import('data:text/javascript;base64,'+Buffer.from(s.replace(/from '(\.\/[^']+)'/g,(_m,p)=>"from '"+new URL(p,pathToFileURL(resolve(root,n))).href+"'")).toString('base64'));
const T=await link(readFileSync(resolve(root,'city2d-traffic.js'),'utf8'),'city2d-traffic.js');
const oldM=await link(oldAmbient,'city2d-ambient-motion.js'),newM=await link(newAmbient,'city2d-ambient-motion.js');
const {region,simulate}=await local('city2d-region.js'),{expand}=await local('city2d-roam.js'),{streetTop,streetInset}=await local('city2d-grid.js');
const {clearDriveHull}=await local('city2d-drive-ground.js');
const {camera}=await local('city2d-orbit.js');
const world=expand(region(simulate(0)),0,()=>{}),fp=v=>{const b=T.roadVehicleFootprint(v);return b&&{...b,route:v.route,level:T.replayRoadLevel(world,v),kind:v.bus?'bus':'car'}};
const tile=(i,j)=>world.at(i*840+420,streetTop(j)+streetInset(j)+280);


const {createTrafficClock}=await local('city2d-traffic-clock.js'),{signalPhase}=await local('city2d-streets.js'),{installation,instruction}=await local('city2d-junction.js');


const expr=s=>s.match(/const traffic=[^;]*?blocks\.flatMap\(tile=>flows\(tile,[^;]+?\);/)?.[0];
const sample=source=>Function('blocks','flows','roadTime','ambientTime','world63OwnerPlay','car','garage','wideBlocks','world',expr(source)+';return traffic;');
const exact=sample(candidate),wrong=sample(old),q=tile(9404,11561),node=installation(q),wide=new Set([q.key]);assert.ok(node.signal&&q.fourLane);
const S=(m,{paused=false,revision=1}={})=>({protocol:'world63-dual-phase-v1',motionMs:m,paused,rate:paused?0:50,revision,worldMs:m*50});
const at=(f,road,vis)=>f([q],T.flows,road,vis,true,null,{},wide,world),ordinary=v=>!v.bus&&!v.parked&&!v.depotKey;
const {ordinaryApproachGuard,stationaryRoadOverlap}=T,{sweptDriveGround}=await local('city2d-drive-ground.js');
const lightRule=phase=>ordinaryApproachGuard(new Map([[q,{node,lights:Number.isFinite(phase)?instruction(node,phase*50,[],[],phase).lights:[0,0]}]]));
test('genuine native old intersection 9404/11561 both EW streams follow displayed authoritative green and never sample absent authority',t=>{
const cc=createTrafficClock();cc.observe(S(0),0);cc.observe(S(3500),2700,2500);
assert.equal(cc.phase(2700),3500);assert.equal(cc.visualPhase(2700),2700);assert.equal(instruction(node,3500*50,[],[],3500).lights[0],2);
const a=at(wrong,3500,2700).filter(v=>v.axis===0),b=at(exact,3500,2700).filter(v=>v.axis===0);
assert.ok(a.length===2&&a.every(v=>v.stopped&&v.brake));assert.ok(b.length===2&&b.every(v=>!v.stopped&&!v.brake));assert.deepEqual(b,T.flows(q,3500,null,wide,world).filter(v=>v.axis===0));
assert.equal(at(wrong,null,2700).filter(v=>v.axis===0).length,2);assert.deepEqual(at(exact,null,2700),[]);
t.diagnostic(JSON.stringify({phase:3500,vis:2700,actualGreen:2,old:a.map(v=>[v.route,v.stopped]),candidate:b.map(v=>[v.route,v.stopped])}));
assert.match(candidate,/streetInstruction\(node,streetEventsNow,roadTime\)/);
assert.match(candidate,/animateBlock\(ctx,tile,blockTime,track\?\.dir\?\?cab\?\.direction,actors,rule\?\.lights\)/);
assert.deepEqual(wrong([q],T.flows,3500,3500,false,null,{},wide,world),exact([q],T.flows,3500,3500,false,null,{},wide,world),'non-official scene with same original clock unchanged');
});
test('actual accepted slow sample can leave visual ahead; nominal follows authoritative original light phase in both directions',t=>{
const ahead=createTrafficClock();ahead.observe(S(0),0);ahead.observe(S(2100),2600,2500);
assert.equal(ahead.phase(3100),2600);assert.equal(ahead.visualPhase(3100),3025);
assert.equal(signalPhase(2600)[0],0);assert.equal(signalPhase(3025)[0],2);
assert.deepEqual(at(exact,2600,3025),T.flows(q,2600,null,wide,world));
assert.notDeepEqual(at(wrong,2600,3025),at(exact,2600,3025));
t.diagnostic(JSON.stringify({strict:2600,visual:3025,authoritative:signalPhase(2600),visualSignals:signalPhase(3025)}));
});
test('with staged old physical viewport persistence, actual two existing vehicles remain through correction, pause, no-clock and resume',t=>{
const v={left:node.x-600,right:node.x+600,top:node.y-600,bottom:node.y+600},isVisible=p=>p.x>v.left-120&&p.x<v.right+120&&p.y>v.top-120&&p.y<v.bottom+120;
const ground=(a,b,q)=>sweptDriveGround({...a,heading:a.angle},{...b,heading:b.angle},(x,y,h)=>{const t=world.at(x,y);return t&&!t.place?.bend&&!t.avenue&&!t.network?.tunnel&&!t.lake&&clearDriveHull(world,[q.halfLength,q.halfWidth],x,y,h)});
const clock=createTrafficClock(),motion=newM.createAmbientMotion(),args={world,footprint:fp,isVisible,viewport:v,resumeGround:ground};
clock.observe(S(0),0);
const frames=t=>motion(at(exact,clock.phase(t),clock.visualPhase(t)),clock.visualPhase(t),{...args,canAdvance:lightRule(clock.phase(t))});
const prior=frames(2600);assert.ok(prior.length);
clock.observe(S(3500),2700,2500);const updated=frames(2700);
for(const v of updated){const p=prior.find(q=>q.route===v.route);if(p)assert.ok(Math.hypot(v.x-p.x,v.y-p.y)<=49+1e-7)}
clock.observe(S(3600,{paused:true,revision:2}),2800);const paused=frames(2800),still=frames(3000);
for(const v of paused.filter(ordinary)){const q=still.find(p=>p.route===v.route);assert.ok(q);assert.equal(q.x,v.x);assert.equal(q.y,v.y)}
clock.observe(null,0);assert.deepEqual(at(exact,clock.phase(3200),clock.visualPhase(3200)),[]);const frozen=frames(3200);
for(const v of still.filter(ordinary)){const q=frozen.find(p=>p.route===v.route);assert.ok(q);assert.equal(q.x,v.x);assert.equal(q.y,v.y)}
clock.observe(S(5200,{revision:3}),3600);const resumed=frames(3600);
for(const v of frozen.filter(ordinary)){const q=resumed.find(p=>p.route===v.route);assert.ok(q);assert.equal(q.x,v.x);assert.equal(q.y,v.y)}
for(let i=0;i<resumed.length;i++)for(let k=i+1;k<resumed.length;k++)assert.equal(stationaryRoadOverlap(fp(resumed[i]),fp(resumed[k])),false);
t.diagnostic(JSON.stringify({prior:prior.length,updated:updated.length,paused:paused.length,still:still.length,frozen:frozen.length,resumed:resumed.length}));
});
test('existing native real four signal directions red entry blocked, green allowed and already entered bodies may clear',()=>{
for(const axis of [0,1])for(const d of [-1,1]){
 let base=null;for(let t=0;t<18000&&!base;t+=100)base=at(exact,t,t).find(v=>v.axis===axis&&v.d===d&&!v.bus);assert.ok(base,'actual same native approach '+axis+'/'+d);
 const car=offset=>({...base,shape:'compact',x:node.x+(axis?-d*36:d*(-node.bars[axis]+offset)),y:node.y+(axis?d*(-node.bars[axis]+offset):d*36),angle:axis?d*Math.PI/2:d>0?0:Math.PI});
 const from=car(-44),to=car(-24),inside=car(10),red=axis?3500:1800,green=axis?1800:3500;
 assert.equal(signalPhase(red)[axis],0);assert.equal(signalPhase(green)[axis],2);
 assert.equal(lightRule(red)(from,fp(from),fp(to)),false);
 assert.equal(lightRule(green)(from,fp(from),fp(to)),true);
 assert.equal(lightRule(red)(to,fp(to),fp(inside)),true);
}
});
