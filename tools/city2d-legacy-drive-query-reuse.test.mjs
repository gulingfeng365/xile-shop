import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
assert.equal(process.env.CITY_NATIONAL,'1','actual native national geometry');
assert.ok(process.env.XILE_LEGACY_DRIVE_QUERY_PUBLIC_ROOT,'require captured exact old native public assets');
const captured=resolve(process.env.XILE_LEGACY_DRIVE_QUERY_PUBLIC_ROOT),root=resolve(captured,'site'),local=n=>import(pathToFileURL(resolve(root,n)).href);
const manifest=JSON.parse(readFileSync(new URL('../development/world63-legacy-drive-query-reuse-packed-patch.json',import.meta.url),'utf8')),sig=b=>createHash('sha256').update(b).digest('hex');
for(const [file,hash]of Object.entries(manifest.publicLegacyDependencies))assert.equal(sig(readFileSync(resolve(captured,file))),hash,'actual old public '+file);
const variant=n=>manifest.variants.find(v=>v.n===n);
function patch(s,pairs){let z=s;for(const [a,b]of pairs){assert.equal(z.split(a).length,2);z=z.replace(a,()=>b);}
 let inverse=z;for(const [a,b]of [...pairs].reverse()){assert.equal(inverse.split(b).length,2);inverse=inverse.replace(b,()=>a);}
 assert.equal(inverse,s);return z;
}
const inverse=ps=>ps.map(([a,b])=>[b,a]).reverse(),hv=variant('city2d.js'),alt=manifest.predecessorAlternate,capturedHost=readFileSync(resolve(root,'city2d.js'),'utf8');
let previous,oldHost;if(sig(capturedHost)===alt.before){previous=capturedHost;oldHost=patch(previous,alt.signal2099);}
else{assert.equal(sig(capturedHost),hv.before);oldHost=capturedHost;previous=patch(oldHost,inverse(alt.signal2099));}
assert.equal(sig(previous),alt.before);assert.equal(sig(oldHost),hv.before);
const preHost=patch(previous,manifest.legacyHost),newHost=patch(oldHost,manifest.legacyHost);
assert.equal(sig(preHost),alt.after);assert.equal(sig(newHost),hv.after);assert.equal(patch(preHost,alt.signal2099),newHost);
assert.match(newHost,/city2d-drive-ground\.js\?v=[^']+-legacy-drive-query-reuse-r1102-v1'/);
assert.match(newHost,/city2d-ambient-motion\.js\?v=[^']+-legacy-drive-query-reuse-r1102-v1'/);
const dataUrl=(s,n,override={})=>'data:text/javascript;base64,'+Buffer.from(s.replace(/from '(\.\/[^']+)'/g,(_m,p)=>"from '"+(override[p.split('?')[0]]??new URL(p,pathToFileURL(resolve(root,n))).href)+"'")).toString('base64');
const oldSource=readFileSync(resolve(root,'city2d-drive-ground.js'),'utf8'),newSource=patch(oldSource,manifest.legacyDriveGround);
assert.equal(sig(oldSource),variant('city2d-drive-ground.js').before);assert.equal(sig(newSource),variant('city2d-drive-ground.js').after);
const oldUrl=dataUrl(oldSource,'city2d-drive-ground.js'),newUrl=dataUrl(newSource,'city2d-drive-ground.js'),A=await import(oldUrl),B=await import(newUrl);
const T=await local('city2d-traffic.js'),{region,simulate}=await local('city2d-region.js'),{expand}=await local('city2d-roam.js');
const {coreI,coreJ,streetTop,streetInset,streetRow,pixelsPerKm}=await local('city2d-grid.js'),{land}=await local('city2d-nation-data.js'),{models}=await local('city2d-vehicles.js');
const {coastFerryStops}=await local('city2d-coast-ferry.js'),{crossing,instruction}=await local('city2d-junction.js');
const world=expand(region(simulate(0)),0,()=>{}),tile=(i,j)=>world.at(i*840+420,streetTop(j)+streetInset(j)+280);
const choose=[];
for(const [i,j]of [[9404,11561],[9405,11561],[9401,11556],[9429,11583],[9562,11582]]){
 const q=tile(i,j),wide=new Set(q.fourLane?[q.key]:[]);
 for(let ms=0;ms<=8000;ms+=150){
  for(const v of T.flows(q,ms,null,wide,world)){
   if(v.bus)continue;const model=models[v.shape??v.style];if(!model)continue;
   if(!A.clearDriveHull(world,model,v.x,v.y,v.angle))continue;
   choose.push({v,model,i,j,ms});
  }
 }
}
assert.ok(choose.length>20&&models['v-coach']);
test('20,000 identical real native dry vehicle hull samples five times: lookup reduction without changing any acceptance',t=>{
t.diagnostic(JSON.stringify({actualDrivablePoses:choose.length}));
const counted=()=>{let calls=0;return {ctx:{...world,at(x,y){calls++;return world.at(x,y)}},count:()=>calls,reset:()=>calls=0}};
const sample=choose.slice(0,128);const cf=counted(),cg=counted();for(const {v,model}of sample){A.clearDriveHull(cf.ctx,model,v.x,v.y,v.angle);B.clearDriveHull(cg.ctx,model,v.x,v.y,v.angle)}
const bench=(M,w)=>{w.reset();const beg=performance.now();let pass=0;for(let i=0;i<20000;i++){const {v,model}=sample[i%sample.length];if(M.clearDriveHull(w.ctx,model,v.x,v.y,v.angle))pass++;}return {ms:performance.now()-beg,calls:w.count(),pass}};
const obs=[[],[]];for(let i=0;i<5;i++){if(i%2){obs[1].push(bench(B,cg));obs[0].push(bench(A,cf))}else{obs[0].push(bench(A,cf));obs[1].push(bench(B,cg));}}
t.diagnostic(JSON.stringify({benchmark:obs}));
assert.ok(obs[0].every(v=>v.calls===540000&&v.pass===20000));assert.ok(obs[1].every(v=>v.calls===360000&&v.pass===20000));
});
test('actual national polygon, local dry bridges, legal manual lake entry and map boundary all exactly equivalent',t=>{
// National polygon and local real water/fixtures; compare exact old
// semantics, not a higher-aperture shortcut.
let checks=0,dry=0,manualOnly=0;const testPoint=(x,y,a,model)=>{
 for(const k of ['waterHullClear','clearDriveHull','clearManualWaterHull','clearWaterAdmissionHull']){
  const old=A[k](world,model,x,y,a),now=B[k](world,model,x,y,a);assert.equal(now,old,k+' '+[x,y,a]);if(k==='waterHullClear'){checks++;dry+=Number(old)}if(k==='clearManualWaterHull'&&old&&!A.clearDriveHull(world,model,x,y,a))manualOnly++;
 }
};
const edges=land.flatMap(p=>p.flatMap(r=>r.map((a,i)=>[a,r[(i+1)%r.length]].map(([x,y])=>[x*pixelsPerKm,y*pixelsPerKm]))));
for(const [p,q]of edges){const dx=q[0]-p[0],dy=q[1]-p[1],len=Math.hypot(dx,dy);if(len<1)continue;
 for(const f of [.15,.5,.85])for(const r of [-180,-80,-25,0,25,80,180])for(const a of [0,Math.PI/6,Math.PI/2])for(const model of [models.sedan,models['v-coach']]){
  testPoint(p[0]+dx*f-dy/len*r,p[1]+dy*f+dx/len*r,a,model)
 }
}
t.diagnostic(JSON.stringify({actualShoreEdges:edges.length,checks,dry,wet:checks-dry,manualOnly}));
assert.ok(dry>100&&checks-dry>100);
for(const [i,j]of [[10865,1296],[10906,1272],[10949,1247],[10622,1164]]){
 const x=i*840+420,y=streetTop(j)+streetInset(j)+280;
 for(const a of [0,Math.PI/3,Math.PI/2])for(const dx of [-240,0,240])for(const dy of [-160,0,160])testPoint(x+dx,y+dy,a,models.sedan)
}
const lake=world.at((coreI+1)*840+10,streetTop(coreJ+1)+10);assert.ok(lake.lake);const [cx,cy,rx,ry]=lake.water,lx=lake.x+cx,ly=lake.y+cy;
for(const M of [A,B]){assert.equal(M.driveWater(lake,lx,ly),true);assert.equal(M.waterHullClear(world,models.sedan,lx,ly,0),false);assert.equal(M.clearDriveHull(world,models.sedan,lx,ly,0),false);assert.equal(M.clearManualWaterHull(world,models.sedan,lx,ly,0),true);assert.equal(M.waterSweepClear(world,models.sedan,{x:lx,y:ly-ry-55,angle:Math.PI/2},{x:lx,y:ly+ry+55,angle:Math.PI/2}),false);}
for(const [name,x,y]of [['canal',8922480+420,7689600+44],['harbor',8195880+420,8473520+44]]){const t=world.at(x,y);assert.ok(name==='canal'?t.place?.canal&&!t.place.promenade:t.harbor);
 for(const M of [A,B])assert.equal(M.waterHullClear(world,[35,15],x,y,Math.PI/2),true);
 for(let dy=-95;dy<=145;dy+=8)for(const a of [0,Math.PI/3,Math.PI/2])testPoint(x,y+dy,a,[35,15]);
}
for(const s of coastFerryStops)for(let k=-120;k<=120;k+=24)for(const a of [0,Math.PI/2])testPoint(s.x+k,s.landY+k/2,a,models.sedan);
for(const x of [0,10,20,world.w-20,world.w-1,world.w+20])for(const y of [world.top,world.top+20,world.h-20,world.h+20])testPoint(x,y,Math.PI/5,models.sedan);
t.diagnostic(JSON.stringify({totalChecks:checks,manualOnly,lake:[lx,ly],manual:true}));
});
test('same actual native seam and mutable boxes, fresh tile instance, manual and easing collision remain precise',t=>{
// Actual old native body overlapping an adjacent tile; only a local
// isolated test fixture changes, never the captured actual world.
const seam=choose.find(({v,model})=>v.axis===0&&Math.abs(Math.round(v.x/840)*840-v.x)<model[0]-10);assert.ok(seam);
const copyTiles=new Map(),cloned={...world,at(x,y){const t=world.at(x,y);if(!t)return t;let q=copyTiles.get(t.key);if(!q){q={...t,boxes:(t.boxes??[]).map(b=>b.slice())};copyTiles.set(t.key,q)}return q}};
const {v,model}=seam,xedge=Math.round(v.x/840)*840,side=v.x<xedge?1:-1,fx=xedge+side*4,fy=v.y,adj=cloned.at(fx,fy),box=[fx-adj.x-4,fy-adj.y-4,8,8,'building'];
for(const M of [A,B])assert.equal(M.clearDriveHull(cloned,model,v.x,v.y,v.angle),true);
adj.boxes.push(box);
for(const M of [A,B]){assert.equal(M.clearDriveHull(cloned,model,v.x,v.y,v.angle),false);assert.equal(M.clearManualWaterHull(cloned,model,v.x,v.y,v.angle),false);}
const p={x:v.x,y:v.y,heading:v.angle},to={x:v.x-2*side,y:v.y,heading:v.angle};
assert.equal(B.easingDriveHull(cloned,model,p,to),A.easingDriveHull(cloned,model,p,to));
box[0]+=300;for(const M of [A,B])assert.equal(M.clearDriveHull(cloned,model,v.x,v.y,v.angle),true);
box[0]-=300;for(const M of [A,B])assert.equal(M.clearDriveHull(cloned,model,v.x,v.y,v.angle),false);
adj.boxes.pop();for(const M of [A,B])assert.equal(M.clearDriveHull(cloned,model,v.x,v.y,v.angle),true);
// Replacing the native tile in the next isolated lookup is visible immediately.
const replacement={...adj,boxes:[...adj.boxes,box.slice()]};copyTiles.set(adj.key,replacement);
for(const M of [A,B])assert.equal(M.clearDriveHull(cloned,model,v.x,v.y,v.angle),false);
copyTiles.set(adj.key,adj);for(const M of [A,B])assert.equal(M.clearDriveHull(cloned,model,v.x,v.y,v.angle),true);
t.diagnostic(JSON.stringify({seam:[v.x,v.y],fixture:[fx,fy],originalRoute:v.route,mutations:'immediate'}));
});
const oldAmbient=readFileSync(resolve(root,'city2d-ambient-motion.js'),'utf8'),newAmbient=patch(oldAmbient,manifest.legacyAmbient);
assert.equal(sig(oldAmbient),variant('city2d-ambient-motion.js').before);assert.equal(sig(newAmbient),variant('city2d-ambient-motion.js').after);assert.match(newAmbient,/city2d-drive-ground\.js\?v=[^']+-legacy-drive-query-reuse-r1102-v1'/);
const MotionA=await import(dataUrl(oldAmbient,'city2d-ambient-motion.js',{'./city2d-drive-ground.js':oldUrl}));
const MotionB=await import(dataUrl(newAmbient,'city2d-ambient-motion.js',{'./city2d-drive-ground.js':newUrl}));
const {ordinaryApproachGuard,junctionTraffic,createRoadClearance,roadVehicleFootprint}=T;
const fp=v=>{const b=roadVehicleFootprint(v);return b&&{...b,route:v.route,level:T.replayRoadLevel(world,v),kind:v.bus?'bus':'car'};};
const ord=v=>!v.parked&&!v.selfParked&&!v.depotKey&&/^(?:[hv][0-9]+\/-?[0-9]+|a[0-9]+\/-?[0-9]+\/[0-9]+)\/-?1$/.test(v.route)&&(!v.bus||(!v.vehicleId&&!v.line&&/^h[0-9]/.test(v.route)));
for(const [name,i,j,range,duration]of [['actual four-lane zebra',9405,11561,1,8000],['native underpass',9405,11583,2,8000],['real unmarked coastal',10865,1296,1,3000],['actual canal deck',Math.floor(8922480/840),streetRow(7689600+44),1,8000],['actual harbor deck',Math.floor(8195880/840),streetRow(8473520+44),1,8000]])test(name+' actual entire older civilian traffic pipeline remains field-for-field identical',t=>{
 const center=tile(i,j),x=center.x+420,y=center.y+280,tiles=[];
 for(let a=-range;a<=range;a++)for(let b=-range;b<=range;b++){const q=tile(i+a,j+b);if(q)tiles.push(q)}
 const view={left:x-900,right:x+900,top:y-850,bottom:y+850},visible=v=>v.x>view.left-120&&v.x<view.right+120&&v.y>view.top-120&&v.y<view.bottom+120;
 const wide=new Set(tiles.filter(t=>t.fourLane).map(t=>t.key));
 function pipe(M,D){
  const motion=M.createAmbientMotion(),mq=junctionTraffic(),clear=createRoadClearance();
  const ground=(a,b,q)=>D.sweptDriveGround({...a,heading:a.angle},{...b,heading:b.angle},(x,y,h)=>{
   const t=world.at(x,y);return t&&!t.place?.bend&&!t.avenue&&!t.network?.tunnel&&!t.lake&&D.clearDriveHull(world,[q.halfLength,q.halfWidth],x,y,h)
  });
  return ms=>{
   const rules=new Map(tiles.map(t=>{const n=crossing(t);return[t,n&&{node:n,...instruction(n,ms*50,[],[],ms)}]}).filter(([,v])=>v));
   const nominal=tiles.flatMap(t=>T.flows(t,ms,null,wide,world)).filter(ord);
   const solid=name==='actual four-lane zebra'&&ms>=1050&&ms<=1400?[{x:7900584,y:8324184.421960791,c:1,s:0,halfLength:8.25,halfWidth:8.25,kind:'pedestrian',level:'surface',roadPlace:'zebra'}]:[];
   return motion(clear(mq(nominal,rules,ms,world,visible),solid,ms,fp,null,world),ms,{world,viewport:view,footprint:fp,canAdvance:ordinaryApproachGuard(rules),isVisible:visible,resumeGround:ground,solid})
  }
 }
 const a=pipe(MotionA,A),b=pipe(MotionB,B);let count=0,seen=0,moving=0,prior=new Map();
 for(let ms=0;ms<=duration;ms+=50){
  const old=a(ms),neu=b(ms);assert.deepEqual(neu,old,name+' exact original traffic frame '+ms);
  count++;for(const v of neu){if(visible(v)){seen++;const p=prior.get(v.route);if(p&&Math.hypot(v.x-p.x,v.y-p.y)>.01)moving++}}
  prior=new Map(neu.map(v=>[v.route,v]));
 }
 assert.ok(seen>0&&moving>0);
 t.diagnostic(JSON.stringify({name,exactFrames:count,visibleBodies:seen,movingFrames:moving}));
});
