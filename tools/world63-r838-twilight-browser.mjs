import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import readline from 'node:readline';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url), {chromium}=require('playwright');
const packagePath=process.env.CHROMIUM_PACKAGE;
const pkg=packagePath?(await import(packagePath)).default:null;
const input=process.argv[2]?JSON.parse(await fs.readFile(process.argv[2],'utf8')):await(async()=>{const lines=[];for await(const line of readline.createInterface({input:process.stdin})){if(line==='END')break;lines.push(line.trim())}return JSON.parse(Buffer.from(lines.join(''),'base64').toString('utf8'))})();
const oldPins={"/city2d-orbit.js":"920b72a37215df5bdaba1f0e0dd37b19676932b143286d7bbba91d9dc037b798","/city2d-towers.js":"48cc1d7d35be07324990ab0e70213e2ca6fe7f83effdb297db21c3ce995275fd","/city2d-streets.js":"bd35cb763beabaa8dcf7188fb155297fae47a1ea8b4816a714116d3f1e16d7e6","/city2d-projection.js":"88b07da187a700c6285675c24e9e002bda2d97ce2222a88465ec62804affd293","/city2d-world-calendar.js":"4ac688361b35ab210daf60755fac3412f7b7f18ae505e3c06a2beaf21967223c","/city2d-geometry.js":"fb999293fb52f65b01a54801c31811c8e84b357ba58cab467a6b34edb4cfc396","/city2d-cull.js":"6e3d76e779b5674f30914b877fceff8dbb7f157c60a9ae369a9e4b1000e00834","/city2d-development.js":"7a631a4b312906f08a03d7b6966006dd13be357f38702c9724c4f65ffb275b99","/city2d-grid.js":"cc1eebfd4ebaca7d15c3ebbd04a38a06b34a64eb911b73dadcef1a40b734dd0e","/city2d-cities.js":"ce24498a40079708772395d79d0be664a1229033e20a5ac14d19a71049be1e6e","/city2d-network.js":"f3a66f93d2252a959133865b0e7cf3970c8676b3ea250f1f064b5432f58e9937","/city2d-corridors.js":"bdc40bca27fe99b5b6f25e837e9f8db4efe01cd65059f74c24581ce89fc9ad26","/city2d-jobs.js":"ee6169cf1296c7001c75831e5230de81f23ee92156d89ea646146d1898aa46a8","/city2d-law.js":"8f6ab2fc557c29f113adef8009ff58ac292cf6c0bbc4dd8442f4c73c87ece2b3","/city2d-reading.js":"095165c3ba84f5f2c8604d6a5a375253a8c5540fab41f1b859deb6dacd608107","/city2d-g102-cabin.js":"d9ae893b904b449f6eb3ce909d834899407661a8b52e85a9f4c9d26c784a5de9","/city2d-parcels.js":"f04798e06030ad85568359136c6596a68b7af146659bb89148da6e5df4559b54","/city2d-nation-data.js":"f03f315e689ac55a465bfed49b6f756333d48d391833a642e3583d81fc3f2604","/city2d-territories.js":"3a3a3507fdbfd5d65d56899d886e83e88e400c6d5bc96cd36f331c2596561d7e","/city2d-rail-resume.js":"4a776554959697b8a3039a70f24e7033bd8a63c84b3e236809336993c1b57cbe","/city2d-rail-time.js":"053c8f1eca278950e07b8bd2f167013a6a3b271a0076d62cc599a4b945f94775"};
const newPins={"/city2d-orbit.js":"3268d611d9ea8ac8a35880dadafb61e97d73cdf52ea5f2895eecf63f31d7411d","/city2d-twilight-visual.js":"11e5a27d3bbd15ddb66309f4a88b519f809b4131442bd6a936d66808a35c7fa1"};
const hash=s=>createHash('sha256').update(s).digest('hex');
for(const [name,pin] of Object.entries(oldPins))assert.equal(hash(input.graph[name].text),pin,'R838 asset '+name);
for(const [name,pin] of Object.entries(newPins))assert.equal(hash(input.candidate[name]),pin,'Candidate asset '+name);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||await pkg?.executablePath(),headless:true,args:pkg?.args||['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:1363,height:936}});
 let outside=0,unexpected=0,requests=0;const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async r=>{
  const url=new URL(r.request().url());if(url.origin!=='https://twilight-fixture.invalid'){outside++;return r.abort()}
  requests++;
  if(url.pathname==='/')return r.fulfill({contentType:'text/html',body:'<!doctype html><meta charset=utf-8><style>body{background:#132237;color:white;font:14px system-ui} canvas{background:#8f9b92;width:210px;height:210px;object-fit:contain} figure{display:inline-block;margin:8px} h2{margin:5px 0} </style><div id="results"></div>'});
  const match=url.pathname.match(/^\/(old|new)\/(.+)$/);if(!match){unexpected++;return r.abort()}
  const [,,name]=match,mod='/'+name;const source=match[1]==='new'&&input.candidate[mod]||input.graph[mod]?.text;
  if(!source){unexpected++;return r.abort()}
  return r.fulfill({contentType:'text/javascript',body:source})
 });
 await page.goto('https://twilight-fixture.invalid/');
 const results=await page.evaluate(async()=>{
  // Real source imports; all paths resolved from pinned public assets.
  const [oldT,newT,oldS,newS,oldO,newO,visual,clock]=await Promise.all([
   import('/old/city2d-towers.js'),import('/new/city2d-towers.js'),
   import('/old/city2d-streets.js'),import('/new/city2d-streets.js'),
   import('/old/city2d-orbit.js'),import('/new/city2d-orbit.js'),
   import('/new/city2d-twilight-visual.js'),import('/old/city2d-world-calendar.js')
  ]);
  const fail=(yes,tag)=>{if(!yes)throw new Error(tag)};
  const creates=[],helperCreates=[];const nativeCreate=document.createElement.bind(document);
  document.createElement=(name,...args)=>{const v=nativeCreate(name,...args);if(name==='canvas'){creates.push(v);if(new Error().stack.split('\n')[2]?.includes('/new/city2d-twilight-visual.js'))helperCreates.push(v)}return v};
  const canvas=(w=720,h=800)=>{const c=nativeCreate('canvas');c.width=w;c.height=h;return c};
  const bytes=c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data;
  const diff=(a,b)=>{let count=0,sum=0,max=0,alpha=0,mask=0,raw=0;for(let i=0;i<a.length;i+=4){let d=0;for(let c=0;c<4;c++){const e=c===3?Math.abs(a[i+c]-b[i+c]):Math.abs(Math.round(a[i+c]*a[i+3]/255)-Math.round(b[i+c]*b[i+3]/255));raw+=Math.abs(a[i+c]-b[i+c]);sum+=e;max=Math.max(max,e);d+=e}if(d)count++;alpha=Math.max(alpha,Math.abs(a[i+3]-b[i+3]));if((a[i+3]>128)!==(b[i+3]>128))mask++}return {count,sum,max,alpha,mask,raw}};
  const lot=(id=3,floors=12,style=1)=>({id,plotId:'fixture-tower-'+id,name:'测试公寓',u:350,v:690,w:200,h:100,footprint:122,variant:1,use:'residential',tower:{floors,style,variant:1,city:0}});
  const tile={x:0,y:0};
  const tower=(version,mix,fade=false,id=3,target=null)=>{
   const c=canvas(),g=c.getContext('2d'),l=lot(id);
   if(version==='old')oldT.drawElevation(g,tile,l,fade?350:Infinity,fade?520:Infinity,mix>=.5,target,[],fade);
   else visual.drawElevationTwilight(g,tile,l,fade?350:Infinity,fade?520:Infinity,mix,target,[],fade,newT.drawElevation,newT.towerExtent);
   return c
  };
  const lamp=(version,mix,rotated=false)=>{
   const c=canvas(220,220),g=c.getContext('2d');if(rotated){g.orbit=Math.PI/4;g.rotate(g.orbit)}
   const p={height:80},x=rotated?140:100,y=rotated?40:160;
   if(version==='old')oldS.drawStreetLight(g,p,x,y,mix>=.5);else visual.drawStreetLightTwilight(g,p,x,y,mix,newS.drawStreetLight);return c
  };
  const dummy=canvas(4,4);
  const opts=fade=>({treeStamp:()=>dummy,frontStamp:()=>dummy,trees:[],original:dummy,fade:()=>fade});
  const orbitLot={...lot(),u:0,v:0};
  const block={key:'fixture',x:0,y:0,lots:[orbitLot],avenue:true,stops:{},trees:[]};
  const od=[oldO.streetscape(opts(false)),oldO.streetscape(opts(true))],nd=[newO.streetscape(opts(false)),newO.streetscape(opts(true))];
  const orbit=(version,mix,fade=false)=>{
   const c=canvas(720,800),g=c.getContext('2d'),api=version==='old'?oldO:newO;
   const cam=api.camera(Math.PI*.75,0,0,c.width,c.height,.6,0,0);
   cam.apply(g);const hits=(version==='old'?od:nd)[fade?1:0](g,[block],cam,0,0,version==='old'?mix>=.5:mix,c.width,c.height,[],0);
   return {c,hits}
  };
  const root=document.getElementById('results'), tests={};
  async function pair(name,render,orbit=false){
   const values=[0,.49,.50,.51,1],old=values.map(v=>render('old',v)),candidate=values.map(v=>render('new',v));
   const get=el=>bytes(el.c||el);
   const endpoints=[diff(get(old[0]),get(candidate[0])),diff(get(old[4]),get(candidate[4]))],oldJump=diff(get(old[1]),get(old[2]));
   const steps=[diff(get(candidate[1]),get(candidate[2])),diff(get(candidate[2]),get(candidate[3]))];
   fail(endpoints.every(x=>x.raw===0),name+' changed endpoints '+JSON.stringify(endpoints));
   fail(oldJump.sum>0,name+' fixture did not reproduce threshold');
   fail(steps.every(x=>x.sum<oldJump.sum*.18)&&steps.some(x=>x.sum>0),name+' jump not smooth '+JSON.stringify({oldJump,steps}));
   if(orbit){const expected=JSON.stringify(old[0].hits);fail(old[0].hits.length>0,'no orbit hits');fail([...old,...candidate].every(x=>JSON.stringify(x.hits)===expected),name+' hit faces changed');}
   // Same exterior silhouette support: no new opacity outside the old
   // source union. Alpha may differ inside old foliage and feather pixels.
   const d=get(old[0]),n=get(old[4]);let outside=0,maxExpectedError=0;
   for(let j=1;j<=3;j++){const a=get(candidate[j]),m=values[j];for(let i=3;i<a.length;i+=4){if(!d[i]&&!n[i]&&a[i]>2)outside++;maxExpectedError=Math.max(maxExpectedError,Math.abs(a[i]-(d[i]*(1-m)+n[i]*m)))}}
   fail(outside===0,name+' new opaque pixels outside endpoint union '+outside);
   fail(maxExpectedError<=4,name+' changed expected alpha blend '+maxExpectedError);
   const h=nativeCreate('h2');h.textContent=name;root.append(h);
   for(const [label,item] of [['old .49',old[1]],['old .50',old[2]],['new .49',candidate[1]],['new .50',candidate[2]],['new .51',candidate[3]]]){
    const f=nativeCreate('figure'),cap=nativeCreate('figcaption');cap.textContent=label;f.append(item.c||item,cap);root.append(f)
   }
   tests[name]={endpoints,endpointsExact:true,oldJump,steps,outside,maxExpectedError,hits:orbit?old[0].hits.length:undefined};
  }
  await pair('North tower without fade',tower);
  await pair('North tower with existing cutout',(v,m)=>tower(v,m,true,4,[370,500]));
  await pair('Street lamp',lamp);
  await pair('Street lamp fractional rotated',(v,m)=>lamp(v,m,true));
  await pair('Rotated tower', (v,m)=>orbit(v,m),true);
  await pair('Rotated tower with fade',(v,m)=>orbit(v,m,true),true);
  fail(Math.abs(clock.nightLighting(18.75)-.5)<1e-9,'official clock curve changed');
  // Warm stable dusk scene timings; test no new backing canvases on stable
  // mix. Orbit caches stay the original 20M-pixel LRU; north uses one
  // extra bounded scratch on top of the existing boolean endpoints.
  const c=canvas(720,800),g=c.getContext('2d'),o=canvas(720,800),og=o.getContext('2d');
  const L=lot(100),cam=newO.camera(Math.PI*.75,0,0,o.width,o.height,.6,0,0);
  const lots=[1,2,3,4].map((id,j)=>({...lot(200+id),u:180+j*140}));
  const r=(kind,v,m,n=0)=>{
   if(kind==='dense'||kind==='moving'){
    g.clearRect(0,0,c.width,c.height);for(const l of lots){const moving=kind==='moving',px=moving?350+n%20:Infinity,py=moving?520:Infinity;if(v==='old')oldT.drawElevation(g,tile,l,px,py,m>=.5,null,[],moving);else visual.drawElevationTwilight(g,tile,l,px,py,m,null,[],moving,newT.drawElevation,newT.towerExtent)}
   }else if(kind==='tower'){g.clearRect(0,0,c.width,c.height);if(v==='old')oldT.drawElevation(g,tile,L,Infinity,Infinity,m>=.5,null,[],false);else visual.drawElevationTwilight(g,tile,L,Infinity,Infinity,m,null,[],false,newT.drawElevation,newT.towerExtent)}
   else{og.save();og.clearRect(0,0,o.width,o.height);cam.apply(og);(v==='old'?od:nd)[0](og,[block],cam,0,0,v==='old'?m>=.5:m,o.width,o.height,[],0);og.restore()}
  };
  const measure=async(kind,v)=>{for(let j=0;j<5;j++)r(kind,v,.5);await new Promise(r=>setTimeout(r,30));const before=creates.length,a=[];for(let n=0;n<30;n++){const start=performance.now();r(kind,v,.5,n);(kind==='orbit'?og:g).getImageData(0,0,1,1);a.push(performance.now()-start)}a.sort((x,y)=>x-y);return {p50:a[15],p90:a[27],max:a[29],created:creates.length-before}};
  const performanceResults={tower:{old:await measure('tower','old'),new:await measure('tower','new')},orbit:{old:await measure('orbit','old'),new:await measure('orbit','new')},dense:{old:await measure('dense','old'),new:await measure('dense','new')},moving:{old:await measure('moving','old'),new:await measure('moving','new')}};
  fail(Object.values(performanceResults).every(p=>p.new.created===0),'steady frame creates new canvases');
  const backing=()=>({pixels:helperCreates.reduce((sum,c)=>sum+c.width*c.height,0),live:helperCreates.filter(c=>c.width&&c.height).length});
  let peak={pixels:0,live:0};for(let j=0;j<10;j++){const l=lot(600+j,25+j%4,1);visual.drawElevationTwilight(g,tile,l,350,520,.5,[370,500],[],true,newT.drawElevation,newT.towerExtent);const state=backing();peak={pixels:Math.max(peak.pixels,state.pixels),live:Math.max(peak.live,state.live)};fail(state.pixels<=362*8192&&state.live<=7,'extra bounded raster cache exceeded '+JSON.stringify(state))}
  visual.drawElevationTwilight(g,tile,lot(600,25,1),350,520,1,[370,500],[],true,newT.drawElevation,newT.towerExtent);const cleared=backing();fail(cleared.pixels===0&&cleared.live===0,'twilight backing leaked into full daylight/night');
  return {tests,performance:performanceResults,cache:{peak,cleared,limit:362*8192},clock:[18.74,18.75,18.76].map(clock.nightLighting),scratchCanvasSizes:creates.filter(c=>c.width===362).map(c=>[c.width,c.height])}
 });
 assert.equal(outside,0);assert.equal(unexpected,0);assert.deepEqual(errors,[]);
 if(process.env.EVIDENCE_PNG)await page.screenshot({path:process.env.EVIDENCE_PNG,fullPage:true});
 console.log(JSON.stringify({browser:browser.version(),networkOutsideFixture:outside,unexpected,requests,...results}));
}finally{await browser.close()};
