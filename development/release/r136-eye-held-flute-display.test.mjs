import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {SourceTextModule} from 'node:vm';
import {gunzipSync} from 'node:zlib';
async function runEyeFluteFixture({baseline,candidate,hunks,pocket,jobs,server}){
 const assert=(c,t)=>{if(!c)throw Error(t)};
 const eq=(a,b,t)=>assert(JSON.stringify(a)===JSON.stringify(b),t+' actual='+JSON.stringify(a)+' expected='+JSON.stringify(b));
 const cut=(s,a,b)=>{const p=s.indexOf(a),q=s.indexOf(b,p+a.length);assert(p>=0&&q>p,a);return s.slice(p,q)};
 const apply=(s,rows)=>rows.reduce((x,r)=>{assert(x.split(r.before).length===2,r.before.slice(0,60));return x.replace(r.before,r.after)},s);
 for(const n of ['map','eye']){
  eq(apply(baseline[n],hunks[n]),candidate[n],n+' genuine overlay');
  eq(apply(candidate[n],[...hunks[n]].reverse().map(h=>({before:h.after,after:h.before}))),baseline[n],n+' byte inverse');
 }
 const now=1700000000000,id='fixture-person-only',cid='fixture-old-registered-person',ticket=31;
 assert(server.borrow.includes('t.carried={firm:a,tool:h.id,ticket:A.checkouts,at:e.now}'),'actual stored public object shape');
 const bytes=JSON.stringify({format:1,now,people:{[id]:{cid,generation:2,bag:{7:1},carried:{firm:5,tool:'flute',ticket,at:now-800}}},
  firms:[null,null,null,null,null,{open:true,checkouts:ticket,loanTool:{actor:id,ticket}}]});
 const loader=new Function('const '+server.projection+server.viewing+server.oldReader+'\nreturn {read:n2,project:Ul};')();
 const restored=await loader.read({prepare(sql){assert(sql.startsWith('SELECT version,body'),'original packed state read');return {all:()=>({results:[{version:3,body:bytes,kind:'',entity_id:''}]})}}});
 const saved=restored.state.people[id],active=loader.project(saved,now);
 const bag=()=>JSON.stringify(saved);
 assert(active.carried.tool==='flute'&&active.carried.ticket===ticket&&!active.carried.packed,'the formal reader keeps the legal held flute');
 const {cabinetTool}=new Function(cut(jobs,'export const counters=','export const emotes=').replaceAll('export ','')+
   '\nreturn {cabinetTool};')();
 const paintPlainItem=new Function(cut(pocket,'function segment(c,x,y,a,b,color','function paper(')+cut(pocket,'export function renderItem(', '\n// Unlike the legacy /life iframe').replace('export function','function')+
  '\nreturn renderItem;')();
 const renderTool=(oldScope=active, official=true)=>{
  const doc={hidden:false},pad={hidden:true,firstElementChild:{style:{},textContent:''}},canvas={dataset:{}};
  const listeners={},win={},fail=()=>{throw Error('foreground playtest does not call any real state service')};
  const original=new Function('env',
   'const {document,window,caseOn,canvas,pad,cabinetTool,active}=env;\n'+
   'const official=caseOn,notebookKey="owned-notebook",notebook=null,scope=()=>null,score={hidden:true},open={};\n'+
   'const dialog={open:false},state=()=>({me:active}),renderMapBag=env.fail,refreshShelf=env.fail,refreshOwnerEquipment=env.fail;\n'+
   'const wornProtection={suspend(){}},ownerCollection={clear(){}},clearOfficial=env.fail,set=env.fail,flowers=()=>0;\n'+
   'let key="",held=false,cutUntil=0,localEnabled=true,celebrate=0,elapsed=0;function reset(){held=false;}\n'+
   cut(pocket,' function clearNotebook(){',' function set(item){')+
   cut(pocket,"  document.addEventListener('visibilitychange',()=>{","  });\n }\n open.onclick=")+
   '\n  });\nreturn {'+
   cut(pocket,'reconcile:q=>{','},dancing:()=>key===')+'}};'
  )({document:{...doc,addEventListener:(n,fn)=>{listeners[n]=fn},
     get hidden(){return doc.hidden}},window:{addEventListener:(n,fn)=>{win[n]=fn}},canvas,pad,cabinetTool,active:oldScope,caseOn:official,fail});
  original.reconcile(oldScope.carried);
  return {gear:original,visible:v=>{doc.hidden=!v;listeners.visibilitychange();},stash:()=>win.pagehide(),returnPage:()=>win.pageshow({persisted:true}),pad};
 };
 function fixture({map,eye},options={}){
  let changed=active,known=true,parked=false;
  const originalTool=renderTool(active,options.official!==false);
  const document={hidden:false},calls=[],ctx={
   save:()=>calls.push('save'),restore:()=>calls.push('restore'),translate:()=>calls.push('translate'),
   scale:()=>calls.push('scale'),beginPath:()=>{},moveTo:()=>{},lineTo:()=>{},stroke:()=>calls.push('flute-stroke')
  };
  const source= cut(eye,' function frameView({','  if(t-frame<24&&w)return;');
  const hook=cut(eye,'  for(const q of queue)q.draw();','  if(hit&&hit.age<330){');
  const frame=new Function('ctx','w','h','queue',source+hook+'\n}\nreturn frameView;')(ctx,360,700,[]);
  const nearEye=map.includes('function drawEyeHeldFlute(')?cut(map,'function drawEyeHeldFlute(','function heightLabel('):'';
  const block=cut(map,'  if(perspective){\n   const policePeople','  armory.finishFrame(canvas);');
  const mapRun=new Function('env',
   'const {perspective,renderItem,document,society,gear,getCarried,getMainItem,parked,world63OwnerPlay}=env;\n'+
   'const x=0,y=0,place="fixture-room",world={},crowd=[],players=[],patrols=[],shopStaff=[],data=null,combat={shots:new Map()},alias="synthetic",ownHit=null,night=false,nightMix=0,t=1500;\n'+
   'const roomKey=()=>place,inStore=()=>false,inMetro=()=>false,inDetention=()=>false,manualLakeFooting=()=>null,sports={active:()=>false},armory={held:getMainItem,aiming:()=>false};\n'+
   'const car=false,cab=false,cycleRide=false,bridgeRide=false,passage=false,silverRide=false,coastRide=false,trainRide=false;\n'+nearEye+
   '\nreturn ()=>{const carried=getCarried();'+block+'\n};'
  )({renderItem:paintPlainItem,document,perspective:{frame},society:{pedestrianIntentIdentity:()=>known?{cid,scope:'c'.repeat(64)}:null},
     gear:originalTool.gear,getCarried:()=>changed.carried,world63OwnerPlay:options.official!==false,
     getMainItem:()=>parked?{panelBusy:true}:null,parked:()=>parked});
  return {
   draw:()=>{calls.length=0;mapRun();return calls.filter(x=>x==='flute-stroke').length},
   hide:()=>{document.hidden=true;originalTool.visible(false);originalTool.stash();},
   show:()=>{document.hidden=false;originalTool.visible(true);originalTool.returnPage();},
   known:v=>{known=v}, snapshot:q=>{changed=q; originalTool.gear.reconcile(q?.carried)},
   busy:v=>{parked=v},
   hand:()=>originalTool.gear.pose(),pad:originalTool.pad
  }
 }
 const tests=[
  ['same verified old known held clay flute after an actual ordinary pocket background/page-return sequence is rendered in the first person frame',s=>{
   const old=bag(),p=fixture(s);eq(p.hand().item,'flute','existing equipment slot, not created by overlay');
   p.draw();p.hide();eq(p.draw(),0,'background must not retain new overlay');
   p.show();eq(p.hand().item,'flute','existing ordinary interaction did not un-equip');
   eq(p.draw(),1,'first visible frame uses saved own prop');eq(bag(),old,'display did not change actual original saved slot or inventory')
  }],
  ['packed, identity-lost, invisible and unrelated equipment never gain an overlay',s=>{
   const p=fixture(s);p.hide();eq(p.draw(),0,'no background overlay');
   p.show();p.known(false);eq(p.draw(),0,'no unconfirmed scope');
   p.known(true);p.snapshot({...active,carried:{...active.carried,packed:true}});eq(p.draw(),0,'no fake held packed slot');
   p.snapshot({...active,carried:{...active.carried,tool:'lantern',firm:0}});eq(p.draw(),0,'no unrelated item overlay');
   p.snapshot(active);p.busy(true);eq(p.draw(),0,'do not cover another already occupied canvas item');
  }],
  ['mixed assets preserve original behavior and unopened preview gets no official overlay',_=>{
   eq(fixture({map:baseline.map,eye:candidate.eye}).draw(),0,'old map omits new callback');
   eq(fixture({map:candidate.map,eye:baseline.eye}).draw(),0,'old renderer ignores new callback and no side effects');
   eq(fixture(candidate,{official:false}).draw(),0,'preview stays as originally designed');
  }],
  ['ordinary legal held pose and all unrelated operations stay untouched',s=>{
   const p=fixture(s);p.show();eq(p.hand(),{item:'flute',playing:false},'must not start music on return');
   eq(p.pad.firstElementChild.textContent,'吹奏','existing interaction UI label remains');
   eq(apply(s.map,[]),s.map,'no additional replacement')
  }]
 ];
 const out={};
 for(const [name,version] of [['old',baseline],['next',candidate]]){
  const cases=[];for(const [topic,t] of tests){try{t(version);cases.push({topic,passed:true})}catch(e){cases.push({topic,passed:false,error:e.message})}}
  out[name]={cases,passed:cases.filter(x=>x.passed).length,n:cases.length};
 }
 return out
}

const manifest=JSON.parse(readFileSync(new URL('./r136-eye-held-flute-display-preflight.json',import.meta.url),'utf8'));
const path=process.env.XILE_EXACT_R136_WORKER;
if(!path)throw Error('Give XILE_EXACT_R136_WORKER the verified extracted R136 module');
const raw=readFileSync(path,'utf8'),sha=(s)=>createHash('sha256').update(s).digest('hex');
assert.equal(sha(raw),manifest.workerSha256);
const source=(p,h)=>{
 const m=[...raw.matchAll(new RegExp('"'+p.replaceAll('.','\\.')+'"\\s*:\\s*"([A-Za-z0-9+/=]+)"','g'))];
 assert.equal(m.length,1,p);const s=gunzipSync(Buffer.from(m[0][1],'base64')).toString('utf8');
 assert.equal(sha(s),h,p);return s;
};
const take=(a,b)=>{
 const i=raw.indexOf(a),j=raw.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return raw.slice(i,j)
};
const [map,eye]=manifest.assets;
const baseline={map:source(map.path,map.before),eye:source(eye.path,eye.before)},hunks={map:map.hunks,eye:eye.hunks};
const apply=(s,arr)=>arr.reduce((t,h)=>{assert.equal(t.split(h.before).length,2);return t.replace(h.before,h.after)},s);
const candidate={map:apply(baseline.map,hunks.map),eye:apply(baseline.eye,hunks.eye)};
assert.equal(sha(candidate.map),map.after);assert.equal(sha(candidate.eye),eye.after);
const [pocket,jobs]=Object.entries(manifest.proofInputs).map(args=>source(...args));
const server={
 borrow:take('if(n.choice==="borrowTool"||n.choice==="returnTool"){','if(l?.tool&&'),
 oldReader:take('async function n2(','function T4('),
 viewing:take('function Ul(','function y5('),
 projection:take('h1=(e,t,n)=>Number.isSafeInteger','function s4(')
};
test('R136 world view displays only an already confirmed held harmless instrument',async t=>{
 const proof=await runEyeFluteFixture({baseline,candidate,hunks,pocket,jobs,server});
 assert.equal(proof.old.passed,3);
 for(const a of proof.next.cases)await t.test(a.topic,()=>assert.equal(a.passed,true,a.error));
});
test('exact working map and first-person modules parse without loading the game',()=>{
 for(const text of [...Object.values(baseline),...Object.values(candidate)])new SourceTextModule(text);
});
