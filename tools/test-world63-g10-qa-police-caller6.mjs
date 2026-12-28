// QA6 isolated native SQLite and optional real Chromium HTTP regression.
// No real identities, locations, accounts, sessions, cases or production API
// calls. Inputs are only exact source slices of the existing original code.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {createRequire} from 'node:module';
import {gunzipSync} from 'node:zlib';
import {qa6PackedSteps} from './compose-world63-g10-qa-police-caller6.mjs';
const input=JSON.parse(readFileSync(process.argv[2],'utf8'));
const fixtureSha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(x))),v=>v.toString(16).padStart(2,'0')).join('');
for(const k of ['gate','server','identity','review'])assert.equal(await fixtureSha(input[k]),input.sourceHashes[k],k+' exact source fixture');
const body=input.gate.replace(/^import .*;\n/gm,'').replaceAll('export ','');
const G=new Function('address','column','row','WALKING_PRESENCE_MS',body+'\nreturn {gateQaPoliceWrite,refreshQa6PolicePresence,qaPoliceCommand,checkQaPoliceCommand};')(()=>({i:1,j:1,id:'district-0-1'}),x=>Math.floor(x/840),y=>Math.floor(y/720),18000);
const own=new Function(`
const deskCity=p=>p?.room==='street'&&p.x===2520&&p.y===2160?7:p?.room==='street'?0:null,reviewLease=180000,reviewOfficer=()=>null,dispatchActive=()=>false,fieldFor=()=>null,walkingPresenceSince=()=>1,codeView=()=>({revision:1,statutes:[]}),invitations=()=>[],publicCases=()=>[];
${input.identity}
${input.review}
${input.server}
return {recordPoliceCall,caseDesk,deskCity};`)();
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(x))),v=>v.toString(16).padStart(2,'0')).join('');
const origin='https://qa6.xn--fjqs1p.shop',PATH='/api/world/world63/society',qa6flag='owner-approved-qa-police-caller6-once-v1',uid='fixture-qa6',cid='fixture-cid-6',generation=2,token='signed-fixture-test-session-6';
const scene={x:2520,y:2160,radius:0,city:7},presence={room:'street',x:scene.x,y:scene.y,vehicle:false,driving:false,directing:false,parkingDriving:false,item:'',playing:false};
const makeHelp=()=>({type:'legal',op:'call',kind:'help',request:crypto.randomUUID()});
const normalRole={cid,generation};
async function setup(){
 const sql=new DatabaseSync(':memory:');sql.exec(`
 CREATE TABLE users(id TEXT PRIMARY KEY,username TEXT NOT NULL);
 CREATE TABLE shop_admins(uid TEXT PRIMARY KEY);
 CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at TEXT);
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,body TEXT,PRIMARY KEY(kind,entity_id));
 CREATE TABLE society_presence(actor TEXT PRIMARY KEY,alias TEXT,room TEXT,x INTEGER,y INTEGER,vehicle INTEGER,seen INTEGER);
 CREATE TABLE society_outfits(actor TEXT PRIMARY KEY,detail TEXT);
 CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER,PRIMARY KEY(actor,request_id));
 CREATE TABLE fixture_static_release(revision INTEGER,topology TEXT);
 INSERT INTO fixture_static_release VALUES(2,'current-topology');`);
 const db={prepare(s){return {bind(...v){return {async first(){return sql.prepare(s).get(...v)??null},async run(){return {meta:{changes:sql.prepare(s).run(...v).changes}}}}}}}};
 const run=(s,...v)=>sql.prepare(s).run(...v),get=(s,...v)=>sql.prepare(s).get(...v);
 const before=Date.now()-2*86400000,now=Date.now(),hash=await sha(token);
 for(const [id,name,role,t] of [[uid,'xile_qa_06',normalRole,token],['fixture-qa1','xile_qa_01',{cid:'fixture-old-1',generation:2},'signed-fixture-qa1'],['fixture-qa5','xile_qa_05',{cid:'fixture-old-5',generation:2},'signed-fixture-qa5']]){
  run('INSERT INTO users VALUES(?,?)',id,name);run('INSERT INTO society_entities VALUES(?,?,?)','people',id,JSON.stringify(role));
  run('INSERT INTO sessions VALUES(?,?,?)',await sha(t),id,new Date(now+600000).toISOString());
 }
 run('INSERT INTO society_presence VALUES(?,?,?,?,?,?,?)',uid,'fixture-private-alias','street',scene.x,scene.y,0,before);
 run('INSERT INTO society_outfits VALUES(?,?)',uid,'{"original":true}');
 const env={XILE_DB:db,XILE_OWNER_UID:'fixture-owner'},grant={startsAt:now-1000,expiresAt:now+290000,caller:{host:new URL(origin).hostname,uid,cid,generation},officer:null,scene,requests:{call:crypto.randomUUID(),reviewCall:crypto.randomUUID(),releaseCall:crypto.randomUUID()}};
 const set=(g=grant,flag=qa6flag)=>{env.WORLD63_QA_POLICE_ACTIVE=flag;env.WORLD63_QA_POLICE_SCOPE=JSON.stringify(g)};
 const authorize=async request=>{const v=request.headers.get('cookie')?.match(/__Host-xile_session=([^;]+)/)?.[1];if(!v)return null;return get("SELECT user_id FROM sessions WHERE token_hash=? AND julianday(expires_at)>julianday('now')",await sha(v))?.user_id??null};
 const request=(body,tail='',host=origin,t=token,headers={})=>new Request(host+PATH+tail,{method:'POST',headers:{Origin:host,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+t,...headers},body:JSON.stringify(body)});
 // Invoke the exact packed bridge helper with synthetic current public map
 // and authority fixture. Its SQL remains a real SQLite release fence.
 let mapMode='legal';
 const tile={water:false,lake:false,network:null};
 const S={formalMotionContextAuthority:Symbol(),readFormalMotionContext:async(_env,id,authority,cap)=>id===uid&&authority.ok&&cap===S.formalMotionContextAuthority?{uid,actorCid:cid,actorGeneration:generation,clockRunning:true,staticMotionFence:{phase:'active'},resolveCity:()=>scene.city,map:{at:()=>mapMode==='water'?{water:true}:tile}}:null,blocker:()=>mapMode==='blocked'?'stone':null,pedestrianRoadPlace:()=>mapMode==='road'?'road':null,createFormalLocalSceneRuntime:()=>({staticMotionReleaseRuntime:{contextFence:()=>({sql:'EXISTS(SELECT 1 FROM fixture_static_release WHERE revision=? AND topology=?)',bind:[2,'current-topology']})}})};
 const bridge=qa6PackedSteps.find(x=>x.after.startsWith('async function __g10Qa6PoliceStreetContext')).after.split('\nconst __g10QaPolice1147')[0].replace("const S=await import('./pop-formal-local-scene-runtime.mjs'),q=","const q=");
 const readScene=new Function('S','y1','_xilePoliceFieldResponseV1',bridge+'\nreturn __g10Qa6PoliceStreetContext;')(S,async()=>({ok:true}),{reportableStreetCity:own.deskCity});
 const gate=(body,tail='',host=origin,t=token,headers={})=>G.gateQaPoliceWrite(request(body,tail,host,t,headers),env,authorize,Date.now,readScene);
 const role=()=>JSON.parse(get("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?",uid).body);
 const setRole=p=>run("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?",JSON.stringify(p),uid);
 const pos=()=>get('SELECT * FROM society_presence WHERE actor=?',uid);
 const count=()=>get('SELECT count(*) n FROM society_receipts WHERE actor=?',uid).n;
 const oldOther=()=>get("SELECT body FROM society_entities WHERE kind='people' AND entity_id='fixture-qa1'").body;
 const call=async (proof,raw)=>{
  const c=G.qaPoliceCommand(proof,uid,raw,true);if(!c)return {ok:false};
  const existing=get('SELECT * FROM society_receipts WHERE actor=? AND request_id=?',uid,c.request);
  const s={now:1000000,policeDeskSeq:count(),people:{[uid]:role()}};
  const at=pos(),f=await G.checkQaPoliceCommand(db,proof,s,1,at,!!existing);
  if(!f)return {ok:false};
  if(existing)return {ok:true,replayed:true,history:['既有正式接警回执']};
  const message=own.recordPoliceCall(s,uid,s.people[uid],c,at,(v,msg)=>{if(!v)throw Error(msg)},true);
  // Existing command receipt fence, real native SQLite transaction. This
  // uses the exact original QA gate's SQL in a small isolated host fixture,
  // not a claim to have executed the whole deployed Worker.
  sql.exec('BEGIN IMMEDIATE');
  try{
   const r=run('INSERT INTO society_receipts SELECT ?,?,?,?,?,? WHERE '+f.sql,uid,c.request,JSON.stringify(c),0,1,s.now,...f.bind);
   if(r.changes!==1)throw Error('receipt fence');
   setRole(s.people[uid]);sql.exec('COMMIT');return {ok:true,replayed:false,history:[message]}
  }catch{sql.exec('ROLLBACK');return {ok:false}}
 };
 const desk=()=>own.caseDesk(db,{now:1000000,people:{[uid]:role()}},uid,{worldMs:1000000,paused:false},true);
 return {sql,db,env,grant,set,gate,run,get,role,setRole,pos,count,oldOther,call,desk,readScene,authorize,request,before,hash,mapMode:v=>{mapMode=v}};
}
async function native(){
 const F=await setup(),{sql,db,grant,set,gate,run,get,role,setRole,pos,count,oldOther,call}=F,before=pos(),other=oldOther(),help=makeHelp();
 const deny=async(...a)=>assert.equal((await gate(...a)).allowed,false);
 try{
  await deny(help);await deny(presence,'/presence');set();
  for(const [raw,tail,host,t,h] of [[{...presence,x:scene.x+1},'/presence'],[{...presence,vehicle:true},'/presence'],[{leave:true},'/presence'],[{...presence,arbitrary:'x'},'/presence'],[presence,'/presence?foo=1'],[presence,'/presence','https://qa1.xn--fjqs1p.shop'],[presence,'/presence',origin,'wrong'],[help,'?crew=0,8'],[{...help,kind:'property'}],[{...help,op:'dispatchCall',number:1}], [{...help,x:scene.x}],[help,'',origin,token,{Origin:'https://main-fixture.invalid'}]])await deny(raw,tail,host,t,h);
  set(grant,'owner-approved-qa-police-v1');await deny(help);set(grant,'owner-approved-qa-police-caller5-v1');await deny(help);set();
  set({...grant,officer:{host:'qa2.xn--fjqs1p.shop',uid:'x',cid:'x',generation:1,role:0}});await deny(help);set({...grant,scene:{...scene,radius:1}});await deny(help);set();
  set({...grant,expiresAt:grant.startsAt+300001});await deny(help);set();
  for(const k of ['water','blocked','road']){F.mapMode(k);await deny(presence,'/presence');await deny(help)}F.mapMode('legal');
  run('UPDATE society_presence SET x=x+1 WHERE actor=?',uid);await deny(presence,'/presence');await deny(help);run('UPDATE society_presence SET x=? WHERE actor=?',scene.x,uid);
  run('DELETE FROM society_presence WHERE actor=?',uid);await deny(presence,'/presence');run('INSERT INTO society_presence VALUES(?,?,?,?,?,?,?)',before.actor,before.alias,before.room,before.x,before.y,before.vehicle,before.seen);
  // Real independent commit fences revoked after gate acceptance.
  for(const [mutate,restore] of [
   [()=>run("UPDATE fixture_static_release SET revision=3"),()=>run("UPDATE fixture_static_release SET revision=2")],
   [()=>run("INSERT INTO shop_admins VALUES(?)",uid),()=>run("DELETE FROM shop_admins WHERE uid=?",uid)],
   [()=>setRole({...role(),generation:3}),()=>setRole(normalRole)],
   [()=>run("UPDATE sessions SET expires_at='2000-01-01' WHERE user_id=?",uid),()=>run("UPDATE sessions SET expires_at=? WHERE user_id=?",new Date(Date.now()+600000).toISOString(),uid)],
   [()=>run("UPDATE society_presence SET x=x+1 WHERE actor=?",uid),()=>run("UPDATE society_presence SET x=? WHERE actor=?",scene.x,uid)]
  ]){const p=await gate(presence,'/presence');assert.equal(p.allowed,true);mutate();assert.equal(await G.refreshQa6PolicePresence(db,p.presenceProof,uid,presence,Date.now()),null);restore()}
  const a=await gate(presence,'/presence'),b=await gate(presence,'/presence');assert.ok(a.allowed&&b.allowed);
  const refreshed=await G.refreshQa6PolicePresence(db,a.presenceProof,uid,presence,Date.now());assert.deepEqual(refreshed,{alias:before.alias});
  assert.equal(await G.refreshQa6PolicePresence(db,b.presenceProof,uid,presence,Date.now()),null,'stale duplicate position CAS');
  assert.ok(pos().seen>before.seen);assert.deepEqual({...pos(),seen:before.seen},{...before});assert.equal(get("SELECT detail FROM society_outfits WHERE actor=?",uid).detail,'{"original":true}');
  assert.equal(count(),0);
  const q=await gate(help,'?crew=0,7');assert.ok(q.allowed);run("UPDATE fixture_static_release SET revision=3");assert.equal((await call(q.proof,help)).ok,false);assert.equal(count(),0);run("UPDATE fixture_static_release SET revision=2");
  const first=await gate(help,'?crew=0,7'),secondRaw=makeHelp(),second=await gate(secondRaw,'?crew=0,7');assert.ok(first.allowed&&second.allowed);
  assert.equal((await call(first.proof,help)).ok,true);assert.equal((await call(second.proof,secondRaw)).replayed,true);assert.equal(count(),1);
  const original=role().policeCall;assert.equal(original.number,1);assert.equal(original.dispatch,undefined);assert.equal(original.subjectScope[0],generation);assert.equal((await F.desk()).call.status,'awaiting-review');
  await deny(presence,'/presence');assert.equal(count(),1);assert.equal(oldOther(),other);
  const ended={...grant,startsAt:Date.now()-100000,expiresAt:Date.now()-1};set(ended);await deny(help);await deny(presence,'/presence');set(grant,'off');await deny(help);
  console.log(JSON.stringify({native:true,actualGateSource:true,actualOriginalRecordOwner:true,actualPackedSceneBridgeLogic:true,sqlitePresenceCAS:true,sqliteCaseFence:true,syntheticReceipts:1,realProductionWrites:0,positionChanged:false,outfitsChanged:false,dispatchCreated:false,negatives:['default-off','wrong-host','wrong-role','extra/moved/vehicle/leave','bad-map','expired','admin/revocation','static map race','stale concurrent refresh','after-call presence denied','fixed UUID replay']}));
 }finally{sql.close()}
}
await native();
if(process.env.CHROMIUM_PATH){
 const F=await setup();F.set();
 const actual=gunzipSync(Buffer.from(input.pocket,'base64')).toString();assert.equal(await fixtureSha(actual),input.pocketSha);
 const phone=actual.slice(actual.indexOf('export const mapPoliceReasons='),actual.indexOf('// Only disclosure and UI focus.'));
 assert.ok(phone.includes('createMapPoliceSubmission'));
 const pageSource=`const cityNames=[];\n${phone}\n
 const $=id=>document.getElementById(id),button=(label,onclick)=>{let b=document.createElement('button');b.textContent=label;b.type='button';b.onclick=onclick;return b};let n=0;
 const refreshPosition=async()=>{const r=await fetch('/api/world/world63/society/presence',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(${JSON.stringify(presence)})});return r.ok};
 const submit=async c=>{const r=await fetch('/api/world/world63/society?crew=0,7',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...c,request:crypto.randomUUID()})});return r.json()};
 const fetchDesk=()=>fetch('/api/world/world63/society?feed=police',{cache:'no-store'}).then(r=>r.json());
 const gate=createMapPoliceSubmission({scope:()=> 'synthetic-same-role',refreshPosition,submit});installWorld63Phone({link:$('link'),dialog:$('phone'),frame:$('old'),scope:()=> 'synthetic-same-role',submit,refreshPosition,fetchDesk,button,submitPolice:gate});`;
 const server=createServer(async(req,res)=>{
  try{
   const u=new URL(req.url,'http://127.0.0.1'),json=(n,b)=>{res.writeHead(n,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(b))};
   if(u.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end('<meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><style>dialog{max-width:90vw;max-height:90vh;overflow:auto}button{padding:12px;margin:4px}</style><a id=link href=/phone>手机</a><dialog id=phone><iframe id=old></iframe></dialog><script type=module src=/ui.js></script>');return}
   if(u.pathname==='/ui.js'){res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8'});res.end(pageSource);return}
   if(req.method==='GET'&&u.searchParams.get('feed')==='police'){json(200,await F.desk());return}
   let raw='';for await(const c of req)raw+=c;const a=JSON.parse(raw),tail=u.pathname.slice(PATH.length)+u.search;
   // Logical protected QA6 host only within this isolated test harness;
   // the actual browser connects to localhost, never to the real domain.
   const g=await F.gate(a,tail);
   if(!g.allowed){json(403,{error:'该独立警务验收未获准此项写入'});return}
   if(g.presenceProof){const row=await G.refreshQa6PolicePresence(F.db,g.presenceProof,uid,a,Date.now());json(row?200:409,row?{paused:false,nearby:[],alias:row.alias}:{error:'position changed'});return}
   const result=await F.call(g.proof,a);json(result.ok?200:409,result.ok?{me:{history:result.history}}:{error:'command not approved'})
  }catch(e){res.writeHead(500);res.end(JSON.stringify({error:e.message}))}
 });server.listen(0,'127.0.0.1');await once(server,'listening');
 const {chromium}=createRequire(import.meta.url)('playwright');let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--disable-dev-shm-usage']});
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port+'/');await page.getByText('手机',{exact:true}).click();
  const dialog=page.locator('#phone');await dialog.getByRole('button',{name:'请求协助',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#world63PoliceReceipt')?.textContent.includes('请求协助 · 已记录，待核实 · 已附游戏内位置'),{},{timeout:15000});
  assert.equal(F.count(),1);assert.equal(F.role().policeCall.dispatch,undefined);assert.equal(F.pos().x,scene.x);assert.equal(F.pos().y,scene.y);assert.deepEqual(errors,[]);
  console.log(JSON.stringify({browser:true,viewport:[390,844],actualOfficialPhone:true,realLocalHTTP:true,actualNewGate:true,actualOriginalNamedOwner:true,oneSyntheticCall:true,positionChanged:false,dispatchCreated:false,productionWrites:0}));
 }finally{await browser?.close();await new Promise(r=>server.close(r));F.sql.close()}
}
