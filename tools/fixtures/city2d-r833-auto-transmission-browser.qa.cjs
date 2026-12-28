const {chromium}=require('playwright'),assert=require('node:assert/strict'),zlib=require('node:zlib'),crypto=require('node:crypto'),vm=require('node:vm');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
async function run(data){
 const sources={};for(const [n,a] of Object.entries(data.assets)){const s=zlib.gunzipSync(Buffer.from(a.chunks.join(''),'base64')).toString();assert.equal(sha(s),a.sha,n);sources[n]=s}
 const one=(s,a,b)=>{assert.equal(s.split(a).length,2,a.slice(0,70));return s.replace(a,()=>b)};
 const st=sources['/city2d-steering.js']+data.helper,city=data.changes.city.reduce((s,[a,b])=>one(s,a,b),sources['/city2d.js']),css=data.changes.css.reduce((s,[a,b])=>one(s,a,b),sources['/city2d.css']);
 let shell=data.changes.shell.reduce((s,[a,b])=>one(s,a,b),sources['/open-world.html']);
 for(const [pat,asset] of [[/(?:\.\/|\/)city2d\.js\?v=[^"']+/g,city],[/(?:\.\/|\/)city2d\.css\?v=[^"']+/g,css]]){
  const found=shell.match(pat);assert.equal(found.length,1);shell=one(shell,found[0],found[0]+'-auto-transmission-'+sha(asset).slice(0,12));
 }
 for(const [name,s] of [['/city2d-steering.js',st],['/city2d.js',city],['/city2d.css',css],['/open-world.html',shell]])assert.equal(sha(s),data.proof.assets.find(x=>x.name===name).newSha,name);
 new vm.SourceTextModule(city);new vm.SourceTextModule(st);
 const highway=sources['/city2d-highway.js'];const i=highway.indexOf('export function roadMotion('),end=highway.indexOf('export function roadGates(',i);assert.ok(i>=0&&end>i);const motion=highway.slice(i,end);
 const uiStart=city.indexOf('const transmissionStorage='),uiEnd=city.indexOf('function operate(enabled)',uiStart);assert.ok(uiStart>=0&&uiEnd>uiStart);const ui=city.slice(uiStart,uiEnd);
 const ds=city.indexOf('function compactDrivingDashboard('),de=city.indexOf('const drivingDashboard=',ds);assert.ok(ds>0&&de>ds);const dashboardFn=city.slice(ds,de);
 const match=shell.match(/<div id="dashboard" hidden>.*?<\/div>/s);assert.ok(match);const dashboard=match[0].replace(' hidden>','>');
 const html='<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+css+'</style></head><body data-world63-owner-play><div class="frame"><main><section class="world" id="world"><canvas width="800" height="400"></canvas>'+dashboard+'</section><section id="play"></section></main></div><script type="module">import {streetInput,steerStreet,streetMotion,createStreetTransmission,transmissionPreference,saveTransmissionPreference} from "/steering.js"; const $=id=>document.getElementById(id),world63OwnerPlay=true,car=true,tell=m=>document.body.dataset.notice=m; '+dashboardFn+'; const view=compactDrivingDashboard({world:$( "world"),play:$( "play"),dashboard:$( "dashboard"),reverse:$( "reverse"),doc:document,media:matchMedia("(max-width:680px), (orientation:landscape) and (max-height:500px)")});view.driving(true);'+ui+';window.fixture={streetInput,steerStreet,streetMotion,createStreetTransmission,transmissionPreference,saveTransmissionPreference,mode:()=>transmissionMode};window.ready=true;</script></body></html>';
 // Real loopback HTTP server: avoid route interception on an invalid DNS host.
 const http=require('node:http');
 const requests=[];
 const server=http.createServer((req,res)=>{
  const path=new URL(req.url,'http://127.0.0.1').pathname;requests.push(path);
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Security-Policy',"default-src 'self' data: blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'none'; font-src 'self' data:; img-src 'self' data: blob:; object-src 'none'; frame-src 'none'");
  const body=path==='/'?html:path==='/steering.js'?st:path==='/city2d-highway.js'?motion:null;
  if(body===null){res.writeHead(404,{'Content-Type':'text/plain'});return res.end('fixture missing')}
  res.writeHead(200,{'Content-Type':path==='/'?'text/html; charset=utf-8':'application/javascript; charset=utf-8'});return res.end(body)
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
 const base='http://127.0.0.1:'+server.address().port+'/';
 let browser;const errors=[];let views=[];
 try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-proxy-server','--disable-background-networking']});
  const context=await browser.newContext();
  const page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));

  for(const [width,height] of [[390,844],[844,390],[1280,900]]){
   await page.setViewportSize({width,height});await page.goto(base,{waitUntil:'domcontentloaded',timeout:15000});await page.waitForFunction(()=>window.ready===true,{},{timeout:12000});
   const b=page.locator('#transmissionMode');assert.ok(await b.isVisible());const box=await b.boundingBox();assert.ok(box&&box.x>=0&&box.x+box.width<=width+1&&box.y>=0&&box.y+box.height<=height+1,JSON.stringify({width,height,box}));if(width===390||height===390)assert.ok(box.width>=44&&box.height>=44,JSON.stringify(box));
   assert.equal(await b.textContent(),'自动挡');assert.equal(await b.getAttribute('aria-pressed'),'true');
   await b.click();assert.equal(await b.textContent(),'手动挡');assert.equal(await b.getAttribute('aria-pressed'),'false');
   await page.reload({waitUntil:'domcontentloaded',timeout:15000});await page.waitForFunction(()=>window.ready===true,{},{timeout:12000});assert.equal(await b.textContent(),'手动挡');
   await b.click();assert.equal(await b.textContent(),'自动挡');
   views.push({width,height,button:box,visible:true,manualRetainedAcrossReload:true,autoSwitchBack:true});
  }
  const drive=await page.evaluate(()=>{
   const {streetInput,steerStreet,streetMotion,createStreetTransmission}=fixture;const check=(v,m)=>{if(!v)throw Error(m)};const tx=createStreetTransmission();
   let reverse=false,speed=0,heading=0,yawRate=0,wheelTurn=0,x=0,shifts=[];
   function frame(keys,a=0,b=0,opts={}){
    const input=new Set(keys),old=speed,request=tx.frame({mode:opts.mode??'auto',enabled:opts.enabled??true,keys:input,a,b,heading,reverse,speed,dt:.025,brake:!!opts.brake});
    if(request.shiftTo!==null){check(old===0,'shift while moving');reverse=request.shiftTo;shifts.push(reverse?'R':'D')}
    const pose=steerStreet(request.input,.025,heading,speed,4,reverse,yawRate,wheelTurn);heading=pose.heading;yawRate=pose.yawRate;wheelTurn=pose.wheelTurn;
    const step=streetMotion(speed,.025,request.input,request.input.brake||opts.brake,reverse?156:500,200,heading);speed=step.speed;x+=(reverse?-1:1)*step.distance;return request;
   }
   for(let i=0;i<80;i++)frame(['KeyW']);check(speed>0&&x>0&&!reverse,'W forward');
   const stopX=x;for(let i=0;i<120;i++)frame(['KeyS']);check(reverse&&speed>0&&x<stopX,'S brakes then reverses');
   for(let i=0;i<120;i++)frame(['KeyW']);check(!reverse&&speed>0,'W brakes reverse then forward');
   check(shifts.join()=='R,D','exact two direction shifts');
   for(let i=0;i<100;i++)frame(['KeyS'],0,0,{brake:true});check(!reverse&&speed===0,'dedicated brake does not reverse');
   for(let i=0;i<30;i++)frame([]);check(!reverse,'neutral never shifts');
   for(let i=0;i<80;i++)frame(['KeyS'],0,0,{mode:'manual'});check(!reverse&&speed===0,'manual S remains brake');
   for(let i=0;i<80;i++)frame(['KeyS'],0,0,{enabled:false});check(!reverse,'special owner disabled automatic reversal');
   for(let i=0;i<20;i++)frame([],-1,0);check(reverse,'screen backward input automatically selects R');
   const before=x;for(let i=0;i<20;i++)frame([],-1,0);check(x<before&&Math.abs(heading)<.01,'touch reverses toward selected screen direction, without flipping chassis');
   const noStorage=fixture.transmissionPreference({getItem(){throw Error('denied')}});check(noStorage==='auto','storage denial retains default auto');
   return {normalDirectionShifts:shifts,finalSpeed:speed,manualPreserved:true,dedicatedBrake:true,protectedOwnerDisabled:true,screenReverse:true,storageFailureDefault:true};
  });
  assert.deepEqual(errors,[]);assert.ok(requests.includes('/')&&requests.includes('/steering.js')&&requests.includes('/city2d-highway.js'));return { views,drive,actualBrowser:true,isolated:true,loopback:true,formalWrites:0 };
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve))}
}
let input='';process.stdin.setEncoding('utf8');process.stdin.on('data',d=>{input+=d;let i=input.indexOf('\n__XILE_OWNER_DONE__\n');if(i>=0){process.stdin.pause();run(JSON.parse(input.slice(0,i))).then(x=>{console.log(JSON.stringify(x));process.exit(0)},e=>{console.error(e);process.exit(1)})}});
