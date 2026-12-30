import assert from 'node:assert/strict';
import{readFileSync}from'node:fs';
import{createHash}from'node:crypto';
import{createRequire}from'node:module';
import{createServer}from'node:http';
import{join}from'node:path';
import{pathToFileURL}from'node:url';
const {chromium}=createRequire(import.meta.url)('playwright'),root=process.env.XILE_CAMERA_SITE,sha=b=>createHash('sha256').update(b).digest('hex');
assert.ok(root&&process.env.XILE_CAMERA_HOST,'XILE_CAMERA_SITE and XILE_CAMERA_HOST must identify actual official source assets');
const manifest=JSON.parse(readFileSync(process.env.XILE_CAMERA_MANIFEST||new URL('../development/world63-legacy-ordinary-contact-camera-packed-patch.json',import.meta.url),'utf8'));
const read=p=>readFileSync(p,'utf8');
const apply=(prior,v)=>{assert.equal(sha(prior),v.before);let result=prior;for(const [a,b] of v.edits){assert.equal(result.split(a).length,2,v.asset);result=result.replace(a,b)}assert.equal(sha(result),v.after);let reverse=result;for(const [a,b] of [...v.edits].reverse()){assert.equal(reverse.split(b).length,2,v.asset);reverse=reverse.replace(b,a)}assert.equal(reverse,prior);return result;};
for(const [n,expected] of Object.entries(manifest.nativeInputs))assert.equal(sha(read(join(root,n))),expected,n);
const host=read(process.env.XILE_CAMERA_HOST),proj=read(join(root,'city2d-projection.js')),hosts={old:host,candidate:apply(host,manifest.variants[0])},pv={old:proj,candidate:apply(proj,manifest.variants[1])};
const native=n=>import(pathToFileURL(join(root,n)).href);
const {region,simulate}=await native('city2d-region.js'),{expand}=await native('city2d-roam.js'),{streetTop,streetInset}=await native('city2d-grid.js');
const {crossing,instruction}=await native('city2d-junction.js'),{models}=await native('city2d-vehicles.js'),{onRoad}=await native('city2d-streets.js');
const T=await native('city2d-traffic.js'),D=await native('city2d-drive-ground.js'),{createAmbientMotion}=await native('city2d-ambient-motion.js');
const world=expand(region(simulate(0)),0,()=>{}),model=models.sedan;
const tile=(i,j)=>world.at(i*840+420,streetTop(j)+streetInset(j)+280);
const fp=v=>{const b=T.roadVehicleFootprint(v);return b&&{...b,route:v.route,kind:v.bus?'bus':'car',level:T.replayRoadLevel(world,v)}};
const player=(b,x,y,heading)=>({...T.roadVehicleFootprint({x,y,angle:heading,style:'sedan'}),level:b.level,kind:'car'});
const proof=[];
for(const [i,j]of [[9389,11573],[9437,11572],[9471,11595],[9566,11578],[10642,10697],[9394,11559],[9418,11568]]){
 const center=tile(i,j);if(!center)continue;const x=center.x+420,y=center.y+280,tiles=[];
 for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const q=tile(i+a,j+b);if(q)tiles.push(q)}
 const wide=new Set(tiles.filter(q=>q.fourLane).map(q=>q.key)),view={left:x-950,right:x+950,top:y-850,bottom:y+850},visible=v=>v.x>view.left-120&&v.x<view.right+120&&v.y>view.top-120&&v.y<view.bottom+120;
 const move=createAmbientMotion(),queue=T.junctionTraffic(),clear=T.createRoadClearance();let sample;
 const ground=(a,b,q)=>D.sweptDriveGround({...a,heading:a.angle},{...b,heading:b.angle},(x,y,h)=>{const t=world.at(x,y);return t&&!t.place?.bend&&!t.avenue&&!t.network?.tunnel&&!t.lake&&D.clearDriveHull(world,[q.halfLength,q.halfWidth],x,y,h)});
 for(let ms=0;ms<=3000&&!sample;ms+=50){
  const rules=new Map(tiles.map(t=>{const n=crossing(t);return[t,n&&{node:n,...instruction(n,ms*50,[],[],ms)}]}).filter(([,v])=>v));
  const nominal=tiles.flatMap(q=>T.flows(q,ms,null,wide,world));
  const actual=move(clear(queue(nominal,rules,ms,world,visible),[],ms,fp,null,world),ms,{world,viewport:view,footprint:fp,canAdvance:T.ordinaryApproachGuard(rules),isVisible:visible,resumeGround:ground});
  for(const v of actual){if(v.bus||v.parked||v.selfParked||v.special||v.depotKey||!/^([hv][0-9]+\/-?[0-9]+\/-?1)$/.test(v.route)||!visible(v))continue;
   const b=fp(v);if(!b||b.level!=='surface'||b.halfLength>70||!D.clearDriveHull(world,[b.halfLength,b.halfWidth],v.x,v.y,v.angle))continue;
   const h=v.angle,c=Math.cos(h),s=Math.sin(h),gap=model[0]+b.halfLength+1;
   const from={x:b.x-c*gap,y:b.y-s*gap,heading:h},to={x:from.x+4*c,y:from.y+4*s,heading:h},back={x:from.x-20*c,y:from.y-20*s,heading:h};
   if(![from,to,back].every(p=>D.clearDriveHull(world,model,p.x,p.y,h)&&onRoad(world.at(p.x,p.y),p.x,p.y)))continue;
   const bodyFrom=player(b,from.x,from.y,h),bodyTo=player(b,to.x,to.y,h),bodyBack=player(b,back.x,back.y,h);
   if(T.stationaryRoadOverlap(bodyFrom,b)||T.roadVehicleContact([b],bodyFrom,bodyTo)!==b||T.roadVehicleContact([b],bodyFrom,bodyBack)!==null)continue;
   if(![20,40,80,120,160,200].every(d=>D.clearDriveHull(world,model,from.x-c*d,from.y-s*d,h)))continue;
   sample={i,j,ms,v,from,to,back,model,actualFrameSize:actual.length};break;
  }
 }
 if(sample){proof.push(sample);}
 if(proof.length>=3)break;
}
assert.ok(proof.length>=3);
const part=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert.ok(i>=0&&j>i,a);return s.slice(i,j)};
const frags={};
for(const [kind,host]of Object.entries(hosts)){
 frags[kind]={local:part(host,'function localRoadBody(','function drivenStreetStyle('),physical:part(host,'function driverBody(','function manualLakeFooting('),tunnel:part(host,'function inTunnel(','function clearRoad('),sample:part(host,'  const [driveLookX,driveLookY]','  const shake=armory?.cameraShake?.();'),look:part(pv[kind],'export function createDrivingLook(){','// For world dimensions only.').replace('export function','function')};
}
const code=`(async()=>{
 const [region,roam,T,D,grid,orbit,corridor,network,vehicle,streets,steering,fleet]=await Promise.all(['city2d-region','city2d-roam','city2d-traffic','city2d-drive-ground','city2d-grid','city2d-orbit','city2d-corridors','city2d-network','city2d-vehicles','city2d-streets','city2d-steering','city2d-fleet'].map(n=>import('/site/'+n+'.js')));
 const world=roam.expand(region.region(region.simulate(0)),0,()=>{}),{proof,frags}=await(await fetch('/fixture')).json(),canvas=document.getElementById('scene'),ctx=canvas.getContext('2d');
 const {roadVehicleFootprint,roadVehicleContact,createRoadContactEpisodes,drawTraffic}=T,{clearDriveHull,driveSurface,driveSurfaceSpeed}=D,{coreX,coreY}=grid,{camera}=orbit,{rail,express}=corridor,{arterialHalf}=network,{models}=vehicle,{followLane}=streets,{streetInput,streetMotion,laneStepWithinDistance}=steering;
 const model=models.sedan,accel=fleet.fleet[0][2],gas=streetInput(new Set(['KeyW']),0,0);
 const result={};
 for(const [kind,p]of Object.entries(frags)){
  const make=new Function('api',p.look+'\\n'+
   'const {world,model,accel,gas,canvas,ctx,roadVehicleFootprint,roadVehicleContact,createRoadContactEpisodes,drawTraffic,clearDriveHull,driveSurface,driveSurfaceSpeed,coreX,coreY,camera,rail,express,arterialHalf,followLane,streetMotion,laneStepWithinDistance,sample}=api;'+
   'const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),drivingLookTarget=(heading,speed)=>[Math.cos(heading)*speed*.15,Math.sin(heading)*speed*.1];'+
   'const world63OwnerPlay=true,car=true,drivingRegistered=null,hijackedCar=null,drivenStreetStyle=()=>"sedan",isSpecialStreetShape=()=>false,roadTrip=null,scene=null,drawingLandscape=false,yaw=0,perspective=false,indoor=()=>false,flatTrainCabin=()=>false,angle=()=>0,$=id=>document.getElementById(id),w=390,h=844,scale=1.5;'+
   'let x=sample.from.x,y=sample.from.y,heading=sample.from.heading,bodyYaw=heading,throttle=0,yawRate=0,reverse=false,brakeUntil=0,contactUntil=0,trafficContact=null,driveCameraContactUntil=0,contactSequence=0,now=0,cam,events=0,messages=0;const performance={now:()=>now},tell=()=>messages++,CustomEvent=class{},roadContactEpisodes=createRoadContactEpisodes(),drivingLook=createDrivingLook();'+
   p.tunnel+'\\n'+p.local+'\\n'+
   'const body=localRoadBody(sample.v),roadBodies=[body],roadWalkers=[];'+p.physical+'\\n'+
   'function render(time,speed,back){let t=now=time;throttle=speed;reverse=back;'+p.sample+'\\n'+
   'ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,w,h);ctx.save();cam.apply(ctx);const screen=ctx.getTransform().transformPoint(new DOMPoint(body.x,body.y));drawTraffic(ctx,[sample.v],t);ctx.restore();return {lead:[driveLookX,driveLookY],px:[screen.x,screen.y],x,y,speed:throttle,reverse}}'+
   'function physical(time,to,speed=300){now=time;throttle=speed;yawRate=1;const hit=carContactAt(to.x,to.y,heading);if(hit){const old=canvas.dispatchEvent;canvas.dispatchEvent=()=>{events++;return true};try{stopOnVehicleContact(hit)}finally{canvas.dispatchEvent=old}}return {hit:hit?.route??null,throttle,yawRate,brakeUntil,contactSequence,events,messages,x,y,driveCameraContactUntil}}'+
   'function reverseFrame(dt){const surface=driveSurface(world.at(x,y),x,y),motion=streetMotion(throttle,dt,gas,false,156*(driveSurfaceSpeed(surface)||1),accel,heading);throttle=motion.speed;for(let remaining=motion.distance;remaining>0;remaining-=4){const len=Math.min(remaining,4),a=-len*Math.cos(heading),b=-len*Math.sin(heading),t=world.at(x,y),[dx,dy]=surface==="paved"?laneStepWithinDistance(a,b,(u,v)=>followLane(t,x-t.x,y-t.y,u,v)):[a,b];if(!clearDriveHull(world,model,x+dx,y+dy,heading)||carContactAt(x+dx,y+dy,heading))throw Error("original legal reverse check");x+=dx;y+=dy}return {x,y,speed:throttle}}'+
   'return {render,physical,reverseFrame,body};');
  result[kind]=[];
  for(const sample of proof){
   const a=make({world,model,accel,gas,canvas,ctx,roadVehicleFootprint,roadVehicleContact,createRoadContactEpisodes,drawTraffic,clearDriveHull,driveSurface,driveSurfaceSpeed,coreX,coreY,camera,rail,express,arterialHalf,followLane,streetMotion,laneStepWithinDistance,sample});
   if(!clearDriveHull(world,model,sample.from.x,sample.from.y,sample.from.heading))throw Error('original signed safe hull unavailable');
   let prior;for(let t=0;t<=1200;t+=16)prior=a.render(t,300,false);
   const impact=a.physical(1216,sample.to),frame=a.render(1216,0,false);
   if(impact.hit!==sample.v.route||impact.throttle!==0||impact.yawRate!==0)throw Error('real moving collision missing: '+JSON.stringify(impact));
   const diff=(p,q)=>Math.hypot(p.px[0]-q.px[0],p.px[1]-q.px[1]);
   const first=diff(prior,frame);
   let maxImpact=first,held120=first===0,last=frame;
   for(let t=1232;t<=1840;t+=16){const q=a.render(t,0,false),d=diff(q,last);if(t<1336&&d>1e-8)held120=false;maxImpact=Math.max(maxImpact,d);last=q}
   const repeat=a.physical(1856,sample.to),after=a.render(1856,0,false),repeatShift=diff(last,after);last=after;
   let reverseMotion={x:impact.x,y:impact.y,speed:0},reversePeak=0;
   for(let t=1872;t<=3472;t+=16){reverseMotion=a.reverseFrame(.016);const q=a.render(t,reverseMotion.speed,true);reversePeak=Math.max(reversePeak,diff(q,last));last=q;}
   const ahead=-Math.cos(sample.from.heading)*last.lead[0]-Math.sin(sample.from.heading)*last.lead[1];
   result[kind].push({route:sample.v.route,impact,repeat,first,maxImpact,held120,repeatShift,reverseMotion,reversePeak,ahead,finalLead:last.lead});
  }
 }
 window.result=result;
})().catch(e=>window.fail=String(e.stack||e));`;
const server=createServer((req,res)=>{const u=new URL(req.url,'http://127.0.0.1');if(u.pathname==='/fixture')return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({proof,frags}));if(u.pathname==='/')return res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><html data-nation="63"><meta name=viewport content="width=device-width,initial-scale=1"><canvas id=scene width=390 height=844></canvas><button id=orbit></button><script type=module>'+code+'</script>');if(u.pathname.startsWith('/site/')){try{return res.writeHead(200,{'Content-Type':'application/javascript'}).end(readFileSync(join(root,u.pathname.slice(6))))}catch{}}res.writeHead(404).end()});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
try{const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.result||window.fail,null,{timeout:45000});const {result,fail}=await page.evaluate(()=>({result:window.result,fail:window.fail}));assert.ok(!fail,fail);
 for(let i=0;i<proof.length;i++){const o=result.old[i],n=result.candidate[i];assert.equal(o.route,n.route);assert.ok(o.first>3,'real old collision camera moves immediately');assert.equal(n.first,0);assert.equal(n.held120,true);assert.ok(n.maxImpact<=3.001);
  const physical=({driveCameraContactUntil,...r})=>r;assert.deepEqual(physical(o.impact),physical(n.impact));assert.deepEqual(physical(o.repeat),physical(n.repeat));assert.equal(n.impact.events,1);assert.equal(n.repeat.events,1);assert.equal(n.impact.driveCameraContactUntil,n.repeat.driveCameraContactUntil);
  assert.deepEqual(o.reverseMotion,n.reverseMotion);assert.ok(o.ahead<0&&n.ahead>10,'true reverse camera now looks along travel');console.log(JSON.stringify({route:o.route,initialOld:o.first,initialNew:n.first,peakOld:o.maxImpact,peakNew:n.maxImpact,held120:n.held120,oldAhead:o.ahead,newAhead:n.ahead,repeat:n.repeat.events,actualFinal:n.reverseMotion,contactPoint:[n.impact.x,n.impact.y]}));
 }
}finally{await browser.close();server.close()}