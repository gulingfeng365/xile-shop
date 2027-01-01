import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import{createRequire}from'node:module';import{createServer}from'node:http';import{join}from'node:path';
const {chromium}=createRequire(import.meta.url)('playwright');
import {createHash} from 'node:crypto';
import{pathToFileURL}from'node:url';
const root=process.env.XILE_CONTACT_SITE,hostPath=process.env.XILE_CONTACT_HOST;
assert.ok(root&&hostPath,'XILE_CONTACT_SITE and XILE_CONTACT_HOST must identify exact R1120 legacy assets');
const manifest=JSON.parse(readFileSync(process.env.XILE_CONTACT_MANIFEST||new URL('../development/world63-legacy-ordinary-contact-pose-packed-patch.json',import.meta.url),'utf8'));
const sha=s=>createHash('sha256').update(s).digest('hex');
const read=p=>readFileSync(p,'utf8');
for(const [n,v]of Object.entries(manifest.nativeInputs))assert.equal(sha(read(join(root,n))),v,n);
const apply=(data,v)=>{assert.equal(sha(data),v.before);let out=data;for(const [a,b]of v.edits){assert.equal(out.split(a).length,2,v.asset);out=out.replace(a,b)}assert.equal(sha(out),v.after);let reverse=out;for(const [a,b]of [...v.edits].reverse()){assert.equal(reverse.split(b).length,2,v.asset);reverse=reverse.replace(b,a)}assert.equal(reverse,data);return out;};
const host=read(hostPath),hostCandidate=apply(host,manifest.variants[0]),ambientFile=join(root,'city2d-ambient-motion.js'),raw=apply(read(ambientFile),manifest.variants[1]);
assert.ok(hostCandidate.includes('contactStop:forcedStop'));
const native=n=>import(pathToFileURL(join(root,n)).href);
const {region,simulate}=await native('city2d-region.js'),{expand}=await native('city2d-roam.js'),{streetTop,streetInset,streetRow}=await native('city2d-grid.js');
const {crossing,instruction}=await native('city2d-junction.js'),{models}=await native('city2d-vehicles.js'),{onRoad}=await native('city2d-streets.js');
const T=await native('city2d-traffic.js'),D=await native('city2d-drive-ground.js'),{createAmbientMotion:oldMotion}=await native('city2d-ambient-motion.js');
const linked=raw.replace(/from '(\.\/[^']+)'/g,(_m,p)=>"from '"+new URL(p,pathToFileURL(ambientFile)).href+"'");
const {createAmbientMotion:newMotion}=await import('data:text/javascript;base64,'+Buffer.from(linked).toString('base64'));
const part=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert.ok(i>=0&&j>i,a);return s.slice(i,j)};
const localContact=part(host,'function localRoadBody(','function drivenStreetStyle(')+part(host,'function driverBody(','function manualLakeFooting(');
const stopExpr=part(host,'   const forcedStop=trafficContact&&t<trafficContact.until?trafficContact.route:null;','   const localBuses=');
const world=expand(region(simulate(0)),0,()=>{}),model=models.sedan;
const tile=(i,j)=>world.at(i*840+420,streetTop(j)+streetInset(j)+280);
const fp=v=>{const b=T.roadVehicleFootprint(v);return b&&{...b,route:v.route,kind:v.bus?'bus':'car',level:T.replayRoadLevel(world,v)}};
const player=(b,x,y,heading)=>({...T.roadVehicleFootprint({x,y,angle:heading,style:'sedan'}),level:b.level,kind:'car'}),result=[],drawCases=[];
for(const [i,j]of [[9394,11559],[9418,11568],[9566,11578],[10642,10697],[9413,11571],[9387,11564],[9474,11578]]){
 const center=tile(i,j);if(!center)continue;const x=center.x+420,y=center.y+280,tiles=[];
 for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const q=tile(i+a,j+b);if(q)tiles.push(q)}
 const wide=new Set(tiles.filter(q=>q.fourLane).map(q=>q.key)),view={left:x-950,right:x+950,top:y-850,bottom:y+850},visible=v=>v.x>view.left-120&&v.x<view.right+120&&v.y>view.top-120&&v.y<view.bottom+120;
 const ground=(a,b,q)=>D.sweptDriveGround({...a,heading:a.angle},{...b,heading:b.angle},(x,y,h)=>{const t=world.at(x,y);return t&&!t.place?.bend&&!t.avenue&&!t.network?.tunnel&&!t.lake&&D.clearDriveHull(world,[q.halfLength,q.halfWidth],x,y,h)});
 function pipeline(Motion){const move=Motion(),queue=T.junctionTraffic(),clear=T.createRoadClearance();return (ms,stop=null,solid=[],omit=null)=>{
  const rules=new Map(tiles.map(t=>{const n=crossing(t);return[t,n&&{node:n,...instruction(n,ms*50,[],[],ms)}]}).filter(([,v])=>v));
  const nominal=tiles.flatMap(q=>T.flows(q,ms,null,wide,world)).filter(q=>q.route!==omit);
  const upper=clear(queue(nominal,rules,ms,world,visible),solid,ms,fp,stop,world);
  const actual=move(upper,ms,{world,viewport:view,footprint:fp,canAdvance:T.ordinaryApproachGuard(rules),isVisible:visible,resumeGround:ground,solid,contactStop:stop});
  return {upper,actual};
 }}
 const p=pipeline(oldMotion),next=pipeline(newMotion);let sample;
 for(let ms=0;ms<=5000&&!sample;ms+=50){const f=p(ms),g=next(ms),{actual,upper}=f;assert.deepEqual(g,f,'ordinary no contact must remain exact');
  for(const v of actual){if(v.bus||v.parked||v.selfParked||v.special||v.depotKey||!/^([hv][0-9]+\/-?[0-9]+\/-?1)$/.test(v.route)||!visible(v))continue;
   const b=fp(v),up=upper.find(q=>q.route===v.route);if(!b||!up||b.level!=='surface'||b.halfLength>70||!D.clearDriveHull(world,[b.halfLength,b.halfWidth],v.x,v.y,v.angle))continue;
   const h=v.angle,c=Math.cos(h),s=Math.sin(h),headway=(up.x-v.x)*c+(up.y-v.y)*s;if(headway<4||Math.abs((up.x-v.x)*s-(up.y-v.y)*c)>1)continue;
   const gap=model[0]+b.halfLength+1,from={x:b.x-c*gap,y:b.y-s*gap,heading:h},to={x:from.x+4*c,y:from.y+4*s,heading:h};
   if(![from,to].every(p=>D.clearDriveHull(world,model,p.x,p.y,h)&&onRoad(world.at(p.x,p.y),p.x,p.y)))continue;
   const bodyFrom=player(b,from.x,from.y,h),bodyTo=player(b,to.x,to.y,h);
   if(T.stationaryRoadOverlap(bodyFrom,b)||T.roadVehicleContact([b],bodyFrom,bodyTo)!==b)continue;
   sample={i,j,ms,v,up,from,to,bodyFrom,headway};break;
  }
 }
 if(!sample)continue;
 const begin=new Function('api',`
 const {world,from,to,v,roadVehicleFootprint,roadVehicleContact,createRoadContactEpisodes}=api;
 const world63OwnerPlay=true,drivenStreetStyle=()=>'sedan',isSpecialStreetShape=()=>false,inTunnel=()=>false,drivingRegistered=null,hijackedCar=null;
 let x=from.x,y=from.y,bodyYaw=from.heading,throttle=240,yawRate=.1,brakeUntil=0,contactUntil=0,contactSequence=0,driveCameraContactUntil=0,trafficContact=null,now=api.ms,events=0;
 const roadContactEpisodes=createRoadContactEpisodes(),performance={now:()=>now},tell=()=>{},canvas={dispatchEvent:()=>events++},CustomEvent=class{};
 ${localContact}
 const roadBodies=[localRoadBody(v)],roadWalkers=[];
 const actual=carContactAt(to.x,to.y,to.heading);
 if(!actual||actual.route!==v.route)throw Error('native collision missing');
 stopOnVehicleContact(actual);
 return {own:driverBody(),impact:{x,y,throttle,events},stop(t){${stopExpr};return forcedStop}};
 `)({world,...sample,roadVehicleFootprint:T.roadVehicleFootprint,roadVehicleContact:T.roadVehicleContact,createRoadContactEpisodes:T.createRoadContactEpisodes});
 assert.deepEqual(begin.impact,{x:sample.from.x,y:sample.from.y,throttle:0,events:1});
 const oldPositions=[],fixedPositions=[];let missingPreserved=0,lastOld=null,lastFixed=null;
 for(let ms=sample.ms+50;ms<=sample.ms+1000;ms+=50){
  const forced=begin.stop(ms);assert.equal(forced,sample.v.route);
  const f=p(ms,forced,[begin.own]),q=next(ms,forced,[begin.own]);
  const v=f.actual.find(q=>q.route===sample.v.route),fixed=q.actual.find(q=>q.route===sample.v.route);
  oldPositions.push(v?{x:v.x,y:v.y,brake:v.brake}:null);
  assert.ok(fixed,'contacted actual body must remain');assert.equal(fixed.x,sample.v.x);assert.equal(fixed.y,sample.v.y);assert.equal(fixed.spin,sample.v.spin);assert.equal(fixed.brake,true);assert.equal(fixed.stopped,true);assert.equal(fixed.hazard,true);assert.equal(q.actual.filter(v=>v.route===sample.v.route).length,1);
  fixedPositions.push([fixed.x,fixed.y]);lastOld=v;lastFixed=fixed;
 }
 const prev=oldPositions.filter(Boolean).at(-1),travel=prev?Math.hypot(prev.x-sample.v.x,prev.y-sample.v.y):Infinity;
 assert.ok(travel>.1||oldPositions.includes(null),'actual old physical target slides');
 let moved=0,maxStep=0,last=sample.v,absent=0;
 for(let ms=sample.ms+1050;ms<=sample.ms+3500;ms+=50){assert.equal(begin.stop(ms),null);const f=next(ms,null,[begin.own]),v=f.actual.find(q=>q.route===sample.v.route);if(!v){absent++;continue}if(last){const hop=Math.hypot(v.x-last.x,v.y-last.y);maxStep=Math.max(maxStep,hop);moved+=hop;}last=v;assert.equal(f.actual.filter(q=>q.route===sample.v.route).length,1);}
 assert.ok(maxStep<=245*.05+.001);assert.equal(absent,0);
 // Same real route but no prior accepted object: a stale local stop is not
 // permission to fabricate another car. The original nominal is genuine.
 const cold=pipeline(newMotion)(sample.ms,sample.v.route,[]);assert.ok(!cold.actual.some(q=>q.route===sample.v.route),'cold contact cannot resurrect a nominal car');
 // Re-run actual accepted history unchanged, and remove only the real
 // upstream route sample during the existing contact (outage injection).
 const outage=pipeline(newMotion);for(let ms=0;ms<=sample.ms;ms+=50)outage(ms);
 for(let ms=sample.ms+50;ms<=sample.ms+1000;ms+=50){const f=outage(ms,sample.v.route,[begin.own],sample.v.route),v=f.actual.find(q=>q.route===sample.v.route);assert.ok(v);assert.equal(v.x,sample.v.x);assert.equal(v.y,sample.v.y);missingPreserved++;}
 drawCases.push({id:sample.v.route,from:sample.from,before:sample.v,old:lastOld,fixed:lastFixed,t:sample.ms+1000});
 result.push({i,j,ms:sample.ms,id:sample.v.route,headway:sample.headway,oldTravel:travel,fixedTravel:0,heldFrames:fixedPositions.length,missingPreserved,afterReleaseTravel:moved,maxReleaseStep:maxStep,coldDuplicate:false});console.log(JSON.stringify(result.at(-1)));
 if(result.length>=3)break;
}
assert.ok(result.length>=3);

// Preserve the already deployed ground-query optimization and its correct
// versioned dependency; prove the unchanged actual 18-query hot path.
assert.match(raw,/city2d-drive-ground\.js\?v=[^']+-legacy-drive-query-reuse-r1102-v1'/);
assert.match(hostCandidate,/city2d-drive-ground\.js\?v=[^']+-legacy-drive-query-reuse-r1102-v1'/);
let lookups=0;const counted={...world,at(x,y){lookups++;return world.at(x,y)}},groundSamples=drawCases.map(q=>({v:q.before,m:models[q.before.shape??q.before.style]}));
assert.ok(groundSamples.every(q=>q.m&&D.clearDriveHull(world,q.m,q.v.x,q.v.y,q.v.angle)));
for(let n=0;n<1000;n++){const {v,m}=groundSamples[n%groundSamples.length];assert.ok(D.clearDriveHull(counted,m,v.x,v.y,v.angle))}
assert.equal(lookups,18000,'preserve the R1106 actual ground-query optimization');console.log(JSON.stringify({ordinaryGroundChecks:1000,lookups}));
// The new local contact option must be a pure no-op when it is absent,
// including actual roadway, water boundary, bridge and grade-separation.
for(const [name,i,j,range] of [['other real four-lane',9397,11553,1],['native underpass',9405,11583,2],['unmarked coastal',10865,1296,1],['canal bridge',Math.floor(8922480/840),streetRow(7689600+44),1],['harbor deck',Math.floor(8195880/840),streetRow(8473520+44),1]]){
 const center=tile(i,j),x=center.x+420,y=center.y+280,tiles=[];
 for(let a=-range;a<=range;a++)for(let b=-range;b<=range;b++){const q=tile(i+a,j+b);if(q)tiles.push(q)}
 const wide=new Set(tiles.filter(q=>q.fourLane).map(q=>q.key));
 function pipe(Motion){const move=Motion(),queue=T.junctionTraffic(),clear=T.createRoadClearance();return ms=>{
  const pan=ms*.025,view={left:x-900+pan,right:x+900+pan,top:y-850,bottom:y+850},visible=v=>v.x>view.left-120&&v.x<view.right+120&&v.y>view.top-120&&v.y<view.bottom+120;
  const rules=new Map(tiles.map(t=>{const n=crossing(t);return[t,n&&{node:n,...instruction(n,ms*50,[],[],ms)}]}).filter(([,v])=>v));
  const nominal=tiles.flatMap(q=>T.flows(q,ms,null,wide,world));
  const ground=(a,b,q)=>D.sweptDriveGround({...a,heading:a.angle},{...b,heading:b.angle},(x,y,h)=>{const t=world.at(x,y);return t&&!t.place?.bend&&!t.avenue&&!t.network?.tunnel&&!t.lake&&D.clearDriveHull(world,[q.halfLength,q.halfWidth],x,y,h)});
  return move(clear(queue(nominal,rules,ms,world,visible),[],ms,fp,null,world),ms,{world,viewport:view,footprint:fp,solid:[],canAdvance:T.ordinaryApproachGuard(rules),isVisible:visible,resumeGround:ground});
 }}
 const a=pipe(oldMotion),b=pipe(newMotion);let count=0,observed=0;
 for(let ms=0;ms<=4000;ms+=50){const old=a(ms),candidate=b(ms);assert.deepEqual(candidate,old,name+' unchanged entire no-contact frame '+ms);count++;observed+=candidate.length}
 assert.ok(observed>0);console.log(JSON.stringify({name,unchangedFrames:count,observed}));
}
// Actual current civilian traffic sprite and camera transform in Chromium,
// generated entirely from the genuine solver frames above.
const assetDir=root;
const browserCode=`(async()=>{
 const [T,O]=await Promise.all(['city2d-traffic','city2d-orbit'].map(n=>import('/site/'+n+'.js')));
 const cases=await(await fetch('/cases')).json(),canvas=document.getElementById('scene'),ctx=canvas.getContext('2d'),w=390,h=844,scale=1.5,results=[];
 for(const c of cases){const {x,y}=c.from,angle=0,cam=O.camera(angle,x,y,w,h,scale,w/2-x*scale,h/2-y*scale,true);
  function paint(v){ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,w,h);ctx.save();cam.apply(ctx);const q=ctx.getTransform().transformPoint(new DOMPoint(v.x,v.y));T.drawTraffic(ctx,[v],c.t);ctx.restore();const data=ctx.getImageData(Math.max(0,Math.floor(q.x)-10),Math.max(0,Math.floor(q.y)-10),20,20).data;let visible=0;for(let i=3;i<data.length;i+=4)if(data[i])visible++;return {point:[q.x,q.y],visible};}
  const a=paint(c.before),b=paint(c.old),n=paint(c.fixed),distance=(u,v)=>Math.hypot(u.point[0]-v.point[0],u.point[1]-v.point[1]);results.push({id:c.id,oldShift:distance(a,b),newShift:distance(a,n),visibility:[a.visible,b.visible,n.visible]});
 }
 window.result=results;
})().catch(e=>window.fail=String(e.stack||e));`;
const server=createServer((req,res)=>{const u=new URL(req.url,'http://127.0.0.1');if(u.pathname==='/cases')return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(drawCases));if(u.pathname==='/')return res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><html data-nation="63"><meta name=viewport content="width=device-width,initial-scale=1"><canvas id=scene width=390 height=844></canvas><script type=module>'+browserCode+'</script>');if(u.pathname.startsWith('/site/')){try{return res.writeHead(200,{'Content-Type':'application/javascript'}).end(readFileSync(join(assetDir,u.pathname.slice(6))))}catch{}}res.writeHead(404).end()});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
try{const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.result||window.fail,null,{timeout:25000});const {result,pfail}=await page.evaluate(()=>({result:window.result,pfail:window.fail}));assert.ok(!pfail,pfail);for(const row of result){assert.ok(row.oldShift>.15);assert.equal(row.newShift,0);assert.ok(row.visibility.every(v=>v>0));console.log(JSON.stringify(row));}}finally{await browser.close();server.close()}
