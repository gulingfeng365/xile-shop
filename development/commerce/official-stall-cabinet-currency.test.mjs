import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {resolve,basename} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createRequire,registerHooks} from 'node:module';
import {sandbox,guest} from '../society/preview.mjs';
import {processWorld} from '../society/worker.mjs';
import {presence} from '../society/presence.mjs';

const publicDir=process.env.XILE_CURRENCY_PUBLIC_DIR;
const override={'city2d-stalls.js':process.env.XILE_STALL_CANDIDATE,'city2d-jobs.js':process.env.XILE_JOBS_CANDIDATE};
let stalls,jobs,priorJobs;
if(publicDir){
 registerHooks({
  resolve(specifier,context,next){
   return specifier.startsWith('asset:')||context.parentURL?.startsWith('asset:')?{url:specifier.startsWith('asset:')?specifier:new URL(specifier,context.parentURL).href,shortCircuit:true}:next(specifier,context);
  },
  load(url,context,next){
   if(!url.startsWith('asset:'))return next(url,context);
   const u=new URL(url),name=basename(u.pathname);assert.match(name,/^[a-zA-Z0-9_.-]+\.m?js$/);
   const p=!u.searchParams.has('prior')&&override[name]||[resolve(publicDir,'extras-r1051',name),resolve(publicDir,'assets',name),resolve(publicDir,name)].find(existsSync);
   assert.ok(p,'missing actual published module '+name);
   return {format:'module',source:readFileSync(p,'utf8'),shortCircuit:true}
  }
 });
 stalls=await import('asset://signed/city2d-stalls.js');jobs=await import('asset://signed/city2d-jobs.js');priorJobs=await import('asset://signed/city2d-jobs.js?prior=1');
}else{
 const mod=(f)=>import(override[f]?pathToFileURL(resolve(override[f])).href:new URL('../../site/'+f,import.meta.url).href);
 stalls=await mod('city2d-stalls.js');jobs=await mod('city2d-jobs.js');
 if(process.env.XILE_JOBS_ORIGINAL)priorJobs=await import(pathToFileURL(resolve(process.env.XILE_JOBS_ORIGINAL)).href);
}

test('actual original stall paint displays the same quoted federal-coin amount, sold-out state and original product, constrained to the original 50-unit sign',()=>{
 const painted=[],noop=()=>{},c=new Proxy({orbit:0,globalAlpha:1,fillText:(...args)=>painted.push(args)},{get:(o,k)=>k in o?o[k]:noop});
 const q={x:100,y:100,item:6,left:3,price:18,produce:'面包'},old=structuredClone(q);
 stalls.drawStall(c,q,null);
 assert.deepEqual(painted,[['18 联邦币',0,-7,46],['E · 面包',0,-62]]);
 assert.deepEqual(q,old,'render never alters the real quote or stock');
 painted.length=0;stalls.drawStall(c,{...q,left:0},null);
 assert.deepEqual(painted,[['售罄',0,-7,46],['E · 面包',0,-62]]);
 painted.length=0;stalls.drawStall(c,{...q,price:99999},{dx:0,dy:20});
 assert.deepEqual(painted[0],['99999 联邦币',0,-7,46]);assert.equal(stalls.cartOverlap({dx:0,dy:20}),true);
});
test('native canvas price-sign text is confined to the original sign even for a long quoted amount',()=>{
 // The packaged canvas is optional for ordinary repository unit runners;
 // always exercise the exact fillText maxWidth contract above. The actual
 // release test sets XILE_REQUIRE_NATIVE_CURRENCY_CANVAS=1 and cannot skip it.
 const require=createRequire(import.meta.url);
 let canvas;try{canvas=require('@napi-rs/canvas')}catch{assert.notEqual(process.env.XILE_REQUIRE_NATIVE_CURRENCY_CANVAS,'1','release requires the real native canvas');return}
 for(const price of [18,99999]){
  const surface=canvas.createCanvas(240,180),ctx=surface.getContext('2d');
  const x=120,y=100;stalls.drawStall(ctx,{x,y,item:6,left:3,price,produce:'面包'},null);
  const img=ctx.getImageData(0,0,240,180).data,points=[];
  for(let yy=y-18;yy<y-3;yy++)for(let xx=0;xx<240;xx++){
   const n=(yy*240+xx)*4;
   // Price glyphs use the original unique cream (#fff7cc), unlike cart body.
   if(img[n]>=249&&img[n+1]>=241&&img[n+2]>=197&&img[n+2]<=211&&img[n+3]>220)points.push(xx)
  }
  assert.ok(points.length>0,'real glyphs rendered');
  assert.ok(Math.min(...points)>=x-24&&Math.max(...points)<=x+24,'painted price text stays inside the original sign');
 }
});
test('all genuine breakfast cabinet choices retain original numeric amount, answer index, destination and question, with only federal-coin text changed',()=>{
 const count=jobs.towns.length;assert.ok(count>=3);
 const reported=jobs.cabinetVisit({firm:3,ticket:4},14);
 assert.equal(reported.prompt,'用计算器核对 6 份早餐，每份 8 联邦币，共多少联邦币？');assert.equal(reported.options[reported.index],'48 联邦币');
 for(let city=0;city<count;city++)for(let sector=0;sector<12;sector++)for(const ticket of [0,1,4,11])for(const tick of [0,1,14,39]){
  const held={firm:city*12+sector,ticket},q=jobs.cabinetVisit(held,tick),seed=ticket*7+city*11+tick*13+sector*17,amount=seed%6+3;
  assert.equal(q.index,seed%3);assert.equal(q.options.length,3);assert.equal(q.city,city);
  if(sector===3){
   assert.equal(q.options[q.index],amount*8+' 联邦币');assert.ok(q.options.every(x=>x.endsWith(' 联邦币')));assert.match(q.prompt,/每份 8 联邦币，共多少联邦币？$/);
   if(priorJobs){
    const prev=priorJobs.cabinetVisit(held,tick);
    assert.deepEqual(q,{...prev,prompt:prev.prompt.replace('每份 8 元，共多少元？','每份 8 联邦币，共多少联邦币？'),options:prev.options.map(s=>s.replace(/ 元$/,' 联邦币'))})
   }
  }else if(priorJobs)assert.deepEqual(q,priorJobs.cabinetVisit(held,tick),'non-monetary exercises must be byte-for-byte unchanged');
 }
});
test('the actual isolated original cabinet owner accepts the new same numerical answer index only, preserves no-payment and original one-time receipt',async t=>{
 const env=sandbox();t.after(()=>env.db.close());const {id}=await guest(env.db,1000);
 const ping=firm=>presence(env.XILE_DB,id,{room:'district-0-'+firm+':1',x:166,y:236},Date.now(),3600000);
 await ping(3);const start=await processWorld(env,id,{type:'counter',firm:3,choice:'borrow',request:crypto.randomUUID()});
 const held=start.me.carried,task=jobs.cabinetVisit(held,start.tick);
 assert.equal(held.firm,3);assert.match(task.options[task.index],/^\d+ 联邦币$/);
 const command={type:'counter',choice:'visit',firm:task.firm,ticket:held.ticket,origin:3,tick:start.tick,answer:task.index,request:crypto.randomUUID()};
 await ping(task.firm);
 await assert.rejects(processWorld(env,id,{...command,answer:(task.index+1)%3,request:crypto.randomUUID()}),/没有对上/);
 const done=await processWorld(env,id,command),replay=await processWorld(env,id,command);
 assert.equal(done.account.deposit,start.account.deposit);
 assert.equal(done.me.energy,start.me.energy-4);assert.equal(replay.me.energy,done.me.energy);
 assert.ok(replay.replay);assert.equal(replay.account.deposit,start.account.deposit);
});

test('the actual visible cabinet menu keeps the same jobs URL and normalizes only the original breakfast display even with the prior cached jobs module',async()=>{
 const everyday=process.env.XILE_EVERYDAY_CANDIDATE||new URL('../../site/city2d-everyday.js',import.meta.url);
 const src=readFileSync(everyday,'utf8'),a=src.indexOf(' function counter(restricted=false,back){'),b=src.indexOf(' function respond(p,k){',a);
 assert.ok(a>=0&&b>a);const block=src.slice(a,b);
 const originalJobsQuery=src.match(/from ['"]([^'"]*city2d-jobs\.js[^'"]*)['"]/)[1];
 // Actual release parents retain this pre-existing canonical jobs URL.
 if(publicDir)assert.equal(originalJobsQuery,'./city2d-jobs.js?v=w63owner2-r149-pr71');
 const render=async(module,origin)=>{
  const held={firm:origin,ticket:4},tick=14,task=module.cabinetVisit(held,tick),posts=[],choices={children:[],append(x){this.children.push(x)},contains(x){return this.children.includes(x)}};
  const body={textContent:''},data={tick,me:{carried:held},firms:[]};
  data.firms[origin]={name:'隔离原单位'};data.firms[task.firm]={name:'隔离原协作柜台',sector:task.to,onShelf:4,visitTick:-1};
  const env={location:()=>({firm:task.firm}),state:()=>data,counters:module.counters,publicCabinetTools:false,cabinetTools:[],loanItemName:()=>'',body,choices,
   post:async command=>{posts.push(command);return {error:'隔离回应'}},modal:{open:true},tell:()=>{},cabinetVisit:module.cabinetVisit,
   button:(textContent,onclick)=>({textContent,onclick,dataset:{},disabled:false}),menu:(_name,text)=>{body.textContent=text;choices.children=[]}};
  const run=new Function('env','with(env){return '+block.trim()+'}')(env);run();
  const open=choices.children.find(q=>q.textContent==='协作 · '+task.title);assert.ok(open);open.onclick();
  const prompt=body.textContent,labels=choices.children.slice(0,3).map(q=>q.textContent);
  await choices.children[task.index].onclick();
  return {prompt,labels,error:body.textContent,posts,task};
 };
 const current=await render(jobs,3);assert.match(current.prompt,/每份 8 联邦币，共多少联邦币？/);
 assert.ok(current.labels.every(q=>q.endsWith(' 联邦币')));assert.equal(current.labels[current.task.index],'48 联邦币');
 assert.match(current.error,/每份 8 联邦币，共多少联邦币？/);
 assert.deepEqual(current.posts,[{type:'counter',firm:current.task.firm,choice:'visit',ticket:4,answer:current.task.index,tick:14,origin:3}]);
 // Test both physical old and new cached module copies when available. The
 // narrow render fallback carries no role/amount/service transformation.
 if(priorJobs){
  const oldCache=await render(priorJobs,3);assert.deepEqual(oldCache.labels,current.labels);assert.equal(oldCache.prompt,current.prompt);assert.deepEqual(oldCache.posts,current.posts);assert.equal(oldCache.error,current.error);
  const former=await render(priorJobs,6),next=await render(jobs,6);assert.deepEqual(former.labels,next.labels);assert.equal(former.prompt,next.prompt);assert.deepEqual(former.posts,next.posts);
 }
});
