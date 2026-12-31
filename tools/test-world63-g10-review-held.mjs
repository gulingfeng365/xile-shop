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
import {patchHeldReviewLegal,patchHeldReviewPhone,exactParent} from './world63-g10-review-held-packed.mjs';
const input=JSON.parse(readFileSync(process.argv[2],'utf8'));
const sha=s=>createHash('sha256').update(s,'utf8').digest('hex');
assert.equal(sha(input.legal),input.legalSha);
assert.equal(input.legalSha,'fcf310ac7883a54061c31f13c40b2f241f254cbcd1491f06bf7ec7e364f7c58a');
const oldPhone=gunzipSync(Buffer.from(input.pocket,'base64')).toString('utf8');
assert.equal(sha(oldPhone),exactParent.pocket);
const newPhone=patchHeldReviewPhone(oldPhone),newLegal=patchHeldReviewLegal(input.legal);
assert.equal(sha(newPhone),'3a2cccf0c94ee4eaa81a0a80cd1b1626dc5c5e853f5281025c413cc89188aba4');
assert.equal(sha(newLegal),'2d8ffa74fc33cfe19705f650732539a1caadac667c697d63e3647b439683dc4c');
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
   const message=op==='call'?owner.recordPoliceCall(s,id,p,a,at,check,formal):owner.handleReview(s,id,a,at,check,formal);
   put(s);const seq=sql.prepare('SELECT count(*) n FROM receipts').get().n+1;
   sql.prepare('INSERT INTO receipts VALUES(?,?)').run(id,seq);sql.exec('COMMIT');return message;
  }catch(e){sql.exec('ROLLBACK');throw e}
 };
 return {sql,world,desk,change,setPos,pos,act,removePos:id=>sql.prepare('DELETE FROM society_presence WHERE actor=?').run(id),count:()=>sql.prepare('SELECT count(*) n FROM receipts').get().n};
};
const native=async()=>{
 const old=fixture(A);
 try{
  old.act('caller','call');old.act('officer','reviewCall',1);
  assert.equal((await old.desk('caller')).call.status,'review-assigned');old.removePos('officer');
  assert.equal((await old.desk('caller')).call.status,'awaiting-review');
  assert.deepEqual((await old.desk('backup')).reviewQueue,[]);
  assert.throws(()=>old.act('backup','reviewCall',1),/有人接手/);
 }finally{old.sql.close()}
 const F=fixture();
 try{
  F.act('caller','call');F.change(s=>s.now=now+60000);F.act('officer','reviewCall',1);
  const confirmed=(await F.desk('caller')).call;
  assert.equal(confirmed.status,'review-assigned');assert.equal(confirmed.assignedAt,now+60000);assert.equal(confirmed.reviewDeskConfirmed,undefined);
  const role0=F.world(),n0=F.count();
  F.removePos('officer');const held=(await F.desk('caller')).call;
  assert.deepEqual(held,{...confirmed,reviewDeskConfirmed:false});
  assert.deepEqual(F.world(),role0);assert.equal(F.count(),n0); // only reads
  assert.deepEqual((await F.desk('backup')).reviewQueue,[]);
  assert.throws(()=>F.act('backup','reviewCall',1),/有人接手/);
  assert.equal((await F.desk('cross')).call,undefined);assert.equal((await F.desk('outsider')).call,undefined);
  assert.ok(!Object.hasOwn(held,'actor')&&!Object.hasOwn(held,'room')&&!Object.hasOwn(held,'x')&&!Object.hasOwn(held,'y'));
  F.setPos('officer',street);assert.equal((await F.desk('caller')).call.reviewDeskConfirmed,false);
  F.setPos('officer',station());assert.deepEqual((await F.desk('caller')).call,confirmed);
  F.change(s=>s.now=now+180001);F.removePos('officer');
  assert.throws(()=>F.act('caller','call'),/正在核实/); // initial caller cooldown expired, real lease not expired
  assert.throws(()=>F.act('backup','reviewCall',1),/有人接手/);
  const before=F.world();F.change(s=>s.now=now+240000);
  assert.equal((await F.desk('caller')).call.status,'awaiting-review');
  assert.equal((await F.desk('caller')).call.reviewDeskConfirmed,undefined);
  assert.deepEqual((await F.desk('backup')).reviewQueue,[{number:1,at:now,reason:'请求协助'}]);
  F.act('backup','reviewCall',1);assert.equal((await F.desk('caller')).call.assignedAt,now+240000);
  assert.equal(F.world().people.caller.policeCall.number,before.people.caller.policeCall.number);
  assert.equal(F.count(),3);assert.equal(F.world().people.caller.policeCall.dispatch,undefined);
  F.change(s=>s.people.backup.generation++);assert.equal((await F.desk('caller')).call.status,'awaiting-review');
  F.setPos('officer',station());F.act('officer','reviewCall',1);F.act('officer','dispatchCall',1);F.removePos('officer');
  assert.equal((await F.desk('caller')).call.status,'dispatch-assigned');assert.equal((await F.desk('caller')).call.reviewDeskConfirmed,undefined);
 }finally{F.sql.close()}
 // Additive same status remains parseable by original cached phone.
 const getNormalizer=p=>new Function(p.slice(p.indexOf('export const mapPoliceReasons='),p.indexOf('export const mapPoliceRequest=')).replaceAll('export ','')+'\nreturn normalizeMapPoliceDesk;')();
 const valid={paused:false,atScene:true,revision:1,call:{at:now,reason:'请求协助',status:'review-assigned',locationAttached:true,assignedAt:now+1,reviewDeskConfirmed:false}};
 assert.equal(getNormalizer(oldPhone)(valid).call.status,'review-assigned');
 assert.equal(getNormalizer(newPhone)(valid).call.reviewDeskConfirmed,false);
 for(const call of [{...valid.call,reviewDeskConfirmed:true},{...valid.call,reviewDeskConfirmed:'false'},{...valid.call,status:'awaiting-review'}])assert.equal(getNormalizer(newPhone)({...valid,call}),null);
 console.log(JSON.stringify({nativeSQLite:true,oldFailureReproduced:true,claimHeldDuringPresenceLoss:true,duplicateRefused:true,originalCooldownAndLeasePreserved:true,deskReturnConfirmed:true,expiryTakeoverSameNumber:true,invalidGenerationReleased:true,fieldDispatchStatusUnchanged:true,oldCachedPhoneCompatible:true,readOnlyProjection:true,productionWrites:0}));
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
  await officer.getByRole('button',{name:'完成来电初核 #1 · 请求协助'}).waitFor();
  await refresh(caller);await caller.waitForFunction(()=>document.querySelector('#world63PoliceReceipt')?.textContent.includes('已分派核实，未派警'));
  F.removePos('officer');await refresh(caller);
  await caller.waitForFunction(()=>document.querySelector('#world63PoliceReceipt')?.textContent.includes('已有人接手，值班台暂未确认可继续核实'));
  await refresh(backup);assert.equal(await backup.getByRole('button',{name:/接手核实/}).count(),0);
  F.setPos('officer',station());await refresh(caller);
  assert.ok(!(await caller.locator('#world63PoliceReceipt').textContent()).includes('暂未确认'));
  F.change(s=>s.now=now+180000);F.removePos('officer');await refresh(backup);
  await backup.getByRole('button',{name:'接手核实 #1 · 请求协助'}).click();await backup.getByRole('button',{name:'完成来电初核 #1 · 请求协助'}).waitFor();
  await refresh(caller);assert.ok((await caller.locator('#world63PoliceReceipt').textContent()).includes('已分派核实，未派警'));
  assert.equal(F.count(),3);assert.equal(F.world().people.caller.policeCall.number,1);assert.deepEqual(errs,[]);
  console.log(JSON.stringify({browser:true,viewport:[390,844],actualPublicPhone:true,localHttp:true,actualNamedOwner:true,retainedAcrossRefresh:true,secondOfficerBlockedUntilExpiry:true,restoredDeskConfirmation:true,sameCaseReclaimed:true,syntheticActions:3,productionWrites:0}));
 }finally{await browser?.close();await new Promise(r=>server.close(r));F.sql.close()}
}
