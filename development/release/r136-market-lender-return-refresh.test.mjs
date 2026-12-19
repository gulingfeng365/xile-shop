import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {SourceTextModule} from 'node:vm';
import {gunzipSync} from 'node:zlib';
async function runMarketLenderFixtureInputs({society,scheduler,jobs,defs},base,candidate,hunks){
 const check=(x,why)=>{if(!x)throw Error(why)};
 const eq=(a,b,why)=>check(JSON.stringify(a)===JSON.stringify(b),why+' actual='+JSON.stringify(a)+' expected='+JSON.stringify(b));
 const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);check(i>=0&&j>i,a+' missing');return s.slice(i,j)};
 const once=(s,a,b)=>{check(s.split(a).length===2,'anchor '+a.slice(0,70));return s.replace(a,b)};
 const patch=hunks.reduce((s,h)=>once(s,h.before,h.after),base);
 eq(patch,candidate,'compared candidate input');eq([...hunks].reverse().reduce((s,h)=>once(s,h.after,h.before),candidate),base,'exact inverse');
 const law=new Function(cut(jobs,'export const industries=','export const standby=').replaceAll('export const ','const ')+
 '\nreturn {industries,isMarketStock};')();
 const releaseRules=new Function('law',
  'const {industries:j,isMarketStock:j2}=law;const '+defs.condition+defs.view+defs.loan+defs.reader+
  '\nreturn {read:n2,view:Ul,loans:Io,apply:Eo};')(law);
 const makeScheduler=new Function(cut(scheduler,'export function createOwnerEquipmentRead(','// Store only a per-tab preference').replace('export function','function')+
  '\nreturn createOwnerEquipmentRead;')();
 const now=1700000000200,owner='fixture-lender-uid',other='fixture-borrower-uid',cid='fixture-native-owner',key='fixture-flour-ticket';
 const marketBefore={format:1,now,people:{
  [owner]:{cid,generation:2,bag:{7:0},loanEscrow:{item:7,key,peer:other,alias:'fixture-borrower'}},
  [other]:{cid:'fixture-native-borrower',generation:1,bag:{},loanCustody:{item:7,key,peer:owner,alias:'fixture-lender'}}
 }};
 eq(law.industries[7].product,'面粉','stock title from the real catalogue');
 check(law.isMarketStock(7),'actual goods allowed for existing loans');
 const loadOld=async vault=>releaseRules.read({prepare(sql){
  check(/^SELECT version,body/.test(sql)&&sql.includes('UNION ALL SELECT revision,body,kind,entity_id FROM society_entities'),'original packed read SQL');
  return {all:()=>({results:[{version:7,body:JSON.stringify(vault),kind:'',entity_id:''}]})}
 }});
 const initial=(await loadOld(marketBefore)).state;
 const saved=(await loadOld(marketBefore)).state;
 const keeperBefore=initial.people[owner],keeperAfter=saved.people[owner],borrower=saved.people[other];
 const returned=releaseRules.apply(saved,borrower,keeperAfter,other,{actor:owner,alias:'fixture-lender'},'fixture-borrower',
  {op:'loanReturn',key},(allowed,error)=>{if(!allowed)throw Error(error)});
 eq(returned,'已归还面粉','original return result');eq(keeperAfter.bag[7],1,'returned once to original synthetic lender bag');
 check(!keeperAfter.loanEscrow&&!borrower.loanCustody&&!borrower.bag[7],'old escrow cleared but no stock inferred for borrower');
 eq(marketBefore.people[owner].bag[7],0,'fixture has no external mutation');
 const cacheScope='a'.repeat(64);
 const view=(person,override={})=>({preview:false,readOnly:true,visualReturnScope:cacheScope,paused:false,me:releaseRules.view(person,now),
 itemLoans:releaseRules.loans(person,now),...override});
 const beforeRead=view(keeperBefore),afterRead=view(keeperAfter);
 const workRead=view({...keeperBefore,work:{done:false,elapsed:10}});
 const verified=(data,scope=cacheScope)=>({scope,cid:data.me.cid});
 const fresh=()=>afterRead;
 const tableLine=society.split('\n').find(l=>l.includes("if(data.itemLoans?.lent)el(row,'small','已借出：'"));
 check(tableLine,'actual lender marker');
 const bagRows=cut(society,'   for(const [item,count] of Object.entries(me.bag||{}))if(count){',"    if(item==='6')");
 const renderMarket=new Function('snapshot','industries',
 'const data=snapshot,{me}=data,row={},labels=[],el=(own,tag,text)=>{labels.push(text)},card=(title,detail)=>{labels.push(title);return {title,detail}};\n'+
 tableLine+'\n'+bagRows+'\n}\nreturn labels;');

 function mock(soc,{visible=true,at=5,input=false,focused=true,first=beforeRead,official=true,scope=cacheScope,identity=verified(first),held=false,closed=false}={}){
  const log=[],events=new Map(),pages=new Map(),ticks=new Map(),later=[];
  let dataRef=first,rendered=renderMarket(first,law.industries);
  const host={tab:at,identity,scope,readPacket:afterRead,closed};
  const active={inside:focused,matches:query=>input&&query.includes('input')};
  const doc={hidden:!visible,activeElement:active,querySelector:()=>({}),addEventListener(type,fn){events.set(type,fn)}};
  const body={contains:x=>!!x?.inside,querySelector:()=>null};
  const dialog={get open(){return !host.closed}};
  const win={addEventListener(type,fn){pages.set(type,fn)}};
  const shown=cut(soc," document.querySelector('#civic').onclick=()=>open();",' const effortDisplay=createEffortDisplay();');
  const getRead=cut(soc,' const ownerEquipmentRead=createOwnerEquipmentRead(',' function refreshOwnerEquipment(');
  const buffer= cut(soc,' function flushPending(){',' sync();\n setInterval');
  const onPages=cut(soc,"  window.addEventListener('pageshow',e=>{","   if(data?.me?.lease)void refreshOwnerEquipment(true);");
  const timeGate=cut(soc,' setInterval(()=>{if(syncAfterError)',' function clock(){');
  const run=new Function('env',
   'const {document,body,dialog,window,world63OwnerPlay,logged,buffered,host,request,createOwnerEquipmentRead,isMarketStock,setInterval}=env;\n'+
   'let tab=host.tab,data=host.first,pedestrianReadIdentity=host.identity,visualReturnScope=host.scope,sessionRejected=false,busy=false,reading=false;\n'+
   'const strideSync={pump:()=>false},cab={active:()=>false};let queued=null,syncAfterError=false,ownerEquipSeen=false;\n'+
   'const shiftMs=14400000,open=()=>{};\n'+
   'const sync=command=>{logged.push(command??"GET");busy=true;reading=!command||["pulse","stride"].includes(command.type);return request(command,value=>{if(value){data=value;env.paint(value)}busy=false;flushPending();return value})};\n'+
   shown+getRead+buffer+onPages+'\n  });\n'+timeGate+
   '\nreturn {mask:(who,s,rejected=false)=>{pedestrianReadIdentity=who;visualReturnScope=s;sessionRejected=rejected;},busy:()=>busy,startRead:()=>sync()};'
  )({document:doc,body,dialog,window:win,world63OwnerPlay:official,logged:log,host:{...host,first},
    request(command,done){if(command){return Promise.resolve(done(null))}
     return new Promise(resolve=>later.push((value=host.readPacket)=>resolve(done(value))))},
    paint(v){dataRef=v;rendered=renderMarket(v,law.industries)},
    buffered:later,isMarketStock:law.isMarketStock,createOwnerEquipmentRead:makeScheduler,setInterval:(fn,ms)=>ticks.set(ms,fn)});
  const settle=async (payload)=>{const fn=later.shift();if(fn)fn(payload);for(let i=0;i<4;i++)await Promise.resolve()};
  return {log,host,doc,run,shown:()=>rendered,data:()=>dataRef,hide:()=>{doc.hidden=true;events.get('visibilitychange')()},
    show:()=>{doc.hidden=false;events.get('visibilitychange')()},
    pageshow:(restore=true)=>pages.get('pageshow')({persisted:restore}),clock:()=>{ticks.get(6000)();ticks.get(30000)()},settle};
 }
 const tests=[
  ['returned actual flour still looks absent on original focus-preserving market foreground until accepted ordinary GET',async soc=>{
   const p=mock(soc);eq(p.shown(),['已借出：面粉 · 等待归还'],'first real market menu');
   p.hide();p.clock();eq(p.log,[],'no hidden work or reads with current lender focus');
   p.show();p.clock();eq(p.log,['GET'],'one same-lender visibility read, not a submission');
   eq(p.shown(),['已借出：面粉 · 等待归还'],'do not invent a return before server reply');
   await p.settle(fresh());eq(p.shown(),['面粉 × 1'],'the original lending marker clears and original bag list gets measured return');
   p.pageshow();p.clock();eq(p.log,['GET'],'no redundant read once the incoming state has cleared the escrow');
  }],
  ['BFCache+foreground existing scheduler coalesces duplicate pending reads',async soc=>{
   const p=mock(soc);p.pageshow(false);eq(p.log,[],'initial pageshow no additional GET');
   p.pageshow();p.show();p.pageshow();p.clock();eq(p.log,['GET'],'persisted return and visibility have one pending read');
   await p.settle(beforeRead);eq(p.shown(),['已借出：面粉 · 等待归还'],'still-outstanding server state remains unchanged');
  }],
  ['keep original unrelated, uncertified and editing flows untouched',async soc=>{
   const controls=[{at:3,closed:true},{first:afterRead},{input:true},{identity:null},{scope:'b'.repeat(64)},{official:false}];
   for(const options of controls){
    const p=mock(soc,options);const prior=p.shown();
    p.show();p.pageshow();eq(p.log,[],'no additional read for '+JSON.stringify(Object.keys(options)));
    eq(p.shown(),prior,'other render unchanged');
   }
   const r=mock(soc);r.run.mask(verified(beforeRead),cacheScope,true);r.show();r.pageshow();
   eq(r.log,[],'known rejected session keeps original no forced read');
  }],
  ['approved existing work pulse remains the only ordinary visibility action in its prior branch',async soc=>{
   const p=mock(soc,{first:workRead});p.pageshow();p.show();eq(p.log,[{type:'pulse'}],'old work branch retained, no co-triggered GET');
  }],
  ['an already busy ordinary reader supplies this state without scheduling a second GET',async soc=>{
   const p=mock(soc);void p.run.startRead();p.show();p.pageshow();eq(p.log,['GET'],'use already active legitimate reader');
   await p.settle(afterRead);p.clock();eq(p.shown(),['面粉 × 1'],'adopt the existing read');
  }],
  ['failed read never presents a fabricated returned item; a later genuine read still refreshes',async soc=>{
   const p=mock(soc);p.show();eq(p.log,['GET'],'requested existing GET');
   await p.settle(null);eq(p.shown(),['已借出：面粉 · 等待归还'],'failure does not create a false stock row');
   p.show();eq(p.log,['GET','GET'],'next real return can retry');
   await p.settle(afterRead);eq(p.shown(),['面粉 × 1'],'logged valid projected quantity');
  }],
  ['both candidate directions restore exact society text',async _=>eq([...hunks].reverse().reduce((s,h)=>once(s,h.after,h.before),candidate),base,'no unrelated source changed')]
 ];
 const result={};
 for(const [label,version] of [['baseline',base],['candidate',candidate]]){
  const details=[];
  for(const [name,fn] of tests){
   try{await fn(version);details.push({name,passed:true});}catch(e){details.push({name,passed:false,error:e?.message??String(e)});}
  }
  result[label]={passed:details.filter(x=>x.passed).length,total:details.length,details};
 }
 return result;
}

const manifest=JSON.parse(readFileSync(new URL('./r136-market-lender-return-refresh-preflight.json',import.meta.url),'utf8'));
const path=process.env.XILE_EXACT_R136_WORKER;
if(!path)throw Error('Pass XILE_EXACT_R136_WORKER with the verified, extracted R136 Worker module');
const raw=readFileSync(path,'utf8');
const sha=x=>createHash('sha256').update(x).digest('hex');
assert.equal(sha(raw),manifest.workerSha256);
const extract=p=>{
 const found=Array.from(raw.matchAll(new RegExp('"'+p.replaceAll('.','\\.')+'"\\s*:\\s*"([A-Za-z0-9+/=]+)"','g')));
 assert.equal(found.length,1,p);
 const text=gunzipSync(Buffer.from(found[0][1],'base64')).toString('utf8');
 assert.equal(sha(text),manifest.verifiedFiles[p],p);
 return text
};
const cutWorker=(a,b)=>{
 const i=raw.indexOf(a),j=raw.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return raw.slice(i,j)
};
const society=extract('/city2d-society.js'),scheduler=extract('/city2d-owner-equipment-refresh.js'),jobs=extract('/city2d-jobs.js');
const defs={
 reader:cutWorker('async function n2(','function T4('),condition:cutWorker('h1=(e,t,n)=>Number.isSafeInteger','function s4('),
 view:cutWorker('function Ul(','function y5('),loan:cutWorker('var a4=(e,t)=>e&&e.until>t','var y3=')
};
const next=manifest.hunks.reduce((s,h)=>{assert.equal(s.split(h.before).length,2);return s.replace(h.before,h.after)},society);
assert.equal(sha(next),manifest.afterSha256);
test('R136 original and isolated candidate replay the actual market return entry',async t=>{
 const results=await runMarketLenderFixtureInputs({society,scheduler,jobs,defs},society,next,manifest.hunks);
 assert.equal(results.baseline.passed,4);
 for(const entry of results.candidate.details)await t.test(entry.name,()=>assert.equal(entry.passed,true,entry.error));
});
test('exact JS modules parse without using live requests',()=>{
 new SourceTextModule(society);new SourceTextModule(next);new SourceTextModule(scheduler);
});
