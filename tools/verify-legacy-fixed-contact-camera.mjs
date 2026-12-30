import assert from'node:assert/strict';
import{readFileSync}from'node:fs';
import{createHash}from'node:crypto';import{pathToFileURL}from'node:url';import{join}from'node:path';import{createRequire}from'node:module';import{createServer}from'node:http';
const {chromium}=createRequire(import.meta.url)('playwright'),root=process.env.XILE_FIXED_CAMERA_SITE,hostPath=process.env.XILE_FIXED_CAMERA_HOST;
assert.ok(root&&hostPath,'XILE_FIXED_CAMERA_SITE and XILE_FIXED_CAMERA_HOST must specify exact R1122 native/public inputs');
const manifest=JSON.parse(readFileSync(process.env.XILE_FIXED_CAMERA_MANIFEST||new URL('../development/world63-legacy-fixed-contact-camera-packed-patch.json',import.meta.url),'utf8')),sha=s=>createHash('sha256').update(s).digest('hex'),read=p=>readFileSync(p,'utf8');
for(const [n,v]of Object.entries(manifest.nativeInputs))assert.equal(sha(read(join(root,n))),v,n);
const apply=(data,v)=>{assert.equal(sha(data),v.before);let out=data;for(const [a,b]of v.edits){assert.equal(out.split(a).length,2,v.asset);out=out.replace(a,b)}assert.equal(sha(out),v.after);let reverse=out;for(const [a,b]of [...v.edits].reverse()){assert.equal(reverse.split(b).length,2,v.asset);reverse=reverse.replace(b,a)}assert.equal(reverse,data);return out;};
const oldHost=read(hostPath),newHost=apply(oldHost,manifest.variants[0]),oldGround=read(join(root,'city2d-drive-ground.js')),newGround=apply(oldGround,manifest.variants[1]);
assert.match(newHost,/city2d-drive-ground\.js\?v=[^']+-legacy-drive-query-reuse-r1102-v1-legacy-fixed-camera-r1120-v1'/);
const native=n=>import(pathToFileURL(join(root,n)).href);
const {region,simulate}=await native('city2d-region.js'),{expand}=await native('city2d-roam.js'),{streetTop,streetInset}=await native('city2d-grid.js'),{models}=await native('city2d-vehicles.js');
const A=await native('city2d-drive-ground.js'),B=await import('data:text/javascript;base64,'+Buffer.from(newGround.replace(/from '(\.\/[^']+)'/g,(_m,p)=>"from '"+new URL(p,pathToFileURL(join(root,'city2d-drive-ground.js'))).href+"'")).toString('base64'));
const {streetDriveBoxes,clearDriveHull,approachDriveFixture,driveSurface,driveSurfaceSpeed}=A;
const world=expand(region(simulate(0)),0,()=>{}),model=models.sedan,actual=[];
for(const [i,j]of [[9412,11583],[9468,11569],[9563,11584],[9396,11557],[10645,10695],[9422,11574],[9481,11575]]){
 const tile=world.at(i*840+420,streetTop(j)+streetInset(j)+280);if(!tile)continue;let found;
 for(const box of streetDriveBoxes(tile)){const [u,v,w,h]=box;if(![u,v,w,h].every(Number.isFinite)||w>50||h>50)continue;
  const cx=tile.x+u+w/2,cy=tile.y+v+h/2;
  for(let n=0;n<4&&!found;n++){const angle=n*Math.PI/2,c=Math.cos(angle),s=Math.sin(angle),boxHalf=n%2?h/2:w/2;
   for(const gap of [.2,1.2,2.2,3.2]){
    const from={x:cx-c*(model[0]+boxHalf+gap),y:cy-s*(model[0]+boxHalf+gap),heading:angle},to={x:from.x+c*4,y:from.y+s*4,heading:angle},escape={x:from.x-c*20,y:from.y-s*20,heading:angle};
    if(!driveSurfaceSpeed(driveSurface(world.at(from.x,from.y),from.x,from.y))||!clearDriveHull(world,model,from.x,from.y,angle)||clearDriveHull(world,model,to.x,to.y,angle)||!clearDriveHull(world,model,escape.x,escape.y,angle))continue;
    const stopped=approachDriveFixture(world,model,from,to,q=>clearDriveHull(world,model,q.x,q.y,q.heading));if(!stopped)continue;
    // Verify the normal legal pose does not already overlap the fixture.
    const again={x:stopped.x+c*4,y:stopped.y+s*4,heading:angle},second=approachDriveFixture(world,model,stopped,again,q=>clearDriveHull(world,model,q.x,q.y,q.heading));
    if(!second||Math.hypot(second.x-stopped.x,second.y-stopped.y)>.001)continue;
    found={i,j,box,fixture:[cx,cy],from,to,stopped,again,escape,surface:driveSurface(world.at(from.x,from.y),from.x,from.y)};break;
   }
  }
  if(found)break;
 }
 if(found){actual.push(found);}
 if(actual.length>=3)break;
}
assert.ok(actual.length>=3);
const proof=actual;assert.ok(proof.length>=3);
// The observer receives exact current measured absolute collision boxes;
// ordinary and excluded existing callers still get exactly the same step.
const counted=(Ground)=>{let n=0;const q={...world,at(x,y){n++;return world.at(x,y)}};for(let i=0;i<1000;i++){const {from}=proof[i%proof.length];assert.ok(Ground.clearDriveHull(q,model,from.x,from.y,from.heading))}return n};
assert.equal(counted(A),18000);assert.equal(counted(B),18000);
for(const f of proof){
 const {from,to,stopped,escape,box}=f;let measured=null,invalid=0;
 const permitted=q=>A.clearDriveHull(world,model,q.x,q.y,q.heading);
 const original=A.approachDriveFixture(world,model,from,to,permitted),candidate=B.approachDriveFixture(world,model,from,to,permitted,q=>measured=q);
 assert.deepEqual(candidate,original);assert.deepEqual(candidate,stopped);assert.ok(measured instanceof Map&&measured.size>0);
 const tile=world.at(f.fixture[0],f.fixture[1]),id=[tile.x+box[0],tile.y+box[1],box[2],box[3]].join(':');
 assert.ok(measured.has(id),'exact real physical fixture ID');
 assert.equal(B.approachDriveFixture(world,model,to,from,permitted,()=>invalid++),null);assert.equal(invalid,0);
 assert.equal(B.approachDriveFixture(world,model,escape,{...escape,x:escape.x+4*Math.cos(escape.heading),y:escape.y+4*Math.sin(escape.heading)},permitted,()=>invalid++),null);assert.equal(invalid,0);
}
console.log(JSON.stringify({actualGroundChecks:1000,oldLookups:18000,newLookups:18000,fixtures:proof.map(f=>[f.i,f.j,f.surface])}));
const part=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert.ok(i>=0&&j>i,a);return s.slice(i,j)},frags={};
for(const [kind,src]of [['old',oldHost],['candidate',newHost]]){
 const observation=src.split('\n').find(l=>l.includes('fixedFixtureCue?.observe(drivenStreetModel()')||l.includes('fixedFixtureCue.observe(drivenStreetModel()'));
 frags[kind]={body:part(src,'function inTunnel(','let roadTrip=null,roadPosting=false;'),physical:src.slice(src.indexOf('       let movingContact=null'),src.indexOf('       throttle=0;break',src.indexOf('       let movingContact=null'))),sample:part(src,'  const [driveLookX,driveLookY]','  const shake=armory?.cameraShake?.();'),observation:observation??''};
}
const browserCode=`(async()=>{
 const [R,W,T,grid,orbit,corridor,network,V,streets,projection,oldD,newD]=await Promise.all(['city2d-region','city2d-roam','city2d-traffic','city2d-grid','city2d-orbit','city2d-corridors','city2d-network','city2d-vehicles','city2d-streets','city2d-projection','city2d-drive-ground','city2d-drive-ground-fixed-candidate'].map(n=>import('/site/'+n+'.js')));
 const {proof,frags}=await(await fetch('/fixture')).json(),world=W.expand(R.region(R.simulate(0)),0,()=>{}),{coreX,coreY}=grid,{rail,express}=corridor,{arterialHalf}=network,{onRoad}=streets,{camera}=orbit,{createDrivingLook}=projection,model=V.models.sedan,canvas=document.getElementById('scene'),ctx=canvas.getContext('2d'),result={};
 for(const [kind,f,ground]of [['old',frags.old,oldD],['candidate',frags.candidate,newD],['oldHostNewGround',frags.old,newD],['newHostOldGround',frags.candidate,oldD]]){
  const resultCases=[];
  const make=new Function('api', 'const {world,model,from,point,ground,coreX,coreY,rail,express,arterialHalf,onRoad,createDrivingLook,camera,canvas,ctx,drawTraffic,civilController}=api,{clearDriveHull,easingDriveHull,waterHullClear,approachDriveFixture}=ground;'+
   'const world63OwnerPlay=true,ruralTerrain=false,coastService=false,drivenStreetModel=()=>model,carContactAt=()=>null,stopOnVehicleContact=()=>{throw Error("no moving car")};'+
   'const car=true,roadTrip=null,scene=null,drawingLandscape=false,yaw=0,perspective=false,indoor=()=>false,drivingRegistered=null,drivenStreetStyle=()=>"sedan",isSpecialStreetShape=()=>false,flatTrainCabin=()=>false,angle=()=>0,reverse=false,w=390,h=844,scale=1.5;'+
   'const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), $=id=>document.getElementById(id),drivingLook=createDrivingLook(),garage={distance:0},fixedFixtureCue=ground.createDriveFixtureCue?.()??null;'+
   'let x=from.x,y=from.y,heading=from.heading,bodyYaw=heading,hullAngle=heading,now=0,throttle=0,brakeUntil=0,staticContactUntil=0,driveCameraContactUntil=0,messages=0,wheelRoll=0,direction=1,nx,ny,cam;const performance={now:()=>now},tell=()=>messages++;'+
   f.body+'\\n'+
   'return {paint(time,speed){let t=now=time;throttle=speed;'+f.sample+'\\n'+
   'ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,w,h);ctx.save();cam.apply(ctx);const p=ctx.getTransform().transformPoint(new DOMPoint(...point));drawTraffic(ctx,[{x,y,angle:heading,shape:"sedan",color:"#37669b",spin:0}],t);ctx.restore();return {px:[p.x,p.y],lead:[driveLookX,driveLookY]}},'+
   'probe(time,p,q){now=time;x=p.x;y=p.y;nx=q.x;ny=q.y;hullAngle=p.heading;throttle=220;if(clearRoad(nx,ny,hullAngle,false,true,hullAngle))throw Error("no actual fixed fixture");'+f.observation+'\\n'+f.physical+'\\n'+
   'throttle=0;return {x,y,throttle,messages,brakeUntil,staticContactUntil,driveCameraContactUntil,distance:garage.distance,wheelRoll};},observe(p){x=p.x;y=p.y;bodyYaw=p.heading;'+f.observation+'},reset(){fixedFixtureCue?.reset();drivingLook.reset();driveCameraContactUntil=0}}');
  for(const p of proof){
   const {from,to,stopped,again,escape}=p,opts={world,model,from,point:p.fixture,ground,coreX,coreY,rail,express,arterialHalf,onRoad,createDrivingLook,camera,canvas,ctx,drawTraffic:T.drawTraffic,civilController:true};
   const h=make(opts),speed=Math.min(220,660*ground.driveSurfaceSpeed(p.surface)),dist=(u,v)=>Math.hypot(u.px[0]-v.px[0],u.px[1]-v.px[1]);
   let before;for(let t=0;t<=1200;t+=16)before=h.paint(t,speed);
   const first=h.probe(1216,from,to),frame=h.paint(1216,0),initial=dist(before,frame);let max=initial,held=initial===0,last=frame;
   for(let t=1232;t<=1824;t+=16){const n=h.paint(t,0),d=dist(last,n);if(t<1336&&d>1e-8)held=false;max=Math.max(max,d);last=n}
   const repeated=h.probe(1840,stopped,again),after=h.paint(1840,0),repeatedShift=dist(last,after);h.observe(escape);const returned=h.probe(2500,from,to);h.reset();const reset=h.probe(3200,from,to);
   const excluded=make({...opts,civilController:false}),priorExcluded=excluded.probe(1216,from,to),againExcluded=excluded.probe(1840,stopped,again);
   resultCases.push({i:p.i,j:p.j,surface:p.surface,initial,max,held,first,repeated,repeatedShift,returned,reset,excluded:[priorExcluded,againExcluded]});
  }
  result[kind]=resultCases;
 }
 const graph=[];
 for(const host of ['old','candidate'])for(const ground of ['old','candidate']){
  const module=await import('/mixed/'+host+'/'+ground+'/probe.mjs'),p=proof[0];
  const legal=module.clearDriveHull(world,model,p.from.x,p.from.y,p.from.heading),stopped=module.approachDriveFixture(world,model,p.from,p.to,q=>module.clearDriveHull(world,model,q.x,q.y,q.heading));
  graph.push({host,ground,ready:module.cueReady,legal,stopped});
 }
 result.graph=graph;window.result=result;
})().catch(e=>window.fail=String(e.stack||e));`;
// Resolve the exact original production entry import declarations under each
// mixed asset context. The candidate namespace and original named imports
// must request one and the same versioned ground URL.
const graphSources={},groundUrls={};
for(const [kind,src]of [['old',oldHost],['candidate',newHost]]){
 const lines=src.split('\n').filter(l=>l.startsWith('import ')&&l.includes('city2d-drive-ground.js'));
 assert.ok(lines.length===1||lines.length===2);
 const urls=lines.map(l=>l.match(/from '([^']+)'/)[1]);assert.ok(urls.every(u=>u===urls[0]));
 groundUrls[kind]=urls[0].replace(/^\.\//,'');
 const traffic=src.split('\n').find(l=>l.startsWith('import ')&&l.includes('createRoadClearance,createRoadContactEpisodes'));
 const decl=src.split('\n').find(l=>l.startsWith('const keepRoadClear=createRoadClearance(),roadContactEpisodes=createRoadContactEpisodes()'));
 assert.ok(traffic&&decl);
 const trafficUrl=traffic.match(/from '([^']+)'/)[1];
 graphSources[kind]=lines.join('\n')+'\nimport {createRoadClearance,createRoadContactEpisodes} from '+JSON.stringify(trafficUrl)+';\n'+decl+'\nexport const cueReady=typeof fixedFixtureCue!=="undefined"&&fixedFixtureCue!==null;export {clearDriveHull,approachDriveFixture};';
}
const graphRequests=new Map();
const server=createServer((req,res)=>{const u=new URL(req.url,'http://127.0.0.1');const mixed=u.pathname.match(/^\/mixed\/(old|candidate)\/(old|candidate)\/(.+)$/);if(mixed){const [,host,ground,file]=mixed;if(file==='probe.mjs')return res.writeHead(200,{'Content-Type':'application/javascript'}).end(graphSources[host]);if(file==='city2d-drive-ground.js'){const key=host+'/'+ground+'/'+file+u.search;graphRequests.set(key,(graphRequests.get(key)??0)+1);return res.writeHead(200,{'Content-Type':'application/javascript'}).end(ground==='old'?oldGround:newGround)}try{return res.writeHead(200,{'Content-Type':'application/javascript'}).end(readFileSync(join(root,file)))}catch{return res.writeHead(404).end()}}if(u.pathname==='/fixture')return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({proof,frags}));if(u.pathname==='/')return res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><html data-nation="63"><meta name=viewport content="width=device-width,initial-scale=1"><canvas id=scene width=390 height=844></canvas><button id=orbit></button><script type=module>'+browserCode+'</script>');if(u.pathname==='/site/city2d-drive-ground-fixed-candidate.js')return res.writeHead(200,{'Content-Type':'application/javascript'}).end(newGround);if(u.pathname.startsWith('/site/')){try{return res.writeHead(200,{'Content-Type':'application/javascript'}).end(readFileSync(join(root,u.pathname.slice(6))))}catch{}}res.writeHead(404).end()});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
try{const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.result||window.fail,null,{timeout:90000});const {result,fail}=await page.evaluate(()=>({result:window.result,fail:window.fail}));assert.ok(!fail,fail);
 const physical=({messages,driveCameraContactUntil,...state})=>state;
 assert.equal(result.graph.length,4);
 for(const q of result.graph){assert.equal(q.ready,q.host==='candidate'&&q.ground==='candidate');assert.equal(q.legal,true);assert.deepEqual(q.stopped,proof[0].stopped);assert.equal(graphRequests.get(q.host+'/'+q.ground+'/'+groundUrls[q.host]),1,'exact namespace/named same URL fetched once');}
 console.log(JSON.stringify({mixedEntryGraphs:result.graph}));
 for(let i=0;i<proof.length;i++){const o=result.old[i],n=result.candidate[i];assert.deepEqual(result.oldHostNewGround[i],o,'old host/new ground must retain old physical and camera presentation');assert.deepEqual(result.newHostOldGround[i],o,'new host/old ground must fall back to original physical and camera presentation');assert.ok(o.initial>3);assert.equal(n.initial,0);assert.equal(n.held,true);assert.ok(n.max<=3.001);
  for(const phase of ['first','repeated','returned','reset'])assert.deepEqual(physical(o[phase]),physical(n[phase]),phase+' unchanged actual physical stop');
  assert.equal(o.first.messages,1);assert.equal(o.repeated.messages,2);assert.equal(n.first.messages,1);assert.equal(n.repeated.messages,1);assert.equal(n.first.driveCameraContactUntil,n.repeated.driveCameraContactUntil);assert.equal(n.returned.messages,2);assert.equal(n.reset.messages,3);assert.deepEqual(n.excluded,o.excluded);
  console.log(JSON.stringify({i:n.i,j:n.j,surface:n.surface,oldImpact:o.initial,newImpact:n.initial,oldPeak:o.max,newPeak:n.max,repeat:[o.repeated.messages,n.repeated.messages],samePhysical:true,first:[n.first.x,n.first.y],renewedOnTrueSeparation:n.returned.driveCameraContactUntil,reset:new Date(0).getTime()+n.reset.driveCameraContactUntil}));
 }
}finally{await browser.close();server.close()}

