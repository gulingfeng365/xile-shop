import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{chromium}=require('playwright');
const payload=JSON.parse(await fs.readFile(process.argv[2],'utf8'));
const hash=s=>createHash('sha256').update(s).digest('hex');
const pins={"/city2d-orbit.js":"920b72a37215df5bdaba1f0e0dd37b19676932b143286d7bbba91d9dc037b798","/city2d-towers.js":"48cc1d7d35be07324990ab0e70213e2ca6fe7f83effdb297db21c3ce995275fd","/city2d-streets.js":"bd35cb763beabaa8dcf7188fb155297fae47a1ea8b4816a714116d3f1e16d7e6","/city2d-projection.js":"88b07da187a700c6285675c24e9e002bda2d97ce2222a88465ec62804affd293","/city2d-world-calendar.js":"4ac688361b35ab210daf60755fac3412f7b7f18ae505e3c06a2beaf21967223c","/city2d-geometry.js":"fb999293fb52f65b01a54801c31811c8e84b357ba58cab467a6b34edb4cfc396","/city2d-cull.js":"6e3d76e779b5674f30914b877fceff8dbb7f157c60a9ae369a9e4b1000e00834","/city2d-development.js":"7a631a4b312906f08a03d7b6966006dd13be357f38702c9724c4f65ffb275b99","/city2d-grid.js":"cc1eebfd4ebaca7d15c3ebbd04a38a06b34a64eb911b73dadcef1a40b734dd0e","/city2d-cities.js":"ce24498a40079708772395d79d0be664a1229033e20a5ac14d19a71049be1e6e","/city2d-network.js":"f3a66f93d2252a959133865b0e7cf3970c8676b3ea250f1f064b5432f58e9937","/city2d-corridors.js":"bdc40bca27fe99b5b6f25e837e9f8db4efe01cd65059f74c24581ce89fc9ad26","/city2d-jobs.js":"ee6169cf1296c7001c75831e5230de81f23ee92156d89ea646146d1898aa46a8","/city2d-law.js":"8f6ab2fc557c29f113adef8009ff58ac292cf6c0bbc4dd8442f4c73c87ece2b3","/city2d-reading.js":"095165c3ba84f5f2c8604d6a5a375253a8c5540fab41f1b859deb6dacd608107","/city2d-g102-cabin.js":"d9ae893b904b449f6eb3ce909d834899407661a8b52e85a9f4c9d26c784a5de9","/city2d-parcels.js":"f04798e06030ad85568359136c6596a68b7af146659bb89148da6e5df4559b54","/city2d-nation-data.js":"f03f315e689ac55a465bfed49b6f756333d48d391833a642e3583d81fc3f2604","/city2d-territories.js":"3a3a3507fdbfd5d65d56899d886e83e88e400c6d5bc96cd36f331c2596561d7e","/city2d-rail-resume.js":"4a776554959697b8a3039a70f24e7033bd8a63c84b3e236809336993c1b57cbe","/city2d-rail-time.js":"053c8f1eca278950e07b8bd2f167013a6a3b271a0076d62cc599a4b945f94775"};
for(const [name,sha] of Object.entries(pins))assert.equal(hash(payload.graph[name].text),sha,name);
const oldArrow="      ctx.save();ctx.translate(u,v);stand(ctx);ctx.translate(-u,-v);\n      ctx.beginPath();ctx.moveTo(u-9,v-27);ctx.lineTo(u+9,v-27);ctx.lineTo(u,v-15);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore()",helper="// A selected destination's visual arrow is not a new hit target or route.\n// On ordinary outdoor maps it is painted once above the street scene;\n// its ground ring still belongs at the original verified door/ground point.\nfunction drawSelectedMapCue(ctx,u,v){\n ctx.save();ctx.translate(u,v);stand(ctx);ctx.translate(-u,-v);\n ctx.fillStyle='#ffcf50';ctx.strokeStyle='#815815';ctx.lineWidth=2;\n ctx.beginPath();ctx.moveTo(u-9,v-27);ctx.lineTo(u+9,v-27);ctx.lineTo(u,v-15);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore()\n}\n";
const guard='!indoor()&&!scene&&!perspective&&!cab&&!bridgeRide&&!sports.active()';
const gate=new Function('indoor','scene','perspective','cab','bridgeRide','sports','return '+guard);
const eligible=(mode)=>gate(()=>mode==='indoor',mode==='scene',mode==='perspective',mode==='cab',mode==='bridge', {active:()=>mode==='sport'});
assert.equal(eligible('outdoor'),true);
for(const to of ['indoor','scene','perspective','cab','bridge','sport'])assert.equal(eligible(to),false,to);
const pkg=process.env.CHROMIUM_PACKAGE?(await import(process.env.CHROMIUM_PACKAGE)).default:null;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||await pkg?.executablePath(),args:pkg?.args||['--no-sandbox'],headless:true});
try{
 const page=await browser.newPage({viewport:{width:1363,height:936}});
 let outside=0,miss=0,requests=0;const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url());if(u.origin!=='https://cue-fixture.invalid'){outside++;return route.abort()}
  requests++;if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset=utf-8><style>body{background:#162231;color:white;font:14px system-ui}canvas{width:300px;height:260px;object-fit:contain;background:#84998e}figure{display:inline-block;margin:5px}h2{margin:5px 0}</style><div id="results"></div>'});
  const source=payload.graph[u.pathname]?.text;
  if(!source){miss++;return route.abort()}
  return route.fulfill({contentType:'text/javascript',body:source})
 });
 await page.goto('https://cue-fixture.invalid/');
 const proof=await page.evaluate(async({oldArrow,helper})=>{
  const [orbit,geo,projection]=await Promise.all([import('/city2d-orbit.js'),import('/city2d-geometry.js'),import('/city2d-projection.js')]);
  const fail=(b,m)=>{if(!b)throw Error(m)};
  const paintOld=new Function('ctx','u','v','stand',oldArrow);
  const paintNew=new Function('stand',helper+';return drawSelectedMapCue')(projection.upright);
  const nativeCreate=document.createElement.bind(document),alloc=[];
  document.createElement=(name,...args)=>{const x=nativeCreate(name,...args);if(name==='canvas')alloc.push(x);return x};
  const canvas=(w=720,h=640)=>{const c=nativeCreate('canvas');c.width=w;c.height=h;return c};
  // Public real coreStops and corresponding original orbit facade
  // geometry, with an intentionally neutral fixture frontage atlas.
  // No official player position, travel or account data is consulted.
  const atlas=canvas(1680,1120),a=atlas.getContext('2d');a.fillStyle='#a2b8b5';a.fillRect(0,0,atlas.width,atlas.height);
  const dummy=canvas(4,4),draw=orbit.streetscape({fade:()=>false,original:atlas,treeStamp:()=>dummy,frontStamp:()=>dummy,trees:[]});
  const block={x:0,y:0,trees:[],stops:geo.coreStops,avenue:false};
  const ctxFor=c=>c.getContext('2d');
  function render(spec,which,target=null){
   const c=target||canvas(),g=ctxFor(c),[u,v]=geo.coreStops[spec.id],cam=orbit.camera(spec.angle,spec.x,spec.y,c.width,c.height,spec.scale||1,0,0);
   g.save();g.clearRect(0,0,c.width,c.height);
   if(which!=='arrow-only'){g.fillStyle='#84998e';g.fillRect(0,0,c.width,c.height)}
   cam.apply(g);
   if(which!=='arrow-only'){
    g.fillStyle='#ffcf50';g.strokeStyle='#815815';g.lineWidth=2;g.beginPath();g.ellipse(u,v,20,8,0,0,Math.PI*2);g.fill();g.stroke()
   }
   if(which==='old')paintOld(g,u,v,projection.upright);
   const hits=which==='arrow-only'?[]:draw(g,[block],cam,spec.x,spec.y,false,c.width,c.height,[],0);
   if(which==='new'||which==='arrow-only')paintNew(g,u,v);
   g.restore();
   const [dx,dy]=orbit.rotate(u-spec.x,v-spec.y,spec.angle),screen=[cam.sx+dx*cam.scale,cam.sy+dy*cam.scale*cam.pitch];
   return {c,hits,screen,rgba:target?null:g.getImageData(0,0,c.width,c.height).data}
  }
  function visibility(bare,old,now,shape){
   const b=bare.rgba,o=old.rgba,n=now.rgba,s=shape.rgba;let pixels=0,oldVisible=0,newVisible=0,extra=0,minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
   for(let i=0;i<s.length;i+=4){
    const visible=s[i+3]>16;
    const changed=(x)=>x[i]!==b[i]||x[i+1]!==b[i+1]||x[i+2]!==b[i+2]||x[i+3]!==b[i+3];
    if(visible){pixels++;if(changed(o))oldVisible++;if(changed(n))newVisible++;const p=i/4,x=p%bare.c.width,y=Math.floor(p/bare.c.width);minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y)}
    if(!s[i+3]&&changed(n))extra++
   }
   return {shapePixels:pixels,oldVisible,newVisible,extra,bounds:[minX,minY,maxX,maxY],screen:bare.screen}
  }
  const specs=[
   {id:'bank',x:640,y:300,angle:Math.PI,label:'bank reverse view'},
   {id:'school',x:190,y:300,angle:Math.PI,label:'school reverse view'},
   {id:'shop',x:640,y:0,angle:Math.PI,label:'shop reverse view'},
   {id:'bank',x:640,y:620,angle:2*Math.PI,label:'bank north-facing view'},
   {id:'school',x:190,y:620,angle:2*Math.PI,label:'school north-facing view'},
   {id:'bank',x:820,y:500,angle:Math.PI*.5,label:'bank east-facing view'},
   {id:'bank',x:380,y:500,angle:-Math.PI*.5,label:'bank west-facing view'}
  ];
  for(const s of specs)render(s,'bare');
  await new Promise(r=>setTimeout(r,60));
  const root=document.getElementById('results'),result=[];
  const show=(s,items)=>{const h=nativeCreate('h2');h.textContent=s.label+' · '+geo.coreStops[s.id][2];root.append(h);for(const [caption,img] of items){const f=nativeCreate('figure'),cap=nativeCreate('figcaption');cap.textContent=caption;f.append(img.c,cap);root.append(f)}};
  let hidden=0,clear=0;
  for(const s of specs){
   const bare=render(s,'bare'),previous=render(s,'old'),next=render(s,'new'),shape=render(s,'arrow-only');
   const v=visibility(bare,previous,next,shape);
   fail(v.shapePixels>30,'arrow out of viewport '+s.label);
   fail(v.newVisible>=v.shapePixels*.95,'new selected arrow hidden '+JSON.stringify({s,v}));
   fail(v.extra===0,'unexpected change outside exact arrow '+s.label+' '+v.extra);
   fail(JSON.stringify(bare.hits)===JSON.stringify(previous.hits)&&JSON.stringify(bare.hits)===JSON.stringify(next.hits),'facade/route pick hit changed '+s.label);
   const [minX,minY,maxX,maxY]=v.bounds,[sx,sy]=v.screen;
   fail(Math.abs((minX+maxX)/2-sx)<=2&&minY<sy&&maxY<sy,'arrow projected away from original door '+s.label);
   const oldPercent=v.oldVisible/v.shapePixels,newPercent=v.newVisible/v.shapePixels;
   if(oldPercent<.25)hidden++;
   if(oldPercent>=.90)clear++;
   result.push({label:s.label,id:s.id,site:geo.coreStops[s.id].slice(0,3),camera:[s.x,s.y,s.angle],...v,oldPercent,newPercent,hits:bare.hits.length});
   if(oldPercent<.25||oldPercent>=.90)show(s,[['old selected destination',previous],['new same selected cue',next],['same ground ring / no cue',bare]])
  }
  fail(hidden>=2,'no actual reverse-view obstruction '+JSON.stringify(result));
  fail(clear>=1,'no ordinary visible control '+JSON.stringify(result));
  // The selected outline is one original small triangle; no extra cache or hit region.
  // Alternate the exact same scene and only move its paint order.
  const spec=specs[0],c=canvas();
  for(let i=0;i<4;i++){render(spec,'old',c);render(spec,'new',c)}
  await new Promise(r=>setTimeout(r,40));const before=alloc.length,frames={old:[],new:[]};
  for(let n=0;n<20;n++)for(const mode of n%2?['new','old']:['old','new']){const start=performance.now();render(spec,mode,c);ctxFor(c).getImageData(0,0,1,1);frames[mode].push(performance.now()-start)}
  const perf=a=>{a.sort((x,y)=>x-y);return {p50:a[10],p90:a[18],max:a[19]}};
  fail(alloc.length===before,'selected cue allocates raster');
  return {result,hidden,clear,perf:{old:perf(frames.old),new:perf(frames.new),newCanvases:alloc.length-before}}
 },{oldArrow,helper});
 assert.equal(outside,0);assert.equal(miss,0);assert.deepEqual(errors,[]);
 if(process.env.EVIDENCE_PNG)await page.screenshot({path:process.env.EVIDENCE_PNG,fullPage:true});
 console.log(JSON.stringify({browser:browser.version(),outside,miss,requests,specialModesUnchanged:6,...proof}));
}finally{await browser.close()}
