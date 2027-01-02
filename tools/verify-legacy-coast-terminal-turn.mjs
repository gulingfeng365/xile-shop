import assert from 'node:assert/strict';
import{readFileSync}from'node:fs';import{createHash}from'node:crypto';import{pathToFileURL}from'node:url';import{join}from'node:path';import{createRequire}from'node:module';import{createServer}from'node:http';
import {once} from 'node:events';
const {chromium}=createRequire(import.meta.url)('playwright'),root=process.env.XILE_COAST_TURN_SITE,hostPath=process.env.XILE_COAST_TURN_HOST;
assert.ok(root&&hostPath,'XILE_COAST_TURN_SITE and XILE_COAST_TURN_HOST must identify exact current public legacy assets');
const manifest=JSON.parse(readFileSync(process.env.XILE_COAST_TURN_MANIFEST||new URL('../development/world63-legacy-coast-terminal-turn-packed-patch.json',import.meta.url),'utf8')),read=p=>readFileSync(p,'utf8'),sha=s=>createHash('sha256').update(s).digest('hex');
for(const [n,h]of Object.entries(manifest.nativeInputs))assert.equal(sha(read(join(root,n))),h,n);
const apply=(data,v)=>{assert.equal(sha(data),v.before);let z=data;for(const [a,b]of v.edits){assert.equal(z.split(a).length,2,v.asset);z=z.replace(a,b)}assert.equal(sha(z),v.after);let rev=z;for(const [a,b]of [...v.edits].reverse()){assert.equal(rev.split(b).length,2,v.asset);rev=rev.replace(b,a)}assert.equal(rev,data);return z};
const oldHost=read(hostPath),host=apply(oldHost,manifest.variants[0]),ambientPath=join(root,'city2d-ambient-motion.js'),raw=apply(read(ambientPath),manifest.variants[1]);
assert.ok(host.includes('legacy-drive-query-reuse-r1102-v1-local-contact-pose-r1119-v1-coast-turn-r1124-v1'));
assert.ok(host.includes('fixedGroundExtras.createDriveFixtureCue?.()??null'));
const ambientImport = /\bfrom\s+['"](\.\/city2d-ambient-motion\.js\?[^'"]+)['"]/g;
const importRefs = source => [...source.matchAll(ambientImport)].map(match => match[1]);
const oldRefs = importRefs(oldHost);
const candidateRefs = importRefs(host);
assert.equal(oldRefs.length, 1, 'published host has one ambient dependency');
assert.deepEqual(candidateRefs, [oldRefs[0].replace(/-local-contact-pose-r1119-v1$/, '-local-contact-pose-r1119-v1-coast-turn-r1124-v1')]);
assert.notEqual(candidateRefs[0], oldRefs[0], 'changed bytes require a fresh module URL');
const candidateImport = new URL(candidateRefs[0], 'https://preview.invalid/site/city2d.js');
const native=n=>import(pathToFileURL(join(root,n)).href);
const {region,simulate}=await native('city2d-region.js'),{expand}=await native('city2d-roam.js'),{streetTop,streetInset,streetRow,localLane}=await native('city2d-grid.js');
const {coastFerryStops}=await native('city2d-coast-ferry.js'),{clearDriveHull,waterHullClear,sweptDriveGround,driveWater}=await native('city2d-drive-ground.js'),{crossing,instruction}=await native('city2d-junction.js'),{onRoad}=await native('city2d-streets.js');
const T=await native('city2d-traffic.js'),{createAmbientMotion:oldMotion}=await native('city2d-ambient-motion.js');
const linked=raw.replace(/from '(\.\/[^']+)'/g,(_m,p)=>"from '"+new URL(p,pathToFileURL(ambientPath)).href+"'");
const {createAmbientMotion:newMotion}=await import('data:text/javascript;base64,'+Buffer.from(linked).toString('base64'));
const world=expand(region(simulate(0)),0,()=>{}),tile=(i,j)=>world.at(i*840+420,streetTop(j)+streetInset(j)+280);
const code=raw.slice(raw.indexOf('const coastTurns=new WeakMap();'),raw.indexOf('function parkApproach('));assert.ok(code.includes('coastTurnApproach'));
const ordinaryStreet=car=>!!car&&!car.bus&&!car.parked&&!car.selfParked&&!car.depotKey&&/^(?:[hv][0-9]+\/-?[0-9]+|a[0-9]+\/-?[0-9]+\/[0-9]+)\/-?1$/.test(car.route);
const approach=new Function('ordinaryStreet','localLane','driveWater','onRoad','clearDriveHull',code+'\nreturn coastTurnApproach')(ordinaryStreet,localLane,driveWater,onRoad,clearDriveHull);
const cases=[];
for(const s of coastFerryStops){const i=Math.floor(s.x/840),j=streetRow(s.landY),maybe=new Map();
 for(let a=-4;a<=4;a++)for(let b=-3;b<=4;b++){const q=tile(i+a,j+b);if(q?.zone!=='coast')continue;
  for(let time=0;time<=4000;time+=100){for(const v of T.flows(q,time,null,q.fourLane?new Set([q.key]):null,world)){if(!ordinaryStreet(v))continue;const body=T.roadVehicleFootprint(v),t=world.at(v.x,v.y);if(!body||!waterHullClear(world,[body.halfLength,body.halfWidth],v.x,v.y,v.angle))continue;
   const turn=approach(world,t,v,body,true);if(!turn?.coast||turn.at<turn.approach-100||turn.at>turn.entry+4)continue;
   if(!maybe.has(v.route))maybe.set(v.route,{name:s.name,i:i+a,j:j+b,time,v,turn});
  }}
 }
 const rows=[...maybe.values()];console.log(JSON.stringify({name:s.name,count:rows.length,examples:rows.slice(0,5).map(r=>({i:r.i,j:r.j,time:r.time,route:r.v.route,turn:r.turn,shape:r.v.shape}))}));cases.push(...rows);
}

const proof=cases;assert.ok(proof.length>0);const fp=v=>({...T.roadVehicleFootprint(v),route:v.route,level:T.replayRoadLevel(world,v),kind:v.bus?'bus':'car'});
const resumeGround=(from,to,b)=>sweptDriveGround({...from,heading:from.angle},{...to,heading:to.angle},(x,y,a)=>{const t=world.at(x,y);return t&&!t.place?.bend&&!t.avenue&&!t.network?.tunnel&&!t.lake&&clearDriveHull(world,[b.halfLength,b.halfWidth],x,y,a)});
const result=[],visualTraces=new Map();
for(const [kind,createAmbientMotion]of [['old',oldMotion],['new',newMotion]])for(const s of coastFerryStops){const i=Math.floor(s.x/840),j=streetRow(s.landY),tiles=[];
 for(let u=i-2;u<=i+2;u++)for(let v=j-2;v<=j+3;v++){const t=tile(u,v);if(t)tiles.push(t)}
 const view={left:s.x-1500,right:s.x+1500,top:s.landY-1200,bottom:s.landY+1800},visible=v=>v.x>view.left-120&&v.x<view.right+120&&v.y>view.top-120&&v.y<view.bottom+120;
 const wide=new Set(tiles.filter(q=>q.fourLane).map(q=>q.key)),motion=createAmbientMotion(),queue=T.junctionTraffic(),clear=T.createRoadClearance(),known=new Map(),targets=new Map(),turns=new Map(),main=new Map();
 const ordinary=v=>!v.bus&&!v.parked&&!v.depotKey&&!v.selfParked&&/^[hv][0-9]/.test(v.route);
 const candidates=proof.filter(q=>q.name===s.name),geometric=new Map(candidates.map(q=>[q.v.route,q.turn]));
 const roadY=streetTop(j)+streetInset(j)+280;
 function turnFor(v){if(!/^v\d+\/-?\d+\/-1$/.test(v.route))return null;const col=Number(v.route.slice(1).split('/')[0]),p=candidates.find(q=>q.i===col);return p?.turn||null}
 let wet=0,overlaps=0,maxStep=0,reverse=0,disappeared=0,turnHull=0;
 const bodyVisible=b=>{const wx=Math.abs(b.c)*b.halfLength+Math.abs(b.s)*b.halfWidth,wy=Math.abs(b.s)*b.halfLength+Math.abs(b.c)*b.halfWidth;if(b.x+wx<=view.left||b.x-wx>=view.right||b.y+wy<=view.top||b.y-wy>=view.bottom)return false;const a=(view.right-view.left)/2,e=(view.bottom-view.top)/2,dx=view.left+a-b.x,dy=view.top+e-b.y;return Math.abs(dx*b.c+dy*b.s)<b.halfLength+a*Math.abs(b.c)+e*Math.abs(b.s)&&Math.abs(-dx*b.s+dy*b.c)<b.halfWidth+a*Math.abs(b.s)+e*Math.abs(b.c)};
 for(let ms=0;ms<=40000;ms+=50){const rules=new Map(tiles.map(q=>{const n=crossing(q);return[q,n&&{node:n,...instruction(n,ms*50,[],[],ms)}]}).filter(([,v])=>v));
  const nominal=tiles.flatMap(q=>T.flows(q,ms,null,wide,world));
  const out=motion(clear(queue(nominal,rules,ms,world,visible),[],ms,fp,null,world),ms,{world,viewport:view,footprint:fp,solid:[],canAdvance:T.ordinaryApproachGuard(rules),isVisible:visible,resumeGround});
  const bodies=out.map(fp);
  for(const [n,v]of out.entries()){if(!ordinary(v))continue;const b=bodies[n],prev=known.get(v.route),visibleNow=bodyVisible(b);
   if(!visibleNow&&!prev?.last)continue;
   if(prev?.last){const step=Math.hypot(v.x-prev.last.x,v.y-prev.last.y);maxStep=Math.max(maxStep,step);if((v.x-prev.last.x)*Math.cos(prev.last.angle)+(v.y-prev.last.y)*Math.sin(prev.last.angle)<-.02)reverse++}
   if(!waterHullClear(world,[b.halfLength,b.halfWidth],v.x,v.y,v.angle))wet++;
   const dwell=prev?.last&&Math.hypot(v.x-prev.last.x,v.y-prev.last.y)<.01?(prev.dwell??0)+50:0;
   known.set(v.route,{last:v,ms,dwell});
   const turn=turnFor(v);
   if(kind==='new'&&turn&&ms%250===0&&Math.abs(v.x-turn.x)<500&&Math.abs(v.y-turn.y)<500&&result.some(r=>r.kind==='old'&&r.name===s.name&&r.targets.some(q=>q.stall&&q.route===v.route))){
    const trace=visualTraces.get(v.route)??{route:v.route,nodeX:turn.x,nodeY:turn.y,frames:[]};trace.frames.push({v,ms});visualTraces.set(v.route,trace);
   }
   if(v.parkTurn?.coast){turnHull++;assert.ok(clearDriveHull(world,[b.halfLength,b.halfWidth],v.x,v.y,v.angle)&&onRoad(world.at(v.x,v.y),v.x,v.y),'actual certified dry right-turn full hull');}
   if(turn&&Math.abs(v.y-turn.y)<400&&Math.abs(v.x-turn.x)<500){
    const old=targets.get(v.route)??{route:v.route,shape:v.shape,first:ms,maxDwell:0},canForward=waterHullClear(world,[b.halfLength,b.halfWidth],v.x,v.y-1,v.angle);
    old.maxDwell=Math.max(old.maxDwell,dwell);if(v.axis===1&&v.d===-1&&dwell>=15000&&!canForward)old.stall={x:v.x,y:v.y,ms,dwell};
    targets.set(v.route,old);
    if(v.axis===0&&v.d===1&&Math.abs(v.y-turn.y-36)<3&&v.x-b.halfLength>turn.x+124)turns.set(v.route,{x:v.x,y:v.y,ms});
    for(let m=0;m<bodies.length;m++)if(m!==n&&bodies[m].level===b.level&&T.stationaryRoadOverlap(b,bodies[m]))overlaps++;
   }
   if(v.route.startsWith('h'+j+'/')&&v.axis===0&&Math.abs(v.y-roadY)<100){const r=main.get(v.route)??{first:v.x,d:v.d};r.last=v.x;main.set(v.route,r)}
  }
  for(const [id,p]of known){if(p.ms===ms||!p.last)continue;if(bodyVisible(fp(p.last)))disappeared++;p.last=null}
 }
 const out={kind,name:s.name,wet,overlaps,maxStep,reverse,disappeared,turnHull,targets:[...targets.values()],turns:[...turns],mainThrough:[-1,1].map(d=>[...main.values()].filter(r=>r.d===d&&(r.last-r.first)*d>350).length)};
 console.log(JSON.stringify(out));result.push(out);
}
const old=result.filter(q=>q.kind==='old'),fresh=result.filter(q=>q.kind==='new');for(let n=0;n<old.length;n++){const a=old[n],b=fresh[n];assert.ok(a.targets.some(v=>v.stall));assert.ok(b.turns.length>0,'actual same original right turn should pass');assert.ok(b.turnHull>0);assert.equal(b.wet+b.overlaps+b.reverse+b.disappeared,0);assert.ok(b.maxStep<=31);assert.ok(b.mainThrough.every(x=>x>=2));for(const v of a.targets.filter(v=>v.stall))assert.ok(b.turns.some(([id])=>id===v.route),v.route+' visible original stuck vehicle must actually turn, not be removed');}

{
 const stop = coastFerryStops[0];
 const column = Math.floor(stop.x/840), row = streetRow(stop.landY);
 const tiles = [];
 for (let u=column-2;u<=column+2;u++) {
  for (let v=row-2;v<=row+3;v++) {
   const currentTile = tile(u,v);
   if (currentTile) tiles.push(currentTile);
  }
 }
 const focus = tile(15912,2092);
 const route = 'v15912/2092/-1';
 const obstacle = {
  x:focus.x+630,y:focus.y+280+focus.dy+localLane/2,halfLength:40,halfWidth:26,c:1,s:0,
  level:'surface',kind:'car',parked:true,route:'parked-coast-fixture',
 };
 const clearAtMs = 12_000;
 const wide = new Set(tiles.filter(t=>t.fourLane).map(t=>t.key));
 const view = {left:stop.x-1500,right:stop.x+1500,top:stop.landY-1200,bottom:stop.landY+1800};
 const visible = car=>car.x>view.left-120&&car.x<view.right+120&&car.y>view.top-120&&car.y<view.bottom+120;
 const move = newMotion(), queue = T.junctionTraffic(), clear = T.createRoadClearance();
 let previous, completedAtMs, stoppedFrames=0;
 for (let ms=0;ms<=24_000;ms+=50) {
  const solid = ms<clearAtMs ? [obstacle] : [];
  const rules = new Map(tiles.flatMap(t=>{
   const node = crossing(t);
   return node ? [[t,{node,...instruction(node,ms*50,[],[],ms)}]] : [];
  }));
  const nominal = tiles.flatMap(t=>T.flows(t,ms,null,wide,world));
  const cleared = clear(queue(nominal,rules,ms,world,visible),solid,ms,fp,null,world);
  const cars = move(cleared,ms,{world,viewport:view,footprint:fp,solid,canAdvance:T.ordinaryApproachGuard(rules),isVisible:visible,resumeGround});
  const car = cars.find(car=>car.route===route);
  if (!car) {
   assert.ok(!previous,'same vehicle remained visible until passing the obstacle');
   continue;
  }
  const body = fp(car);
  assert.ok(!solid.length || !T.stationaryRoadOverlap(body,obstacle),'car yielded to the actual obstructing hull');
  if (previous) {
   const step = Math.hypot(car.x-previous.x,car.y-previous.y);
   assert.ok(step<31,'the vehicle continued without jumping after the lane cleared');
   if (ms>=6000 && ms<clearAtMs && step<.01) stoppedFrames++;
  }
  if (car.axis===0 && car.d===1 && car.x-body.halfLength>obstacle.x+obstacle.halfLength) {
   completedAtMs = ms;
   break;
  }
  previous = car;
 }
 assert.ok(stoppedFrames>0,'car waited for the receiving lane');
 assert.ok(completedAtMs>clearAtMs,'same car continued when the lane cleared');
 console.log(JSON.stringify({route,clearAtMs,completedAtMs,stoppedFrames}));
}

for(const [name,i,j,range]of [['ordinary four-lane',9397,11553,1],['native underpass',9405,11583,2],['native tram taper',9468,11596,1]]){
 const center=tile(i,j),x=center.x+420,y=center.y+280,tiles=[];for(let a=-range;a<=range;a++)for(let b=-range;b<=range;b++){const q=tile(i+a,j+b);if(q)tiles.push(q)}
 const wide=new Set(tiles.filter(q=>q.fourLane).map(q=>q.key));
 function pipe(Motion){const move=Motion(),queue=T.junctionTraffic(),clear=T.createRoadClearance();return ms=>{
  const pan=ms*.025,view={left:x-900+pan,right:x+900+pan,top:y-850,bottom:y+850},visible=v=>v.x>view.left-120&&v.x<view.right+120&&v.y>view.top-120&&v.y<view.bottom+120;
  const rules=new Map(tiles.map(t=>{const n=crossing(t);return[t,n&&{node:n,...instruction(n,ms*50,[],[],ms)}]}).filter(([,v])=>v));
  const nominal=tiles.flatMap(q=>T.flows(q,ms,null,wide,world));
  return move(clear(queue(nominal,rules,ms,world,visible),[],ms,fp,null,world),ms,{world,viewport:view,footprint:fp,solid:[],canAdvance:T.ordinaryApproachGuard(rules),isVisible:visible,resumeGround});
 }}
 const a=pipe(oldMotion),b=pipe(newMotion);let frames=0,observed=0;for(let ms=0;ms<=4000;ms+=50){const old=a(ms),fresh=b(ms);assert.deepEqual(fresh,old,name+' unchanged frame '+ms);frames++;observed+=fresh.length}
 assert.ok(observed>0);console.log(JSON.stringify({name,unchangedFrames:frames,observed}));
}
assert.ok(visualTraces.size>=3,'actual visible stalled cars must retain original identities during turn');
const renderCode=`(async()=>{
 const [T,O]=await Promise.all(['city2d-traffic','city2d-orbit'].map(n=>import('/site/'+n+'.js')));
 const traces=await(await fetch('/traces')).json(),canvas=document.getElementById('scene'),ctx=canvas.getContext('2d'),results=[],w=innerWidth,h=innerHeight,scale=.6;
 canvas.width=w;canvas.height=h;
 for(const t of traces){
  const centerX=t.nodeX+170,centerY=t.nodeY+100,cam=O.camera(0,centerX,centerY,w,h,scale,w/2-centerX*scale,h/2-centerY*scale,true);
  let actualDraws=0,maxPixelStep=0,lastPx=null,maxTurnAngle=0,priorTurn=null,arcFrames=0;const first=t.frames[0]?.v,last=t.frames.at(-1)?.v;
  for(const {v,ms}of t.frames){if(v.route!==t.route)throw Error('same rendered route changed');if(v.parkTurn?.coast){arcFrames++;if(priorTurn&&ms-priorTurn.ms===250)maxTurnAngle=Math.max(maxTurnAngle,Math.abs(Math.atan2(Math.sin(v.angle-priorTurn.angle),Math.cos(v.angle-priorTurn.angle))));priorTurn={angle:v.angle,ms};}
   ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,w,h);ctx.save();cam.apply(ctx);const q=ctx.getTransform().transformPoint(new DOMPoint(v.x,v.y));T.drawTraffic(ctx,[v],ms);ctx.restore();
   if(q.x<10||q.x>w-10||q.y<10||q.y>h-10)continue;
   const data=ctx.getImageData(Math.floor(q.x)-5,Math.floor(q.y)-5,10,10).data;let nonzero=0;for(let k=3;k<data.length;k+=4)if(data[k])nonzero++;
   if(nonzero>0)actualDraws++;
   if(lastPx&&ms-lastPx.ms===250)maxPixelStep=Math.max(maxPixelStep,Math.hypot(q.x-lastPx.x,q.y-lastPx.y));lastPx={x:q.x,y:q.y,ms};
  }
  results.push({route:t.route,actualDraws,maxPixelStep,arcFrames,maxTurnAngle,firstAxis:first.axis,firstDirection:first.d,firstAngle:first.angle,lastAxis:last.axis,lastDirection:last.d,lastAngle:last.angle,lastY:last.y,nodeY:t.nodeY});
 }
 window.result=results;
})().catch(e=>window.fail=String(e.stack||e));`;
const server = createServer((request, response) => {
 const url = new URL(request.url, 'http://127.0.0.1');
 const send = (type, data) => response.writeHead(200, {'Content-Type':type}).end(data);
 if (url.pathname === '/traces') return send('application/json', JSON.stringify([...visualTraces.values()]));
 if (url.pathname === '/') return send('text/html', '<!doctype html><html data-nation="63"><meta name="viewport" content="width=device-width,initial-scale=1"><canvas id="scene"></canvas><script type="module">'+renderCode+'</script>');
 if (url.pathname === '/site/city2d.js') return send('application/javascript', host);
 if (url.pathname === candidateImport.pathname && url.search === candidateImport.search) return send('application/javascript', raw);
 const moduleName = url.pathname.match(/^\/site\/(city2d-[a-z0-9-]+\.m?js)$/)?.[1];
 if (moduleName) {
  try {return send('application/javascript', readFileSync(join(root,moduleName)));}
  catch (error) {if (error.code !== 'ENOENT') throw error;}
 }
 response.writeHead(404).end();
});

let browser;
try {
 const listening = once(server,'listening');
 server.listen(0,'127.0.0.1');
 await listening;
 browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
 const origin = 'http://127.0.0.1:'+server.address().port;
 for (const [viewport, isMobile] of [[{width:390,height:844},true],[{width:1280,height:820},false]]) {
  const page = await browser.newPage({viewport,isMobile,hasTouch:isMobile});
  try {
   await page.goto(origin);
   const proof = await page.evaluate(async () => {
    const hostUrl = new URL('/site/city2d.js',document.URL);
    const hostSource = await (await fetch(hostUrl)).text();
    const [match] = hostSource.matchAll(/\bfrom\s+['"](\.\/city2d-ambient-motion\.js\?[^'"]+)['"]/g);
    const url = new URL(match[1], hostUrl);
    const candidate = await import(url.href);
    const baseline = await import(new URL(url.pathname,hostUrl).href);
    const bytes = await (await fetch(url)).arrayBuffer();
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    const sha256 = Array.from(digest, byte => byte.toString(16).padStart(2,'0')).join('');
    return {url:url.pathname+url.search,sha256,candidate:Object.keys(candidate),baseline:Object.keys(baseline)};
   });
   assert.equal(proof.url,candidateImport.pathname+candidateImport.search);
   assert.equal(proof.sha256,manifest.variants[1].after);
   assert.deepEqual(proof.candidate,proof.baseline);
   assert.ok(proof.candidate.includes('createAmbientMotion'));
   await page.waitForFunction(()=>window.result||window.fail,null,{timeout:45000});
   const {result,fail} = await page.evaluate(()=>({result:window.result,fail:window.fail}));
   assert.ok(!fail,fail);
   for (const frame of result) {
    assert.ok(frame.actualDraws>=5);
    assert.ok(frame.maxPixelStep<=245*.25*.6+2);
    assert.equal(frame.firstAxis,1);
    assert.equal(frame.firstDirection,-1);
    assert.ok(Math.sin(frame.firstAngle)<-.5,'native approach actually points north');
    assert.equal(frame.lastAxis,0);
    assert.equal(frame.lastDirection,1);
    assert.ok(Math.cos(frame.lastAngle)>.99);
    assert.ok(Math.abs(frame.lastY-frame.nodeY-localLane/2)<3,'same car ends in the certified eastbound lane');
    assert.ok(frame.arcFrames>2&&frame.maxTurnAngle<=2.4*.25+.02,'turn orientation remains continuous');
    console.log(JSON.stringify({viewport,...frame}));
   }
  } finally {await page.close();}
 }
} finally {
 try {await browser?.close();}
 finally {if (server.listening) await new Promise((resolve,reject)=>server.close(error=>error ? reject(error) : resolve()));}
}
