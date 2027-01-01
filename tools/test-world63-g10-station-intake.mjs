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
import {patchStationLegal,patchStationPhone,exactParent} from './world63-g10-station-intake-packed.mjs';
const input=JSON.parse(readFileSync(process.argv[2],'utf8'));
const sha=s=>createHash('sha256').update(s,'utf8').digest('hex');
assert.equal(sha(input.legal),input.legalSha);
assert.equal(input.legalSha,'fcf310ac7883a54061c31f13c40b2f241f254cbcd1491f06bf7ec7e364f7c58a');
const oldPhone=gunzipSync(Buffer.from(input.pocket,'base64')).toString('utf8');
assert.equal(sha(oldPhone),exactParent.pocket);
const newPhone=patchStationPhone(oldPhone),newLegal=patchStationLegal(input.legal);
assert.equal(sha(newPhone),'83b6abae109171cb1a80c3f4d9243d04aad8a068638872ac0f62e9cc7f60758b');
assert.equal(sha(newLegal),'681c5b59c6247b254f53c6700f43e3343e7fb3d6f15404e1dcb4069dce18a57c');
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
 let s={now,policeDeskSeq:0,people:{caller:role('caller'),officer:employee('officer',1),
   cross:employee('cross',13),streetCaller:role('streetCaller'),oldCaller:role('oldCaller'),outsider:role('outsider')},firms:[]};
 s.firms[1]={city:0,sector:1,open:true,staff:['officer']};s.firms[13]={city:1,sector:1,open:true,staff:['cross']};
 const put=s=>sql.prepare("INSERT INTO state VALUES('world',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").run(JSON.stringify(s));
 put(s);
 const world=()=>JSON.parse(sql.prepare("SELECT v FROM state WHERE k='world'").get().v);
 const pos=id=>sql.prepare('SELECT room,x,y FROM society_presence WHERE actor=?').get(id)??null;
 const setPos=(id,p)=>sql.prepare('INSERT OR REPLACE INTO society_presence VALUES(?,?,?,?,?,?,?)').run(id,'private-fixture-'+id,p.room,p.x,p.y,0,now);
 for(const [id,p] of [['caller',station()],['officer',station()],['cross',station(1)],['streetCaller',street],['oldCaller',station()],['outsider',street]])setPos(id,p);
 const db={prepare(s){return {bind(...v){return {first:async()=>sql.prepare(s).get(...v)??null}}}}};
 const desk=id=>owner.caseDesk(db,world(),id,{worldMs:now,paused:false},true);
 const change=mutate=>{const s=world();mutate(s);put(s)};
 // Actual original owner logic, transactional isolated synthetic persistence;
 // not the entire production Worker, authorization bridge or receipt ledger.
 const act=(id,op,number,formal=true)=>{
  sql.exec('BEGIN IMMEDIATE');try{
   const s=world(),a={type:'legal',op,kind:'help',number},p=s.people[id],at=pos(id);
   const message=op==='call'?owner.recordPoliceCall(s,id,p,a,at,check,formal):owner.handleReview(s,id,a,at,check,formal);
   put(s);const seq=sql.prepare('SELECT count(*) n FROM receipts').get().n+1;
   sql.prepare('INSERT INTO receipts VALUES(?,?)').run(id,seq);sql.exec('COMMIT');return message;
  }catch(e){sql.exec('ROLLBACK');throw e}
 };
 return {sql,world,desk,change,setPos,pos,act,count:()=>sql.prepare('SELECT count(*) n FROM receipts').get().n};
};
const native=async()=>{
 const old=fixture(A);
 try{old.act('caller','call');assert.equal(old.world().people.caller.policeCall.number,undefined);assert.deepEqual((await old.desk('officer')).reviewQueue,[])}finally{old.sql.close()}
 const F=fixture();
 try{
  assert.match(F.act('caller','call'),/室内求助.*未派警/);
  const current=F.world().people.caller.policeCall;assert.equal(current.number,1);assert.equal(current.intakeRoute,'station-desk');
  assert.deepEqual((await F.desk('officer')).reviewQueue,[{number:1,at:now,reason:'请求协助',fieldDispatchAvailable:false}]);
  assert.deepEqual((await F.desk('cross')).reviewQueue,[]);assert.equal((await F.desk('outsider')).reviewQueue,undefined);
  const callerView=(await F.desk('caller')).call;
  assert.equal(callerView.intakeRoute,'station-desk');assert.equal(callerView.status,'awaiting-review');
  for(const v of [callerView,(await F.desk('officer')).reviewQueue])for(const field of ['cid','actor','location','room','x','y'])assert.ok(!Object.hasOwn(v,field));
  const before=F.world(),receipts=F.count();
  assert.throws(()=>F.act('cross','reviewCall',1));assert.throws(()=>F.act('outsider','reviewCall',1));assert.throws(()=>F.act('officer','reviewCall',1,false));
  assert.deepEqual(F.world(),before);assert.equal(F.count(),receipts);
  F.act('officer','reviewCall',1);assert.equal((await F.desk('caller')).call.status,'review-assigned');
  assert.equal((await F.desk('officer')).reviewQueue[0].mine,true);
  const claimed=F.world(),afterClaim=F.count();
  assert.throws(()=>F.act('officer','dispatchCall',1),/室内坐标/);
  assert.deepEqual(F.world(),claimed);assert.equal(F.count(),afterClaim);
  assert.equal(B.policeHasFieldAssignment(F.world(),'officer'),false);
  assert.match(F.act('officer','finishCallReview',1),/已完成来电初核/);
  assert.equal((await F.desk('caller')).call.status,'review-completed');
  assert.deepEqual((await F.desk('officer')).reviewQueue,[]);
  assert.equal(F.world().people.caller.policeCall.dispatch,undefined);
  assert.equal(F.world().people.officer.work.policeDispatch,undefined);
  // Existing unnumbered history remains readable but not retroactively claimable.
  F.change(s=>s.people.oldCaller.policeCall={at:now-2000,kind:'help',status:'awaiting-review',location:station(),subjectScope:[2,'isolated-cid-oldCaller']});
  const historic=F.world().people.oldCaller.policeCall;
  assert.equal((await F.desk('oldCaller')).call.intakeRoute,'unassigned-location');
  assert.deepEqual(F.world().people.oldCaller.policeCall,historic);assert.deepEqual((await F.desk('officer')).reviewQueue,[]);
  // Original street workflow still works exactly, with private coordinates only
  // for its actual assigned fictional officer.
  F.act('streetCaller','call');const q=(await F.desk('officer')).reviewQueue[0];assert.equal(q.number,2);assert.equal(q.fieldDispatchAvailable,undefined);
  F.act('officer','reviewCall',2);F.act('officer','dispatchCall',2);
  assert.equal((await F.desk('officer')).fieldAssignment.number,2);
  assert.equal((await F.desk('streetCaller')).call.status,'dispatch-assigned');
  assert.equal((await F.desk('cross')).fieldAssignment,undefined);
  // Identity revision hides prior role's receipt; no historical migration.
  F.change(s=>s.people.caller.generation++);assert.equal((await F.desk('caller')).call,undefined);
  assert.equal(F.count(),6);
 }finally{F.sql.close()}
 for(const c of [{p:{...station(),room:'district-0-1:2'}},{p:{...station(),room:'district-00-1:1'}},
  {p:{...station(),room:'district-0-7:1'}},{p:{...station(),room:'district-63-1:1'}},
  {p:{...station(),x:29}},{p:{...station(),y:526}},{p:station(),change:u=>u.open=false},
  {p:station(),change:u=>u.owner='other'},{p:station(),change:u=>u.sealed=true},{p:station(),formal:false}]){
  const F=fixture();try{
   F.setPos('caller',c.p);if(c.change)F.change(s=>c.change(s.firms[1]));
   F.act('caller','call',undefined,c.formal!==false);
   assert.equal(F.world().people.caller.policeCall.number,undefined);assert.equal(F.world().people.caller.policeCall.intakeRoute,undefined);
   assert.ok(!(await F.desk('officer')).reviewQueue?.length);
  }finally{F.sql.close()}
 }
 console.log(JSON.stringify({nativeSQLite:true,oldFailureReproduced:true,newIndoorReceipt:true,claimFinish:true,dispatchDenied:true,crossCityAndOrdinaryDenied:true,oldHistoryPreserved:true,streetDispatchPreserved:true,tenBoundaryDenials:true,productionWrites:0}));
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
   if(!['caller','officer','cross','outsider'].includes(role))return json(403,{error:'fixture only'});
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
  const caller=await open('caller'),officer=await open('officer'),cross=await open('cross'),outsider=await open('outsider');
  await caller.getByRole('button',{name:'请求协助',exact:true}).click();
  await caller.waitForFunction(()=>document.querySelector('#world63PoliceReceipt')?.textContent.includes('警局室内问询，仅初核，不派警'));
  await officer.getByRole('button',{name:'刷新接警记录'}).click();
  await officer.getByRole('button',{name:'接手核实 #1 · 请求协助'}).click();
  await officer.getByRole('button',{name:'完成来电初核 #1 · 请求协助'}).waitFor();
  assert.equal(await officer.getByRole('button',{name:/派警并领取现场任务/}).count(),0);
  assert.ok(await officer.getByText('此记录为警局室内问询，仅初核，不直接派警。',{exact:true}).isVisible());
  for(const p of [cross,outsider]){await p.getByRole('button',{name:'刷新接警记录'}).click();await p.waitForFunction(()=>document.querySelector('#world63PoliceStatus')?.textContent!=='正在读取正式接警记录…');assert.equal(await p.getByRole('button',{name:/接手核实/}).count(),0)}
  await officer.getByRole('button',{name:'完成来电初核 #1 · 请求协助'}).click();
  await caller.getByRole('button',{name:'刷新接警记录'}).click();
  await caller.waitForFunction(()=>document.querySelector('#world63PoliceReceipt')?.textContent.includes('已完成来电初核，未派警'));
  assert.equal(F.count(),3);assert.equal(F.world().people.caller.policeCall.dispatch,undefined);
  assert.equal(F.world().people.officer.work.policeDispatch,undefined);assert.deepEqual(errs,[]);
  console.log(JSON.stringify({browser:true,viewport:[390,844],nativeSQLite:true,actualPublicPhone:true,localHttp:true,actualNamedOwner:true,syntheticActions:3,otherCityNoQueue:true,noFieldDispatchButton:true,callerCompletedAfterRefresh:true,productionWrites:0}));
 }finally{await browser?.close();await new Promise(r=>server.close(r));F.sql.close()}
}
