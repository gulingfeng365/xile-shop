// Exact live police owner + exact packed public phone in an isolated native
// SQLite/local HTTP fixture. No production users, credentials, positions or APIs.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {createRequire} from 'node:module';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {patchDispatchHistoryLegal,patchDispatchHistoryPhone,exactParent} from './world63-g10-dispatch-history-packed.mjs';
const input=JSON.parse(readFileSync(process.argv[2],'utf8'));
const sha=s=>createHash('sha256').update(s,'utf8').digest('hex');
assert.equal(sha(input.legal),input.legalSha);
assert.equal(input.legalSha,'fcf310ac7883a54061c31f13c40b2f241f254cbcd1491f06bf7ec7e364f7c58a');
const oldPhone=gunzipSync(Buffer.from(input.pocket,'base64')).toString('utf8');
assert.equal(sha(oldPhone),exactParent.pocket);
const newPhone=patchDispatchHistoryPhone(oldPhone),newLegal=patchDispatchHistoryLegal(input.legal);
assert.equal(sha(newPhone),'67859c0bfce8ce021ec8e8e99a5401b39cd45f6da4e047d2673d47182b2b5264');
assert.equal(sha(newLegal),'ace821fa9c40214ee38213ff6b7da5cd55f6b09ef45f1ab3710ede931b7af7ee');
const originalOwner=src=>{
 const start=src.indexOf('const reviewLease='),end=src.lastIndexOf('})();');
 assert.ok(start>0&&end>start);
 return new Function('national','column','row','coreI','coreJ','areaAt','hr','inCustody','shiftMs','address','walkingPresenceSince','codeView','invitations','publicCases',src.slice(start,end))(
  true,x=>Math.floor(x/840),y=>Math.floor(y/720),1,1,(i,j)=>i===2&&j===2?{city:1}:null,()=>null,()=>false,14400000,
  (city,sector)=>({id:'district-'+city+'-'+sector,i:city+1,j:city+1}),()=>1,()=>({revision:1,statutes:[]}),()=>[],()=>[]);
};
const A=originalOwner(input.legal),B=originalOwner(newLegal),now=1000000;
const station=(city=0)=>({room:'district-'+city+'-1:1',x:420,y:250});
const street={room:'street',x:900,y:800};
const check=(v,msg)=>{if(!v)throw Error(msg)};
const fixture=(owner=B)=>{
 const sql=new DatabaseSync(':memory:');
 sql.exec('CREATE TABLE society_presence(actor TEXT PRIMARY KEY,alias TEXT,room TEXT,x INTEGER,y INTEGER,vehicle INTEGER,seen INTEGER); CREATE TABLE state(k TEXT PRIMARY KEY,v TEXT); CREATE TABLE receipts(actor TEXT,sequence INTEGER,PRIMARY KEY(actor,sequence));');
 const role=(id,extra={})=>({cid:'isolated-cid-'+id,generation:2,...extra});
 const employee=(id,firm)=>role(id,{firm,role:0,work:{offSite:false,done:false,elapsed:0,last:now}});
 let s={now,policeDeskSeq:0,people:{caller:role('caller'),officer:employee('officer',1),backup:employee('backup',1),
   cross:employee('cross',13),streetCaller:role('streetCaller'),oldCaller:role('oldCaller'),outsider:role('outsider')},firms:[]};
 s.firms[1]={city:0,sector:1,open:true,staff:['officer','backup']};s.firms[13]={city:1,sector:1,open:true,staff:['cross']};
 const put=s=>sql.prepare("INSERT INTO state VALUES('world',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").run(JSON.stringify(s));
 put(s);
 const world=()=>JSON.parse(sql.prepare("SELECT v FROM state WHERE k='world'").get().v);
 const pos=id=>sql.prepare('SELECT room,x,y FROM society_presence WHERE actor=?').get(id)??null;
 const setPos=(id,p)=>sql.prepare('INSERT OR REPLACE INTO society_presence VALUES(?,?,?,?,?,?,?)').run(id,'private-fixture-'+id,p.room,p.x,p.y,0,now);
 for(const [id,p] of [['caller',street],['officer',station()],['backup',station()],['cross',station(1)],['streetCaller',street],['oldCaller',station()],['outsider',street]])setPos(id,p);
 const db={prepare(s){return {bind(...v){return {first:async()=>sql.prepare(s).get(...v)??null}}}}};
 const desk=id=>{const s=world();return owner.caseDesk(db,s,id,{worldMs:s.now,paused:false},true)};
 const change=mutate=>{const s=world();mutate(s);put(s)};
 // Actual original owner logic, transactional isolated synthetic persistence;
 // not the entire production Worker, authorization bridge or receipt ledger.
 const act=(id,op,number,formal=true)=>{
  sql.exec('BEGIN IMMEDIATE');try{
   const s=world(),a={type:'legal',op,kind:'help',number},p=s.people[id],at=pos(id);
   const message=op==='call'?owner.recordPoliceCall(s,id,p,a,at,check,formal):['departCall','arriveCall','resolveCall','releaseCall'].includes(op)?owner.handleField(s,id,a,at,check,formal,{protocol:'world63-dual-phase-v1',motionMs:s.now,revision:1}):owner.handleReview(s,id,a,at,check,formal);
   put(s);const seq=sql.prepare('SELECT count(*) n FROM receipts').get().n+1;
   sql.prepare('INSERT INTO receipts VALUES(?,?)').run(id,seq);sql.exec('COMMIT');return message;
  }catch(e){sql.exec('ROLLBACK');throw e}
 };
 return {sql,world,desk,change,setPos,pos,act,removePos:id=>sql.prepare('DELETE FROM society_presence WHERE actor=?').run(id),count:()=>sql.prepare('SELECT count(*) n FROM receipts').get().n};
};
const oldHistory={status:'dispatch-interrupted',dispatchAt:now,departedAt:now,interruptedAt:now+5000};
const firstAttempt=async F=>{
 F.act('caller','call');F.act('officer','reviewCall',1);F.act('officer','dispatchCall',1);
 assert.equal((await F.desk('caller')).call.status,'dispatch-assigned');
 F.setPos('officer',street);F.act('officer','departCall',1);assert.equal((await F.desk('caller')).call.status,'dispatch-departed');
 F.change(s=>s.now=now+5000);F.removePos('officer');F.act('officer','releaseCall',1);
 assert.equal((await F.desk('caller')).call.status,'dispatch-interrupted');
 assert.equal((await F.desk('caller')).call.departedAt,now);assert.equal((await F.desk('caller')).call.interruptedAt,now+5000);
 F.act('backup','reviewCall',1);assert.equal((await F.desk('caller')).call.status,'review-assigned');
 assert.equal(F.world().people.caller.policeCall.dispatchHistory.length,1);
};
const native=async()=>{
 const old=fixture(A);
 try{await firstAttempt(old);assert.equal((await old.desk('caller')).call.previousDispatches,undefined)}finally{old.sql.close()}
 const F=fixture();
 try{
  await firstAttempt(F);const snapshot=F.world(),count=F.count();
  const call=(await F.desk('caller')).call;assert.deepEqual(call.previousDispatches,[oldHistory]);
  assert.equal(call.status,'review-assigned');assert.equal(call.assignedAt,now+5000);assert.equal(call.dispatchAt,undefined);
  const oldPrivate=snapshot.people.caller.policeCall.dispatchHistory[0];assert.ok(oldPrivate.actor&&oldPrivate.actorScope&&oldPrivate.departure);
  assert.deepEqual(F.world(),snapshot);assert.equal(F.count(),count);
  assert.ok(!JSON.stringify(call.previousDispatches).includes('isolated-cid-'));
  for(const id of ['officer','backup','cross','outsider'])assert.equal((await F.desk(id)).call,undefined);
  F.act('backup','dispatchCall',1);const active=(await F.desk('caller')).call;
  assert.equal(active.status,'dispatch-assigned');assert.deepEqual(active.previousDispatches,[oldHistory]);
  assert.equal(active.dispatchAt,now+5000); // current stage remains independent
  // Direct malformed history cannot claim milestones or leak private fields.
  F.change(s=>{const d=s.people.caller.policeCall.dispatchHistory[0];s.people.caller.policeCall.dispatchHistory=[
   d,{...d,actorScope:[2,'fixture','extra']},{...d,arrivedAt:now-1},
   {...d,resolvedAt:now+5000},{...d,interruptedAt:now+6000},{...d,actor:'fixture-hidden-private',departure:{x:54321,y:12345}}
  ]});
  const malformed=(await F.desk('caller')).call.previousDispatches;
  assert.deepEqual(malformed,[oldHistory]);assert.ok(!JSON.stringify(malformed).includes('fixture-hidden-private'));
  // Existing storage cap honored, even for overlong fixture.
  F.change(s=>{const d=s.people.caller.policeCall.dispatchHistory.at(-1);s.people.caller.policeCall.dispatchHistory=Array.from({length:8},()=>structuredClone(d))});
  assert.equal((await F.desk('caller')).call.previousDispatches.length,5);
  F.change(s=>s.people.caller.generation++);assert.equal((await F.desk('caller')).call,undefined);
 }finally{F.sql.close()}
 const getNormalizer=p=>new Function(p.slice(p.indexOf('export const mapPoliceReasons='),p.indexOf('export const mapPoliceRequest=')).replaceAll('export ','')+'\nreturn normalizeMapPoliceDesk;')();
 const valid={paused:false,atScene:true,revision:1,call:{at:now,reason:'请求协助',status:'review-assigned',locationAttached:true,assignedAt:now+5000,previousDispatches:[{...oldHistory,actor:'private',departure:{x:12345,y:23456}}]}};
 assert.equal(getNormalizer(oldPhone)(valid).call.status,'review-assigned');assert.equal(getNormalizer(oldPhone)(valid).call.previousDispatches,undefined);
 assert.deepEqual(getNormalizer(newPhone)(valid).call.previousDispatches,[oldHistory]);
 for(const v of [{...oldHistory,resolvedAt:now+5000},{...oldHistory,departedAt:now-1},{...oldHistory,arrivedAt:now+9999}])
  assert.equal(getNormalizer(newPhone)({...valid,call:{...valid.call,previousDispatches:[v]}}).call.previousDispatches,undefined);
 console.log(JSON.stringify({nativeSQLite:true,oldActualStoredHistoryMissing:true,actualCallClaimDispatchDepartReleaseTakeover:true,privateMilestonesRetained:true,currentStatusIndependent:true,otherRoleDenied:true,generationProtected:true,malformedAndBoundedHistory:true,oldCachedPhoneCompatible:true,noReadWrites:true,productionWrites:0}));
};
await native();
if(process.env.CHROMIUM_PATH){
 const F=fixture();
 const i=newPhone.indexOf('export const mapPoliceReasons='),j=newPhone.indexOf('// Only disclosure and UI focus.',i),phone=newPhone.slice(i,j);
 assert.ok(i>=0&&j>i&&phone.includes('createMapPoliceSubmission'));
 const pageSource=`const cityNames=[];\n${phone}\n
 const role=new URL(location.href).searchParams.get('role'),$=id=>document.getElementById(id),button=(label,onclick)=>{let b=document.createElement('button');b.textContent=label;b.type='button';b.onclick=onclick;return b};
 const refreshPosition=async()=>true,scope=()=>role;
 const submit=async c=>fetch('/cmd?role='+role,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(c)}).then(r=>r.json());
 const fetchDesk=()=>fetch('/desk?role='+role,{cache:'no-store'}).then(r=>r.json());
 const gate=createMapPoliceSubmission({scope,refreshPosition,submit});installWorld63Phone({link:$('link'),dialog:$('phone'),frame:$('old'),scope,submit,refreshPosition,fetchDesk,button,submitPolice:gate});`;
 const server=createServer(async(req,res)=>{
  const u=new URL(req.url,'http://127.0.0.1'),role=u.searchParams.get('role'),json=(n,b)=>{res.writeHead(n,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(b))};
  try{
   if(u.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end('<meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><style>dialog{max-width:90vw;max-height:90vh;overflow:auto}button{padding:12px;margin:4px}</style><a id=link href=/phone>手机</a><dialog id=phone><iframe id=old></iframe></dialog><script type=module src=/ui.js></script>');return}
   if(u.pathname==='/ui.js'){res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8'});res.end(pageSource);return}
   if(!['caller','officer','backup','cross','outsider'].includes(role))return json(403,{error:'fixture only'});
   if(req.method==='GET'&&u.pathname==='/desk')return json(200,await F.desk(role));
   if(req.method==='POST'&&u.pathname==='/cmd'){
    let raw='';for await(const c of req)raw+=c;const a=JSON.parse(raw);
    return json(200,{me:{history:[F.act(role,a.op,a.number)]}});
   }
   return json(404,{error:'not found'})
  }catch(e){return json(409,{error:e.message})}
 });server.listen(0,'127.0.0.1');await once(server,'listening');
 const {chromium}=createRequire(import.meta.url)('playwright');let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--disable-dev-shm-usage']});
  const errs=[],open=async role=>{const p=await browser.newPage({viewport:{width:390,height:844}});p.on('pageerror',e=>errs.push(e.message));await p.goto('http://127.0.0.1:'+server.address().port+'/?role='+role);await p.getByText('手机',{exact:true}).click();await p.getByRole('button',{name:'请求协助',exact:true}).waitFor();return p};
  const caller=await open('caller'),officer=await open('officer'),backup=await open('backup');
  const refresh=async p=>{await p.getByRole('button',{name:'刷新接警记录'}).click();await p.waitForFunction(()=>document.querySelector('#world63PoliceStatus')?.textContent!=='正在读取正式接警记录…')};
  await caller.getByRole('button',{name:'请求协助',exact:true}).click();
  await caller.waitForFunction(()=>document.querySelector('#world63PoliceReceipt')?.textContent.includes('已记录，待核实'));
  await refresh(officer);await officer.getByRole('button',{name:'接手核实 #1 · 请求协助'}).click();
  await officer.getByRole('button',{name:'派警并领取现场任务 #1'}).click();
  await officer.getByRole('button',{name:'确认已在室外，开始出发'}).waitFor();
  F.setPos('officer',street);await officer.getByRole('button',{name:'确认已在室外，开始出发'}).click();
  await officer.getByRole('button',{name:'确认已到达现场'}).waitFor();
  F.change(s=>s.now=now+5000);F.removePos('officer');
  await officer.getByRole('button',{name:'中断现场任务'}).click();
  await officer.waitForFunction(()=>!document.querySelector('#world63PoliceFieldAssignment'));
  await refresh(caller);await caller.waitForFunction(()=>document.querySelector('#world63PoliceReceipt')?.textContent.includes('此次出警记录已中断'));
  assert.equal(await caller.locator('#world63PolicePreviousDispatches').isVisible(),false);
  await refresh(backup);await backup.getByRole('button',{name:'接手核实 #1 · 请求协助'}).click();
  await backup.getByRole('button',{name:'完成来电初核 #1 · 请求协助'}).waitFor();
  await refresh(caller);const old=caller.locator('#world63PolicePreviousDispatches');
  await old.getByText('同一来电此前出警记录',{exact:true}).waitFor();
  assert.ok((await old.textContent()).includes('此前第1次 · 已派警 · 已确认出发 · 此次出警记录已中断'));
  assert.ok((await caller.locator('#world63PoliceReceipt').textContent()).includes('已分派核实，未派警'));
  assert.equal(await backup.locator('#world63PolicePreviousDispatches').isVisible(),false);
  assert.equal(F.count(),6);assert.equal(F.world().people.caller.policeCall.number,1);assert.deepEqual(errs,[]);
  console.log(JSON.stringify({browser:true,viewport:[390,844],actualPublicPhone:true,actualNamedOwner:true,localHttp:true,syntheticActions:6,previousDepartInterruptAfterTakeoverRefresh:true,currentReviewSeparate:true,otherRoleHistoryHidden:true,productionWrites:0}));
 }finally{await browser?.close();await new Promise(r=>server.close(r));F.sql.close()}
}
