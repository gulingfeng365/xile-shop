import test from 'node:test';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
assert.equal(process.env.CITY_NATIONAL,'1','native 63-city geometry');
assert.ok(process.env.XILE_LEGACY_VISIBLE_HULL_PUBLIC_ROOT,'captured exact old official assets');
const captured=resolve(process.env.XILE_LEGACY_VISIBLE_HULL_PUBLIC_ROOT),root=resolve(captured,'site'),local=n=>import(pathToFileURL(resolve(root,n)).href);
const manifest=JSON.parse(readFileSync(new URL('../development/world63-legacy-visible-vehicle-hull-packed-patch.json',import.meta.url),'utf8')),sig=b=>createHash('sha256').update(b).digest('hex');
for(const [file,hash]of Object.entries(manifest.publicLegacyDependencies))assert.equal(sig(readFileSync(resolve(captured,file))),hash,'actual old public '+file);
function patch(s,pairs){let out=s;for(const [a,b]of pairs){assert.equal(out.split(a).length,2);out=out.replace(a,()=>b);}
 let inverse=out;for(const [a,b]of [...pairs].reverse()){assert.equal(inverse.split(b).length,2);inverse=inverse.replace(b,()=>a);}assert.equal(inverse,s);return out;
}
const ambientVariant=manifest.variants.find(v=>v.n==='city2d-ambient-motion.js'),oldSource=readFileSync(resolve(root,'city2d-ambient-motion.js'),'utf8');
assert.equal(sig(oldSource),ambientVariant.before);const newSource=patch(oldSource,manifest.legacyAmbient);assert.equal(sig(newSource),ambientVariant.after);
const hostVariant=manifest.variants.find(v=>v.n==='city2d.js'),alt=manifest.successorAlternate,oldHost=readFileSync(resolve(root,'city2d.js'),'utf8');
let pre,post;if(sig(oldHost)===hostVariant.before){pre=oldHost;post=patch(pre,alt.successor2089);}
else{assert.equal(sig(oldHost),alt.before);post=oldHost;pre=patch(post,alt.successor2089.map(([a,b])=>[b,a]).reverse());}
assert.equal(sig(pre),hostVariant.before);assert.equal(sig(post),alt.before);
const newPre=patch(pre,manifest.legacyHost),newHost=patch(post,manifest.legacyHost);
assert.equal(sig(newPre),hostVariant.after);assert.equal(sig(newHost),alt.after);
assert.equal(patch(newPre,alt.successor2089),newHost,'the independent civilian first-paint and old vehicle hull repairs commute exactly');
assert.match(newHost,/ambientTime,\{world,viewport:cam,footprint:localRoadBody/);assert.match(newHost,/city2d-ambient-motion\.js\?v=[^']+-legacy-visible-hull-r1099-v1'/);
assert.equal((newHost.match(/moving\.push\(\.\.\.localBuses\)/g)||[]).length,1,'the original formal service fleet still enters separately');
const link=async(s,n)=>import('data:text/javascript;base64,'+Buffer.from(s.replace(/from '(\.\/[^']+)'/g,(_m,p)=>"from '"+new URL(p,pathToFileURL(resolve(root,n))).href+"'")).toString('base64'));
const T=await link(readFileSync(resolve(root,'city2d-traffic.js'),'utf8'),'city2d-traffic.js');
const oldM=await link(oldSource,'city2d-ambient-motion.js'),newM=await link(newSource,'city2d-ambient-motion.js');
const {region,simulate}=await local('city2d-region.js'),{expand}=await local('city2d-roam.js'),{streetTop,streetInset}=await local('city2d-grid.js');
const {clearDriveHull}=await local('city2d-drive-ground.js');
const {camera}=await local('city2d-orbit.js');
const world=expand(region(simulate(0)),0,()=>{}),fp=v=>{const b=T.roadVehicleFootprint(v);return b&&{...b,route:v.route,level:T.replayRoadLevel(world,v),kind:v.bus?'bus':'car'}};
const tile=(i,j)=>world.at(i*840+420,streetTop(j)+streetInset(j)+280);
function viewAt(v,b,distance){
 if(v.axis===0){const x=v.x+v.d*distance;return v.d>0?{left:x,right:x+900,top:v.y-140,bottom:v.y+140}:{right:x,left:x-900,top:v.y-140,bottom:v.y+140}}
 const y=v.y+v.d*distance;return v.d>0?{top:y,bottom:y+900,left:v.x-140,right:v.x+140}:{bottom:y,top:y-900,left:v.x-140,right:v.x+140}
}
function ctx(viewport,more={}){return {world,footprint:fp,viewport,isVisible:v=>v.x>viewport.left-120&&v.x<viewport.right+120&&v.y>viewport.top-120&&v.y<viewport.bottom+120,...more}}
function paintGuard(source){
 const a=source.indexOf('    const dx=v.x-x,dy=v.y-y,r=v.bus?155:106;'),b=source.indexOf('    if(!visualOnly){',a);
 assert.ok(a>=0&&b>a);const body=source.slice(a,b).replace(/\bcontinue;/g,'return false;');
 return eval('(v,cam,x,y,w,h,scale,roadVehicleFootprint)=>{const cos=Math.cos(cam.a),sin=Math.sin(cam.a);'+body+'return true;}')
}
const oldDraw=paintGuard(post),newDraw=paintGuard(newHost);
for(const [i,j,ms,id]of [[9429,11583,2000,'a11583/33/0/-1'],[9456,11583,0,'a11583/59/1/-1'],[9562,11582,0,'h11582/9562/1'],[9559,11581,1250,'v9559/11581/-1'],[9562,11575,0,'h11575/9562/-1']])test('actual native '+id+' full 132-unit coach head, tail, clock, missing sample and projected screen',t=>{
 const q=tile(i,j),v=T.flows(q,ms,null,new Set(q.fourLane?[q.key]:[]),world).find(v=>v.route===id);assert.ok(v&&!v.bus);const b=fp(v);assert.equal(b.halfLength,132);assert.ok(clearDriveHull(world,[b.halfLength,b.halfWidth],v.x,v.y,v.angle));
 const viewport=viewAt(v,b,b.halfLength-2),ctx0=ctx(viewport),deep=viewAt(v,b,b.halfLength-60);
 const out={};
 for(const [mode,src,draw]of [['old',oldM,oldDraw],['new',newM,newDraw]]){
  let move=src.createAmbientMotion();
  assert.equal(move([v],ms,ctx0).length,1);
  const missing=move([],ms+100,ctx0);
  const lost=move([],NaN,ctx0);
  // Far-ahead nominal position after outage must not teleport the retained car.
  const far={...v,x:v.x+(v.axis?0:200*v.d),y:v.y+(v.axis?200*v.d:0)};
  const returned=move([far],ms+600,ctx0);
  const b1=missing[0],b2=lost[0],b3=returned[0];
  const same=q=>!!q&&q.route===v.route&&q.x===v.x&&q.y===v.y;
  move=src.createAmbientMotion();move([v],ms,ctx0);
  const invalid=move([{...v,x:NaN}],ms+100,ctx0);
  move=src.createAmbientMotion();move([],ms,ctx(deep));
  const falseSpawn=move([v],ms+100,ctx(deep));
  move=src.createAmbientMotion();move([],ms,ctx0);
  const edgeNew=move([v],ms+100,ctx0);
  move=src.createAmbientMotion();move([v],ms,ctx0);
  const trulyOutside=viewAt(v,b,b.halfLength+40);
  const cleared=move([],ms+100,ctx(trulyOutside));
  move=src.createAmbientMotion();move([],ms,ctx(trulyOutside));const reveal=move([v],ms+100,ctx0);
  // A tail remains when the center is already beyond the opposite edge.
  const tailV={...v,d:-v.d};const tail=viewAt(tailV,b,b.halfLength-2);
  move=src.createAmbientMotion();const tailCold=move([v],ms,ctx(tail)),tailHold=move([],ms+100,ctx(tail));
  // Same original camera calculates world yaw and perspective for the
  // actual 132-unit coach body whose center is 125 units off screen.
  const w=390,h=844,scale=1,a=-Math.atan2(b.s,b.c),pa=a===0?0:a;
  const testDraw=(dist,side=0)=>{const A=pa+side,C=Math.cos(-A),S=Math.sin(-A);
   const x=v.x-C*(w/2+dist),y=v.y-S*(w/2+dist);
   const cam=camera(A,x,y,w,h,scale,w/2-x,h/2-y);
   return draw(v,cam,x,y,w,h,scale,T.roadVehicleFootprint);
  };
  out[mode]={sameMissing:same(b1),sameLost:same(b2),sameReturned:same(b3),invalid:same(invalid[0]),falseSpawn:falseSpawn.length,edgeNew:edgeNew.length,cleared:cleared.length,reveal:reveal.length,tail:tailCold.length===1&&same(tailHold[0]),paint125:testDraw(125),paint150:testDraw(150),paintSide:testDraw(125,Math.PI/2)}
 }
 t.diagnostic(JSON.stringify({id:v.route,...out}));
 assert.equal(out.old.sameMissing,false);assert.equal(out.old.sameLost,false);assert.equal(out.old.invalid,false);assert.equal(out.old.falseSpawn,1);assert.equal(out.old.paint125,false);
 assert.ok(out.new.sameMissing&&out.new.sameLost&&out.new.sameReturned&&out.new.invalid&&out.new.tail);
 assert.equal(out.new.falseSpawn,0);assert.equal(out.new.edgeNew,1);assert.equal(out.new.cleared,0);assert.equal(out.new.reveal,1);
 assert.equal(out.new.paint125,true);assert.equal(out.new.paint150,false);assert.equal(out.new.paintSide,false);
});
const {streetRow}=await local('city2d-grid.js'),{crossing,instruction}=await local('city2d-junction.js'),{sweptDriveGround,waterHullClear}=await local('city2d-drive-ground.js');const {ordinaryApproachGuard,createRoadClearance,junctionTraffic,stationaryRoadOverlap}=T;
const row=11583;
for(const i of [9405,9429,9456])test('actual native lower-road '+i+' 35 seconds preserves through traffic and hard collision',t=>{
 const middle=tile(i,row),five=[-2,-1,0,1,2].map(n=>tile(i,row+n));
 const wide=new Set(five.filter(q=>q.fourLane).map(q=>q.key));
 // The surrounding sampled roads lie outside the actual three-block view.
 const viewport={left:middle.x,right:middle.x+840,top:five[1].y,bottom:five[3].y+720};
 const visible=v=>v.x>viewport.left-120&&v.x<viewport.right+120&&v.y>viewport.top-120&&v.y<viewport.bottom+120;
 const ground=(a,b,q)=>sweptDriveGround({...a,heading:a.angle},{...b,heading:b.angle},(x,y,h)=>{const t=world.at(x,y);return t&&!t.place?.bend&&!t.avenue&&!t.network?.tunnel&&!t.lake&&clearDriveHull(world,[q.halfLength,q.halfWidth],x,y,h)});
 for(const [name,M]of [['current',oldM],['candidate',newM]]){
  const mq=junctionTraffic(),clear=createRoadClearance(),move=M.createAmbientMotion(),history=new Map(),trips=new Map();let movement=0,dup=0,reverse=0,jump=0,collisions=0,invalid=0,max=0;
  for(let ms=0;ms<=35000;ms+=50){
   const rules=new Map(five.map(t=>{const n=crossing(t);return[t,n&&{node:n,...instruction(n,ms*50,[],[],ms)}]}).filter(([,v])=>v));
   const nominal=five.flatMap(q=>T.flows(q,ms,null,wide,world));
   const out=move(clear(mq(nominal,rules,ms,world,visible),[],ms,fp,null,world),ms,{world,viewport,footprint:fp,canAdvance:ordinaryApproachGuard(rules),isVisible:visible,resumeGround:ground});
   if(new Set(out.map(v=>v.route)).size!==out.length)dup++;
   const vlist=out.filter(q=>q.axis===1&&q.route.startsWith('v'+i+'/'));
   for(let a=0;a<vlist.length;a++)for(let b=a+1;b<vlist.length;b++)if(stationaryRoadOverlap({...fp(vlist[a]),level:'surface'},{...fp(vlist[b]),level:'surface'}))collisions++;
   for(const v of vlist){const p=history.get(v.route);if(p&&p.ms===ms-50){const st=Math.hypot(v.x-p.x,v.y-p.y);max=Math.max(max,st);if(st>.001)movement++;if((v.y-p.y)*v.d<-.001)reverse++;if(st>245*.05+.001)jump++;}
    if(streetRow(v.y)===row&&!clearDriveHull(world,[fp(v).halfLength,fp(v).halfWidth],v.x,v.y,v.angle))invalid++;
    const rs=trips.get(v.route)||new Set();rs.add(streetRow(v.y));trips.set(v.route,rs);history.set(v.route,{x:v.x,y:v.y,ms});
   }
  }
  const full=[...trips].filter(([,rs])=>[row-1,row,row+1].every(r=>rs.has(r))).map(([id])=>id);
  t.diagnostic(JSON.stringify({i,name,movement,max,dup,reverse,jump,invalid,collisions,full}));
  if(name==='candidate'){assert.ok(movement>100);assert.equal(dup+reverse+jump+invalid+collisions,0);assert.ok(full.some(id=>id.endsWith('/1'))&&full.some(id=>id.endsWith('/-1')))}
 }
});
const ordinary=v=>!v.parked&&!v.selfParked&&!v.depotKey&&/^(?:[hv][0-9]+\/-?[0-9]+|a[0-9]+\/-?[0-9]+\/[0-9]+)\/-?1$/.test(v.route)&&(!v.bus||(!v.vehicleId&&!v.line&&/^h[0-9]/.test(v.route)));
const dry=v=>{const b=fp(v);return waterHullClear(world,[b.halfLength,b.halfWidth],v.x,v.y,v.angle)};
const {coastFerryStops}=await local('city2d-coast-ferry.js');
function coast(t,name,x,y,tiles,view,duration,step){
 const visible=v=>v.x>view.left-120&&v.x<view.right+120&&v.y>view.top-120&&v.y<view.bottom+120;
 let out=[];
 for(const [mode,M]of [['current',oldM],['candidate',newM]]){
  const move=M.createAmbientMotion(),mq=junctionTraffic(),clear=createRoadClearance(),wide=new Set(tiles.filter(q=>q.fourLane).map(q=>q.key));
  const ground=(a,b,q)=>sweptDriveGround({...a,heading:a.angle},{...b,heading:b.angle},(x,y,h)=>{const t=world.at(x,y);return t&&!t.place?.bend&&!t.avenue&&!t.network?.tunnel&&!t.lake&&clearDriveHull(world,[q.halfLength,q.halfWidth],x,y,h)});
  let hits=0,wet=0,moving=0,dup=0,old=new Map(),ids=new Set();
  for(let ms=0;ms<=duration;ms+=step){
   const rules=new Map(tiles.map(t=>{const n=crossing(t);return[t,n&&{node:n,...instruction(n,ms*50,[],[],ms)}]}).filter(([,v])=>v));
   const nominal=tiles.flatMap(q=>T.flows(q,ms,null,wide,world)).filter(ordinary);
   const now=move(clear(mq(nominal,rules,ms,world,visible),[],ms,fp,null,world),ms,{world,viewport:view,footprint:fp,canAdvance:ordinaryApproachGuard(rules),isVisible:visible,resumeGround:ground});
   const seen=new Set();for(const v of now){if(!ordinary(v)||!visible(v))continue;if(seen.has(v.route))dup++;seen.add(v.route);ids.add(v.route);hits++;if(!dry(v))wet++;const p=old.get(v.route);if(p&&Math.hypot(v.x-p.x,v.y-p.y)>.01)moving++;}
   old=new Map(now.map(v=>[v.route,v]));
  }
  t.diagnostic(JSON.stringify({name,mode,hits,wet,moving,dup,ids:ids.size}));
  assert.equal(wet+dup,0);assert.ok(hits>0&&moving>0);
 }
}
for(const [i,j]of [[10865,1296],[10906,1272],[10949,1247],[10622,1164]])test('actual national unmarked shore '+i+'/'+j+' remains dry and moving',t=>{
 const x=i*840+420,y=streetTop(j)+streetInset(j)+280,tiles=[];for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)tiles.push(tile(i+a,j+b));
 coast(t,i+'/'+j,x,y,tiles,{left:x-780,right:x+780,top:y-730,bottom:y+730},3000,100);
});
for(const st of coastFerryStops)test('actual original '+st.name+' remains dry and moving',t=>{
 const i=Math.floor(st.x/840),j=streetRow(st.landY),tiles=[];for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++)tiles.push(tile(i+a,j+b));
 coast(t,st.name,st.x,st.landY,tiles,{left:st.x-1500,right:st.x+1500,top:st.landY-1200,bottom:st.landY+750},15000,50);
});
