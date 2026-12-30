import assert from 'node:assert/strict';
import{readFileSync}from'node:fs';import{createHash}from'node:crypto';import{pathToFileURL}from'node:url';import{join}from'node:path';import{createRequire}from'node:module';import{createServer}from'node:http';
const {chromium}=createRequire(import.meta.url)('playwright'),root=process.env.XILE_COAST_TURN_SITE,hostPath=process.env.XILE_COAST_TURN_HOST;
assert.ok(root&&hostPath,'XILE_COAST_TURN_SITE and XILE_COAST_TURN_HOST must identify exact current public legacy assets');
const manifest=JSON.parse(readFileSync(process.env.XILE_COAST_TURN_MANIFEST||new URL('../development/world63-legacy-coast-terminal-turn-packed-patch.json',import.meta.url),'utf8')),read=p=>readFileSync(p,'utf8'),sha=s=>createHash('sha256').update(s).digest('hex');
for(const [n,h]of Object.entries(manifest.nativeInputs))assert.equal(sha(read(join(root,n))),h,n);
const apply=(data,v)=>{assert.equal(sha(data),v.before);let z=data;for(const [a,b]of v.edits){assert.equal(z.split(a).length,2,v.asset);z=z.replace(a,b)}assert.equal(sha(z),v.after);let rev=z;for(const [a,b]of [...v.edits].reverse()){assert.equal(rev.split(b).length,2,v.asset);rev=rev.replace(b,a)}assert.equal(rev,data);return z};
const oldHost=read(hostPath),host=apply(oldHost,manifest.variants[0]),ambientPath=join(root,'city2d-ambient-motion.js'),raw=apply(read(ambientPath),manifest.variants[1]);
assert.ok(host.includes('legacy-drive-query-reuse-r1102-v1-local-contact-pose-r1119-v1-coast-turn-r1124-v1'));
assert.ok(host.includes('fixedGroundExtras.createDriveFixtureCue?.()??null'));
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
 const traces=await(await fetch('/traces')).json(),canvas=document.getElementById('scene'),ctx=canvas.getContext('2d'),results=[],w=390,h=844,scale=.6;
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
const server=createServer((req,res)=>{const u=new URL(req.url,'http://127.0.0.1');if(u.pathname==='/traces')return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify([...visualTraces.values()]));if(u.pathname==='/')return res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><html data-nation="63"><meta name=viewport content="width=device-width,initial-scale=1"><canvas id=scene width=390 height=844></canvas><script type=module>'+renderCode+'</script>');if(u.pathname.startsWith('/site/')){try{return res.writeHead(200,{'Content-Type':'application/javascript'}).end(readFileSync(join(root,u.pathname.slice(6))))}catch{}}res.writeHead(404).end()});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
try{const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.result||window.fail,null,{timeout:45000});const {result,fail}=await page.evaluate(()=>({result:window.result,fail:window.fail}));assert.ok(!fail,fail);
 for(const r of result){assert.ok(r.actualDraws>=5);assert.ok(r.maxPixelStep<=245*.25*.6+2);assert.equal(r.firstAxis,1);assert.equal(r.firstDirection,-1);assert.ok(Math.sin(r.firstAngle)<-.5,'native approach may be a legitimate angled lane taper but must actually point north');assert.equal(r.lastAxis,0);assert.equal(r.lastDirection,1);assert.ok(Math.cos(r.lastAngle)>.99);assert.ok(Math.abs(r.lastY-r.nodeY-localLane/2)<3,'same actual car ends in the certified eastbound receiving lane');assert.ok(r.arcFrames>2&&r.maxTurnAngle<=2.4*.25+.02,'actual accepted turning orientation remains continuous');console.log(JSON.stringify(r));}
}finally{await browser.close();server.close()}

