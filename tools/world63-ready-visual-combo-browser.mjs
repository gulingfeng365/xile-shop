import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{chromium}=require('playwright');
const input=JSON.parse(await fs.readFile(process.argv[2],'utf8'));
const hash=s=>createHash('sha256').update(s).digest('hex');
const pins={"/city2d-orbit.js":"920b72a37215df5bdaba1f0e0dd37b19676932b143286d7bbba91d9dc037b798","/city2d-towers.js":"48cc1d7d35be07324990ab0e70213e2ca6fe7f83effdb297db21c3ce995275fd","/city2d-streets.js":"bd35cb763beabaa8dcf7188fb155297fae47a1ea8b4816a714116d3f1e16d7e6","/city2d-projection.js":"88b07da187a700c6285675c24e9e002bda2d97ce2222a88465ec62804affd293","/city2d-world-calendar.js":"4ac688361b35ab210daf60755fac3412f7b7f18ae505e3c06a2beaf21967223c","/city2d-geometry.js":"fb999293fb52f65b01a54801c31811c8e84b357ba58cab467a6b34edb4cfc396","/city2d-cull.js":"6e3d76e779b5674f30914b877fceff8dbb7f157c60a9ae369a9e4b1000e00834","/city2d-development.js":"7a631a4b312906f08a03d7b6966006dd13be357f38702c9724c4f65ffb275b99","/city2d-grid.js":"cc1eebfd4ebaca7d15c3ebbd04a38a06b34a64eb911b73dadcef1a40b734dd0e","/city2d-cities.js":"ce24498a40079708772395d79d0be664a1229033e20a5ac14d19a71049be1e6e","/city2d-network.js":"f3a66f93d2252a959133865b0e7cf3970c8676b3ea250f1f064b5432f58e9937","/city2d-corridors.js":"bdc40bca27fe99b5b6f25e837e9f8db4efe01cd65059f74c24581ce89fc9ad26","/city2d-jobs.js":"ee6169cf1296c7001c75831e5230de81f23ee92156d89ea646146d1898aa46a8","/city2d-law.js":"8f6ab2fc557c29f113adef8009ff58ac292cf6c0bbc4dd8442f4c73c87ece2b3","/city2d-reading.js":"095165c3ba84f5f2c8604d6a5a375253a8c5540fab41f1b859deb6dacd608107","/city2d-g102-cabin.js":"d9ae893b904b449f6eb3ce909d834899407661a8b52e85a9f4c9d26c784a5de9","/city2d-parcels.js":"f04798e06030ad85568359136c6596a68b7af146659bb89148da6e5df4559b54","/city2d-nation-data.js":"f03f315e689ac55a465bfed49b6f756333d48d391833a642e3583d81fc3f2604","/city2d-territories.js":"3a3a3507fdbfd5d65d56899d886e83e88e400c6d5bc96cd36f331c2596561d7e","/city2d-rail-resume.js":"4a776554959697b8a3039a70f24e7033bd8a63c84b3e236809336993c1b57cbe","/city2d-rail-time.js":"053c8f1eca278950e07b8bd2f167013a6a3b271a0076d62cc599a4b945f94775"};
for(const [name,sha] of Object.entries(pins))assert.equal(hash(input.graph[name].text),sha,name);
assert.equal(hash(input.candidate['/city2d-orbit.js']),"38dc575ef27e1b7fc345e7ac1efc7d4e9646e9509dbca701fa4cfd8a7775e911");
assert.equal(hash(input.candidate['/city2d-twilight-visual.js']),"50abb47b752a48acc5346482568ba1c4ae3ec6ac964871bb5bcb734da9b9d26e");
assert.equal(hash(input.core['/city2d-orbit.js']),"3268d611d9ea8ac8a35880dadafb61e97d73cdf52ea5f2895eecf63f31d7411d");
const pkg=process.env.CHROMIUM_PACKAGE?(await import(process.env.CHROMIUM_PACKAGE)).default:null;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||await pkg?.executablePath(),args:pkg?.args||['--no-sandbox'],headless:true});
try{
 const page=await browser.newPage({viewport:{width:1363,height:936}});
 let outside=0,miss=0,requests=0;const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url());if(u.origin!=='https://fade-fixture.invalid'){outside++;return route.abort()}
  requests++;if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset=utf-8><style>body{background:#142031;color:white;font:14px system-ui} h2{margin:6px} figure{display:inline-block;margin:5px} canvas{background:#abb5a5;width:230px;height:215px;object-fit:contain}</style><div id="view"></div>'});
  const m=u.pathname.match(/^\/(old|new|core)\/(.+)$/);const source=m&&(m[1]==='new'&&input.candidate['/'+m[2]]||m[1]==='core'&&input.core['/'+m[2]]||input.graph['/'+m[2]]?.text);
  if(!source){miss++;return route.abort()}
  return route.fulfill({contentType:'text/javascript',body:source})
 });
 await page.goto('https://fade-fixture.invalid/');
 const proof=await page.evaluate(async()=>{
  const old=await import('/old/city2d-orbit.js'),next=await import('/new/city2d-orbit.js'),core=await import('/core/city2d-orbit.js');
  const fail=(b,s)=>{if(!b)throw new Error(s)};
  const create=document.createElement.bind(document),alloc=[];
  document.createElement=(name,...args)=>{const c=create(name,...args);if(name==='canvas')alloc.push(c);return c};
  const canvas=()=>{const c=create('canvas');c.width=640;c.height=580;return c};
  const dummy=create('canvas');dummy.width=dummy.height=4;
  const apis={old,next,core};
  const angle=Math.PI/4,worldX=0,worldY=0;
  const lot=(u,v)=>({id:110,plotId:'fixture-house',name:'测试住宅',u,v,w:180,h:150,footprint:110,levels:2,variant:1,use:'residential'});
  const block=l=>({key:'fixture',x:0,y:0,lots:[l],avenue:true,stops:{},trees:[],boxes:[]});
  const drawers={},cfg=fade=>({treeStamp:()=>dummy,frontStamp:()=>dummy,trees:[],original:dummy,fade:()=>fade});
  for(const [name,api] of Object.entries(apis))drawers[name]=[api.streetscape(cfg(false)),api.streetscape(cfg(true))];
  const actor=(x,y,vehicle=false,pedestrians=[])=>({x,y,range:150,draw(){},focus:vehicle?[[x-45,y],[x+45,y]]:[],pedestrians});
  const far=actor(330,380,true),far2=actor(-380,490,true);
  const playerWalk=actor(0,0),playerCar=actor(0,0,true);
  const bytes=c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data;
  function image(name,l,actors,fade=true,target=null,a=angle,mark=false,night=false){
   const api=apis[name],c=target||canvas(),g=c.getContext('2d');g.save();g.clearRect(0,0,c.width,c.height);
   const cam=api.camera(a,worldX,worldY,c.width,c.height,1,0,0);cam.apply(g);
   const visibleActors=mark?actors.map(actor=>({...actor,draw(){g.save();g.translate(actor.x,actor.y);if(actor.focus?.length){g.fillStyle='#2f6494';g.fillRect(-45,-13,90,26);g.fillStyle='#dbe9ef';g.fillRect(-15,-10,28,20);g.fillStyle='#fff3b2';g.fillRect(39,-10,5,6);g.fillRect(39,4,5,6)}else{g.rotate(-a);g.fillStyle='#285a9a';g.fillRect(-6,-28,12,22);g.fillStyle='#f3bd91';g.beginPath();g.arc(0,-33,6,0,Math.PI*2);g.fill();g.fillStyle='#343234';g.fillRect(-5,-6,4,9);g.fillRect(1,-6,4,9)}g.restore()}})):actors;
   const hits=drawers[name][fade?1:0](g,[block(l)],cam,worldX,worldY,name==='old'&&typeof night==='number'?night>=.5:night,c.width,c.height,visibleActors,0);g.restore();return {c,hits,rgba:target?null:bytes(c)}
  }
  const alphaDelta=(a,b)=>{const x=a.rgba||bytes(a.c),y=b.rgba||bytes(b.c);let pixels=0,sum=0,max=0,raw=0,support=0;for(let i=0;i<x.length;i+=4){const d=Math.abs(x[i+3]-y[i+3]);if(d)pixels++;sum+=d;max=Math.max(max,d);if((x[i+3]>0)!==(y[i+3]>0))support++;for(let k=0;k<4;k++)raw+=Math.abs(x[i+k]-y[i+k])}return {pixels,sum,max,raw,support}};
  const sameHits=(items)=>{const s=JSON.stringify(items[0].hits);return items.every(o=>JSON.stringify(o.hits)===s)};
  const frontCandidates=[[0,-10],[-20,-15],[15,-20],[-40,-30],[-65,-20],[40,-20],[-70,20],[0,-30]];
  const rearCandidates=[[0,130],[40,120],[70,100],[50,140],[70,70],[100,100],[20,120],[0,90]];
  function find(front,a=angle){
   for(const [u,v] of front?frontCandidates:rearCandidates){
    const l=lot(u,v),inset=old.footprint(l)/2;
    const covers=!!old.facadeFocus(l,u,v-inset,a,[[0,0,0,0]]).length;
    if(covers===front)continue;
    const base=image('old',l,[playerWalk],true,null,a),withVehicle=image('old',l,[playerWalk,far],true,null,a);
    if(!base.hits.length||(!old.hitFace(base.hits,0,-34)&&!old.hitFace(base.hits,0,-2)&&!old.hitFace(base.hits,0,-78)))continue;
    const d=alphaDelta(base,withVehicle);if(d.sum>1000)return {l,base,withVehicle,d,covers}
   }
   throw Error('failed to reproduce '+(front?'front':'rear')+' at angle '+a)
  }
  // Warm the identical real endpoint atlases and let the optional async
  // ImageBitmap promotion settle before exact image comparisons.
  image('old',lot(0,-10),[playerWalk]);image('next',lot(0,-10),[playerWalk]);
  image('old',lot(0,-10),[playerWalk],false);image('next',lot(0,-10),[playerWalk],false);
  await new Promise(r=>setTimeout(r,80));
  const results={};const panel=document.getElementById('view');
  const show=(title,items)=>{const h=create('h2');h.textContent=title;panel.append(h);for(const [label,o] of items){const f=create('figure'),cap=create('figcaption');cap.textContent=label;f.append(o.c,cap);panel.append(f)}};
  for(const [tag,isFront] of [['door-front',true],['behind-facade',false]]){
   const f=find(isFront),l=f.l;
   const n0=image('next',l,[playerWalk]),n1=image('next',l,[playerWalk,far]),n2=image('next',l,[playerWalk,far,far2]);
   const oldFar2=image('old',l,[playerWalk,far,far2]);
   const oldOff=image('old',l,[playerWalk,far],false),nextOff=image('next',l,[playerWalk,far],false);
   fail(alphaDelta(f.base,n0).raw===0,tag+' changed ordinary walk mask '+JSON.stringify({world:[l.u,l.v],delta:alphaDelta(f.base,n0),oldLeak:f.d,hits:f.base.hits.length}));
   fail(alphaDelta(f.base,n1).raw===0,tag+' unrelated vehicle still changes person mask');
   fail(alphaDelta(f.base,n2).raw===0,tag+' two unrelated vehicles still alter mask');
   fail(alphaDelta(oldOff,nextOff).raw===0,tag+' fade-off changed');
   fail(sameHits([f.base,f.withVehicle,n0,n1,n2,oldFar2,oldOff,nextOff]),tag+' hit polygons changed');
   results[tag]={world:[l.u,l.v],coversPerson:f.covers,hits:f.base.hits.length,originalLeak:f.d,correctedLeak:alphaDelta(f.base,n1),ordinaryExact:true,vehiclePlusTwoExact:true,fadeOffExact:true,maskOpacity:alphaDelta(oldOff,n1)};
   show(tag,[['old pedestrian alone',f.base],['old + unrelated car',f.withVehicle],['new + unrelated car',n1],['new + two cars',n2],['fade off',nextOff]]);
  }
  // A genuine occupied vehicle at the camera centre has the same front,
  // centre and rear wide viewing points as the old vehicle-only path.
  const rear=lot(...results['behind-facade'].world);
  const v0=image('old',rear,[playerCar]),v1=image('next',rear,[playerCar]),narrow=image('next',rear,[playerWalk]);
  fail(alphaDelta(v0,v1).raw===0,'driver wide aperture changed');
  fail(alphaDelta(v1,narrow).sum>1000,'fixture did not exercise genuine broad vehicle view');
  fail(sameHits([v0,v1,narrow]),'vehicle hit polygons changed');
  results.genuineVehicle={exact:alphaDelta(v0,v1),broadVsPedestrian:alphaDelta(v1,narrow),hits:v0.hits.length};
  show('Genuine driver wide view',[['old driver',v0],['new driver',v1],['new pedestrian',narrow]]);
  // A local walking player's ordinary nearby person remains narrow even
  // when a car is being inspected elsewhere in the same street. Exact
  // actual per-person front/behind decision applies to both.
  const f=lot(...results['door-front'].world);
  const mixed=[actor(0,0,false,[[4,4],[10,8]]),far,far2];
  const oldMixed=image('old',f,mixed),newMixed=image('next',f,mixed),walkMixed=image('old',f,[mixed[0]]);
  fail(alphaDelta(walkMixed,newMixed).raw===0,'mixed foreground nearby people still leak');
  fail(alphaDelta(oldMixed,newMixed).sum>1000,'mixed actor case not reproduced');
  fail(sameHits([oldMixed,newMixed,walkMixed]),'mixed hit faces changed');
  results.multiActor={actualOldLeak:alphaDelta(walkMixed,oldMixed),after:alphaDelta(walkMixed,newMixed),hits:newMixed.hits.length};
  show('Pedestrians beside inspected cars',[['old mixed',oldMixed],['new mixed',newMixed],['ordinary pedestrians alone',walkMixed]]);
  // Same-viewport unrelated car and nearby walking character: verify the
  // raw facade alpha independently, then render labelled synthetic actor
  // silhouettes through the real painter ordering for visual inspection.
  const near=actor(220,-170,true),ordinary=image('old',f,[playerWalk]),oldNear=image('old',f,[playerWalk,near]),newNear=image('next',f,[playerWalk,near]);
  fail(alphaDelta(ordinary,oldNear).sum>1000,'same-viewport car did not reproduce old leak');
  fail(alphaDelta(ordinary,newNear).raw===0,'same-viewport car leaked into pedestrian aperture');
  fail(sameHits([ordinary,oldNear,newNear]),'same-viewport hit polygons changed');
  results.sameViewport={car:[near.x,near.y],person:[0,0],originalLeak:alphaDelta(ordinary,oldNear),after:alphaDelta(ordinary,newNear),hits:ordinary.hits.length};
  show('Same viewport: synthetic walker / car silhouettes in real painter order',[
    ['Old walker + same-screen car',image('old',f,[playerWalk,near],true,null,angle,true)],
    ['Corrected walker + same-screen car',image('next',f,[playerWalk,near],true,null,angle,true)],
    ['Corrected actual vehicle focus (wide)',image('next',rear,[playerCar],true,null,angle,true)]
  ]);
  // Alternating actual camera yaw: reproduce a mirrored view, using the
  // exact old art and coverage predicate to find a legal overlap.
  const a=-Math.PI/4,mirrorFront=frontCandidates.map(([u,v])=>[-u,v]),mirrorRear=rearCandidates.map(([u,v])=>[-u,v]);
  for(const [tag,choices,cover] of [['mirror-front',mirrorFront,false],['mirror-rear',mirrorRear,true]]){
   let found=null;
   for(const [u,v] of choices){
    const l=lot(u,v),inset=old.footprint(l)/2;
    if(!!old.facadeFocus(l,u,v-inset,a,[[0,0,0,0]]).length!==cover)continue;
    const o0=image('old',l,[playerWalk],true,null,a),o1=image('old',l,[playerWalk,actor(-330,380,true)],true,null,a);
    if(alphaDelta(o0,o1).sum<=1000)continue;
    const n=image('next',l,[playerWalk,actor(-330,380,true)],true,null,a);
    if(!sameHits([o0,o1,n]))throw Error('mirror hit changed');
    fail(alphaDelta(o0,n).raw===0,'mirror still leaks');found={world:[u,v],covers:cover,old:alphaDelta(o0,o1),after:alphaDelta(o0,n),hits:n.hits.length};show(tag,[['old ordinary',o0],['old unrelated car',o1],['new unrelated car',n]]);break
   }
   fail(found!==null,'mirror fixture not reproduced '+tag);results[tag]=found
  }
  // Actual composition check, not another unrelated full sweep: at three
  // intermediate light buckets, ordinary aperture under the combined
  // renderer and original prior #1360 alone (without unrelated vehicles)
  // must be pixel-identical. Genuine vehicle aperture remains #1360's.
  const mixedLight=[];
  for(const mix of [.49,.50,.51]){
   image('core',rear,[playerWalk],true,null,angle,false,mix);
   image('next',rear,[playerWalk,far],true,null,angle,false,mix);
  }
  await new Promise(r=>setTimeout(r,60));
  for(const mix of [.49,.50,.51]){
   const normal=image('core',rear,[playerWalk],true,null,angle,false,mix);
   const combined=image('next',rear,[playerWalk,far,far2],true,null,angle,false,mix);
   const vehicleCore=image('core',rear,[playerCar],true,null,angle,false,mix);
   const vehicleCombined=image('next',rear,[playerCar],true,null,angle,false,mix);
   fail(alphaDelta(normal,combined).raw===0,'twilight combination widened pedestrian '+mix);
   fail(alphaDelta(vehicleCore,vehicleCombined).raw===0,'twilight combination changed true driver aperture '+mix);
   fail(sameHits([normal,combined,vehicleCore,vehicleCombined]),'twilight combination changed hit faces '+mix);
   mixedLight.push({mix,ordinaryExact:alphaDelta(normal,combined),driverExact:alphaDelta(vehicleCore,vehicleCombined),hits:normal.hits.length})
  }
  results.combinedTwilightMask=mixedLight;
  // No new raster storage: hot, identical scene reuse, original canvas
  // backing/LRU still used. Actual paired readback timings, not game FPS.
  const c=canvas(),m=[playerWalk,far,far2];
  for(let n=0;n<5;n++){image('old',rear,m,true,c);image('next',rear,m,true,c)}
  await new Promise(r=>setTimeout(r,30));const before=alloc.length,frames={old:[],next:[]};
  for(let n=0;n<30;n++)for(const v of n%2?['next','old']:['old','next']){const start=performance.now();image(v,rear,m,true,c);c.getContext('2d').getImageData(0,0,1,1);frames[v].push(performance.now()-start)}
  const p=a=>{a.sort((x,y)=>x-y);return {p50:a[15],p90:a[27],max:a[29]}};
  fail(alloc.length===before,'stable mask allocates new canvas');
  return {results,perf:{old:p(frames.old),new:p(frames.next),newCanvases:alloc.length-before}}
 });
 assert.equal(outside,0);assert.equal(miss,0);assert.deepEqual(errors,[]);
 if(process.env.EVIDENCE_PNG)await page.screenshot({path:process.env.EVIDENCE_PNG,fullPage:true});
 console.log(JSON.stringify({browser:browser.version(),outside,miss,requests,candidate:hash(input.candidate['/city2d-orbit.js']),...proof}));
}finally{await browser.close()}
