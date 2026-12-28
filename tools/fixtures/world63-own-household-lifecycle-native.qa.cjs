const assert=require('node:assert/strict'),vm=require('node:vm'),crypto=require('node:crypto'),{DatabaseSync}=require('node:sqlite');
const uri=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const digest=s=>crypto.createHash('sha256').update(s).digest('hex');
async function run({source,composer,fixtureTest,pin}){
 assert.equal(digest(source),pin.moduleSha);
 const tool=await import(uri(composer)),patch=tool.patchOwnHouseholdLifecycle(source),old=await import(uri(source)),next=await import(uri(patch.next));
 assert.equal(next.formalHouseholdSQL,old.formalHouseholdSQL);
 const i=fixtureTest.indexOf('function fixture(){'),j=fixtureTest.indexOf("\ntest('same formal actor",i);
 assert(i>=0&&j>i);
 const api=old.formalHouseholdPath,fixture=new Function('DatabaseSync','api',fixtureTest.slice(i,j)+';return fixture;')(DatabaseSync,api);
 const f=fixture(),queries=[],prepare=f.binding.prepare;
 f.binding.prepare=function(sql){queries.push(sql);return prepare(sql)};
 const fetcher=mod=>mod.fetchFormalHouseholdEconomy(f.request(api),f.env,()=> 'self');
 const view=async mod=>{const r=await fetcher(mod);assert.equal(r.status,200);return r.json()};
 const stable=async status=>{
  queries.length=0;const before=f.changes(),a=await view(old);const originalQueries=[...queries];queries.length=0;
  const b=await view(next);assert.deepEqual(queries,originalQueries);assert.equal(queries.length,2);
  const {lifecycleEvidence:life,...rest}=b;
  assert.deepEqual(rest,a);assert.equal(life.accountIssuedMarriageRecord,status);
  for(const k of ['currentLifeMarriageStatus','formalHouseholdType','coResidentCount','splitHouseholdStatus','relocationHistory','birthParentStatus','retirementStatus'])assert.equal(life[k],null,k);
  assert.equal(life.sharedRights,false);assert.equal(f.changes(),before);assert.equal(b.permissions.sharedWallet,false);assert.equal(b.permissions.sharedHousing,false);
  const wire=JSON.stringify(life);for(const x of ['peer-private-role','private nickname','self-role-id','cert','9999'])assert(!wire.includes(x),x);
  return b
 };
 async function renderPacket(packet){
  const r=await next.fetchFormalHouseholdEconomy(f.request(api+'/panel.js'),f.env,()=> 'self');assert.equal(r.status,200);const js=await r.text();new vm.Script(js);
  const listeners={},wListeners={};
  const make=tag=>({tag,textContent:'',children:[],setAttribute(){},append(...x){this.children.push(...x)},replaceChildren(...x){this.children=x}});
  const root=make('main'),document={hidden:false,createElement:make,querySelector:id=>id==='#household-economy'?root:null,addEventListener(k,fn){listeners[k]=fn}};
  root.ownerDocument=document;
  let calls=0,reply=packet,resolveRead;
  const context={document,window:{addEventListener(k,fn){wListeners[k]=fn}},AbortController,fetch:async(path,opt)=>{assert.equal(path,api);assert.equal(opt.credentials,'same-origin');calls++;return {ok:true,status:200,json:()=>reply}}};
  vm.createContext(context);vm.runInContext(js,context);await new Promise(r=>setImmediate(r));
  const strings=()=>root.children.map(x=>x.textContent).join('\n');
  const text=strings();assert(text.includes('家庭生命周期 · 本人证据'));assert(text.includes('不能据此认定家庭户或单人户'));assert(text.includes('均未知'));assert(text.includes('近七个游戏日'));assert(!text.includes('peer-private-role'));
  document.hidden=true;listeners.visibilitychange();assert(!strings().includes('婚姻登记凭证'));
  document.hidden=false;
  reply={...packet,lifecycleEvidence:{...packet.lifecycleEvidence,accountIssuedMarriageRecord:'no-matching-record'}};
  listeners.visibilitychange();await new Promise(r=>setImmediate(r));assert(strings().includes('本账号未查到符合条件'));assert.equal(calls,2);
  return text
 }
 try{
  let positive=await stable('record-found'),text=await renderPacket(positive);assert(text.includes('查到本账号关联的一份或多份已签发婚姻记录'));assert(text.includes('不证明本代角色婚姻'));
  const before=f.changes();
  for(const state of ['pending','declined','withdrawn']){f.db.prepare("UPDATE xile_marriage_app_v1 SET state=?").run(state);const b=await stable('no-matching-record');assert.equal(b.membership.marriageRegistered,false)}
  f.db.exec("UPDATE xile_marriage_app_v1 SET state='issued',proposer='third',recipient='peer'");await stable('no-matching-record');
  f.db.exec("UPDATE xile_marriage_app_v1 SET proposer='self';DELETE FROM xile_marriage_certificate_v1");await stable('no-matching-record');
  f.db.exec("INSERT INTO xile_marriage_certificate_v1 VALUES('cert');DELETE FROM xile_marriage_member_v1 WHERE user_id='self'");const absent=await stable('no-matching-record');text=await renderPacket(absent);assert(text.includes('无记录不代表单身'));
  // A malformed JS row cannot silently become known-absent in the new DTO.
  const row=f.db.prepare(next.formalHouseholdSQL).get({1:'self'});for(const bad of [null,undefined,true,'0',-1]){const b=next.formalHouseholdProjection({...row,marriageRegistered:bad});assert.equal(b.lifecycleEvidence.accountIssuedMarriageRecord,'unverified')}
  for(const path of [api+'?actor=peer',api+'/bad'])assert.equal((await next.fetchFormalHouseholdEconomy(f.request(path),f.env,()=> 'self')).status,404);
  assert.equal((await next.fetchFormalHouseholdEconomy(f.request(api,{method:'POST'}),f.env,()=> 'self')).status,405);
  let calls=0;const result=await next.fetchFormalHouseholdEconomy(f.request(api),f.env,()=>{if(++calls===2)f.personSQL.run('people','self',20,JSON.stringify({...f.person,generation:3}));return 'self'});
  assert.equal(result.status,404);assert.deepEqual(await result.json(),{ok:false,error:'请登录正式角色'});
  console.log('ACTUAL_OWN_LIFE_QA '+JSON.stringify({exactLive:pin.moduleSha,actualNativeSQLite:true,issuedFound:true,knownAbsent:6,malformedUnknown:5,otherIdentityOrMissingProofRejected:true,ownLifeChangeDenied:true,noAdditionalQueries:true,allPreviousDTOExact:true,formalEndpointWrites:0,externalPanelSyntax:true,realScriptMinimalDOM:true,hideResetsThenReRead:true,sourceInverse:true,qa:'native SQLite and actual external JS in minimal DOM, no browser/production data'}));
 }finally{f.db.close()}
}
const readline=require('node:readline').createInterface({input:process.stdin,terminal:false});let chunks=[];readline.on('line',line=>{if(line==='END'){readline.close();run(JSON.parse(Buffer.from(chunks.join(''),'base64'))).catch(e=>{console.error(e);process.exitCode=1})}else chunks.push(line)});
