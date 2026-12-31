// Official candidate: default closed, one immutable existing synthetic NPC only.
// No migration runner, salary/lease/asset route or credentials.
export const formalNpcZeroOpeningControlPath='/api/world/world63/society/formal-npc-economy-opening/control';
const canonical='https://xn--fjqs1p.shop';
const realPin=Object.freeze({epochId:'national-initial-world.formal.v2',epochAt:1802479753842,ordinal:46,subjectHash:'804140a52677750bcf5166c47b6c125f13a868de0cfaa278ca0a5a3ea625ba68'});
const headers={'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'};
const modes=new Set(['owner-inspection-npc-zero-open-v1','owner-approved-npc-zero-open-v1']);
const reply=(x,status=200)=>Response.json(x,{status,headers}),N=n=>Number.isSafeInteger(n)&&n>=0;
const C=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(C).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+C(x[k])).join(',')+'}'):JSON.stringify(x);
const H=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(C(x)))),n=>n.toString(16).padStart(2,'0')).join('');
const F=(db,s,...a)=>db.prepare(s).bind(...a).first(),P=(db,s,...a)=>db.prepare(s).bind(...a);
const epochSQL="SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1";
const requiredSchema=['society_npc_economic_principals','society_npc_economic_authorizations','society_npc_economic_housing','bank_npc_principal_unique','bank_npc_insert_guard','bank_npc_identity_guard','npc_proof_immutable','npc_proof_no_delete','bank_npc_balance_guard','bank_npc_delete_guard','npc_market_guard_person_insert','npc_market_guard_person_update','npc_market_guard_formal_member_insert','npc_market_guard_formal_member_update','npc_market_guard_typed_rent','npc_market_guard_formal_assignment','society_guard','npc_economic_actor_guard','society_post','users_npc_key_guard'];
export async function createFormalNpcZeroOpeningRuntime(Pop,{authorize,readClock,pin=realPin}={}){
 if(typeof authorize!=='function'||typeof readClock!=='function'||typeof Pop?.readFormalPopMember!=='function'||!Pop.formalPopDurableAuthority)throw Error('owner dependencies');
 const subject=async(env)=>{
  const db=env.XILE_DB,m=await Pop.readFormalPopMember(db,pin,Pop.formalPopDurableAuthority);if(!m?.materialized||m.sourceKind!=='generated-npc'||m.current?.lifeState!=='active'||m.registeredGeneration!==1||!m.current.occupation)return null;
  const rows=(await db.prepare(`SELECT w.version,json_extract(w.body,'$.now') now,m.cid,m.generation,m.revision,m.state_hash,m.current_json,j.request_id choice,j.firm_key,j.role_key,j.employer_id,json_extract(m.current_json,'$.occupation.assignmentId') assignment,
 (SELECT count(*) FROM society_pop_events e WHERE e.epoch_id=m.epoch_id AND e.epoch_at=m.epoch_at AND e.ordinal=m.ordinal AND e.cid=m.cid AND e.generation=m.generation AND e.event_type='appointment' AND json_extract(e.next_state_json,'$.occupation.assignmentId')=json_extract(m.current_json,'$.occupation.assignmentId') AND json_extract(e.next_state_json,'$.occupation.employerId')=j.employer_id AND json_extract(e.next_state_json,'$.occupation.roleKey')=j.role_key) appointments,
 EXISTS(SELECT 1 FROM users u WHERE u.id=m.cid OR u.id=m.source_key) collision
 FROM society_pop_members m JOIN world63_formal_job_choice_receipts j ON j.epoch_id=m.epoch_id AND j.epoch_at=m.epoch_at AND j.ordinal=m.ordinal AND j.cid=m.cid AND j.generation=m.generation AND j.outcome='candidate-selected' CROSS JOIN society_world w
 WHERE w.singleton=1 AND m.epoch_id=? AND m.epoch_at=? AND m.ordinal=? AND m.source_kind='generated-npc' AND EXISTS(SELECT 1 FROM (${epochSQL}) e WHERE e.request_id=m.epoch_id AND e.world_ms=m.epoch_at)`).bind(pin.epochId,pin.epochAt,pin.ordinal).all()).results;
  if(rows.length!==1)return null;const r=rows[0],hash=await H([pin.epochId,pin.epochAt,pin.ordinal,r.cid,r.generation,r.assignment,r.choice,r.firm_key,r.role_key,r.employer_id]);const key='npc-economy:'+await H([pin.epochId,pin.epochAt,r.cid,r.generation]);
  if(hash!==pin.subjectHash||r.appointments!==1||r.collision||r.cid!==m.registeredCid||r.generation!==m.registeredGeneration||r.revision!==m.overlayRevision||r.state_hash!==await H(m.current)||r.current_json!==C(m.current)||!N(r.version)||!N(r.now)||r.role_key!==m.current.occupation.roleKey||r.employer_id!==m.current.occupation.employerId||r.assignment!==m.current.occupation.assignmentId)return null;
  if(await F(db,'SELECT 1 bad FROM users WHERE id=?',key))return null;
  const clock=await readClock(env);if(!N(clock?.worldMs)||clock.worldMs<r.now)return null;
  return {...r,key};
 };
 const schemaReady=async db=>{
  const rows=(await db.prepare('SELECT name FROM sqlite_master WHERE name IN ('+requiredSchema.map(()=>'?').join(',')+')').bind(...requiredSchema).all()).results;
  if(rows.length!==requiredSchema.length)return false;
  const fk=(await db.prepare("PRAGMA foreign_key_list('bank_accounts')").all()).results,cols=(await db.prepare("PRAGMA table_info('bank_accounts')").all()).results;
  return fk.some(x=>x.from==='user_id'&&x.table==='users'&&x.to==='id'&&x.on_delete==='CASCADE')&&fk.some(x=>x.from==='npc_principal_key'&&x.table==='society_npc_economic_principals'&&x.to==='principal_key')&&cols.some(x=>x.name==='npc_principal_key'&&x.notnull===0)&&cols.some(x=>x.name==='user_id'&&x.pk===1)
 };
 const readAccount=async(db,s)=>{
  const rows=(await db.prepare(`SELECT p.principal_key,p.epoch_id,p.epoch_at,p.ordinal,p.cid,p.generation,p.actor_revision,p.actor_json,b.deposit,b.frozen,b.user_id,b.card_token,
 (SELECT count(*) FROM society_receipts WHERE actor=p.principal_key) receipts,(SELECT count(*) FROM bank_accounts WHERE npc_principal_key=p.principal_key) accounts
 FROM society_npc_economic_principals p LEFT JOIN bank_accounts b ON b.npc_principal_key=p.principal_key WHERE p.principal_key=? OR (p.epoch_id=? AND p.epoch_at=? AND p.ordinal=?) OR (p.cid=? AND p.generation=?)`).bind(s.key,pin.epochId,pin.epochAt,pin.ordinal,s.cid,s.generation).all()).results;
  if(rows.length>1)return null;const r=rows[0];if(!r)return {exists:false,zero:false};const exact=r.principal_key===s.key&&r.epoch_id===pin.epochId&&r.epoch_at===pin.epochAt&&r.ordinal===pin.ordinal&&r.cid===s.cid&&r.generation===s.generation&&r.accounts===1&&r.user_id===null&&r.card_token==='disabled:'+s.key&&r.frozen===0;
  if(!exact)return null;return {exists:true,zero:r.deposit===0&&r.actor_revision===0&&r.actor_json==='{"homeRevision":0}'&&r.receipts===0}
 };
 const run=async(env,op)=>{
  const s=await subject(env);if(!s)return reply({ok:false,stage:'subject-unverified'},409);
  const db=env.XILE_DB,ready=await schemaReady(db);if(!ready)return op==='inspect'?reply({ok:true,subjectVerified:true,schemaReady:false,accountExists:false,zeroOpening:false}):reply({ok:false,stage:'schema-not-ready'},409);
  const old=await readAccount(db,s);if(!old)return reply({ok:false,stage:'account-conflict'},409);
  if(op==='inspect')return reply({ok:true,subjectVerified:true,schemaReady:true,accountExists:old.exists,zeroOpening:old.zero});
  if(old.exists)return old.zero?reply({ok:true,accountExists:true,zeroOpening:true,replayed:true}):reply({ok:false,stage:'existing-nonzero-or-active-account'},409);
  // Both inserts are one atomic D1 batch. Existing exact source/member,
  // current epoch, actual appointment/post and collision checks all survive
  // until insertion. No debit/credit, login, player, receipt or world update.
  let attempted=false;
  try{attempted=true;await db.batch([
   P(db,`INSERT INTO society_npc_economic_principals SELECT ?,m.epoch_id,m.epoch_at,m.ordinal,m.cid,m.generation,m.revision,?,0,'{"homeRevision":0}' FROM society_pop_members m WHERE m.epoch_id=? AND m.epoch_at=? AND m.ordinal=? AND m.cid=? AND m.generation=? AND m.revision=? AND m.state_hash=? AND m.source_kind='generated-npc' AND EXISTS(SELECT 1 FROM (${epochSQL}) e WHERE e.request_id=m.epoch_id AND e.world_ms=m.epoch_at) AND NOT EXISTS(SELECT 1 FROM users WHERE id IN(?,m.cid,m.source_key)) AND EXISTS(SELECT 1 FROM world63_formal_job_choice_receipts j WHERE j.epoch_id=m.epoch_id AND j.epoch_at=m.epoch_at AND j.ordinal=m.ordinal AND j.cid=m.cid AND j.generation=m.generation AND j.request_id=? AND j.outcome='candidate-selected' AND j.firm_key=? AND j.role_key=? AND j.employer_id=?) AND EXISTS(SELECT 1 FROM society_pop_events x WHERE x.epoch_id=m.epoch_id AND x.epoch_at=m.epoch_at AND x.ordinal=m.ordinal AND x.cid=m.cid AND x.generation=m.generation AND x.event_type='appointment' AND json_extract(x.next_state_json,'$.occupation.assignmentId')=? AND json_extract(x.next_state_json,'$.occupation.employerId')=? AND json_extract(x.next_state_json,'$.occupation.roleKey')=?)`,s.key,s.now,pin.epochId,pin.epochAt,pin.ordinal,s.cid,s.generation,s.revision,s.state_hash,s.key,s.choice,s.firm_key,s.role_key,s.employer_id,s.assignment,s.employer_id,s.role_key),
   P(db,"INSERT INTO bank_accounts(user_id,deposit,card_token,frozen,created_at,npc_principal_key) VALUES(NULL,0,?,0,?,?)",'disabled:'+s.key,String(s.now),s.key)
  ])}catch{/* do not re-submit; exact account state decides */}
  try{const fresh=await subject(env),a=fresh&&await readAccount(db,fresh);if(a?.exists&&a.zero)return reply({ok:true,accountExists:true,zeroOpening:true})}catch{}
  return reply({ok:false,stage:attempted?'opening-result-unconfirmed':'opening-unavailable'},409)
 };
 return async(request,env)=>{
  const mode=env.WORLD63_NPC_ECONOMY_ZERO_OPEN;if(!modes.has(mode))return reply({error:'not-open'},404);
  const u=new URL(request.url);if(u.origin!==canonical||u.pathname!==formalNpcZeroOpeningControlPath||u.search||!['GET','POST'].includes(request.method))return reply({error:'invalid-owner-request'},400);
  let uid;try{uid=await authorize(request,env)}catch{return reply({error:'auth-unavailable'},503)}
  if(typeof uid!=='string'||uid!==env.XILE_OWNER_UID)return reply({error:'not-authorized'},403);
  if(request.method==='POST'){
   if(request.headers.get('origin')!==canonical||request.headers.get('content-type')!=='application/json'||request.headers.get('X-Xile-Map-Mode')!=='national-63')return reply({error:'invalid-request'},403);
   let input;try{const raw=await request.text();if(raw.length>80)return reply({error:'invalid-request'},400);input=JSON.parse(raw)}catch{return reply({error:'invalid-request'},400)}
   if(!input||Object.keys(input).length!==1||!['inspect','open'].includes(input.op))return reply({error:'invalid-op'},400);
   if(input.op==='open'&&mode!=='owner-approved-npc-zero-open-v1')return reply({error:'operation-not-open'},403);
   try{return await run(env,input.op)}catch{return reply({ok:false,stage:'source-unavailable'},503)}
  }
  const nonce=Array.from(crypto.getRandomValues(new Uint8Array(18)),v=>v.toString(16).padStart(2,'0')).join('');
  const button=mode==='owner-approved-npc-zero-open-v1'?'<button data-op="open">执行已授权的零余额开户</button>':'';
  const html='<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>站长 · NPC零余额账户</title><style nonce="'+nonce+'">body{font:16px/1.6 system-ui;background:#f4f6f8;color:#17212a;margin:0}main{max-width:560px;margin:24px auto;padding:20px;background:white}button{display:block;width:100%;padding:12px;margin:10px 0;font:inherit}output{display:block;min-height:40px}</style></head><body><main><h1>正式NPC零余额经济账户</h1><p>当前模式：'+(button?'已授权开户':'只读核验')+'。仅原已任用的一名NPC，不发钱、不改位置、不发工资、不租房、不建立登录账号。</p><button data-op="inspect">只读核验</button>'+button+'<output role="status" aria-live="polite">尚未执行</output></main><script nonce="'+nonce+'">const b=[...document.querySelectorAll("button[data-op]")],o=document.querySelector("output");let busy=false;b.forEach(x=>x.addEventListener("click",async()=>{if(busy)return;const op=x.dataset.op;if(op==="open"&&!confirm("确认仅为已批准NPC开立零余额经济账户？"))return;busy=true;b.forEach(x=>x.disabled=true);o.textContent="处理中…";try{const r=await fetch(location.pathname,{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json","X-Xile-Map-Mode":"national-63"},body:JSON.stringify({op})});const v=await r.json();o.textContent=v.ok?(v.accountExists&&v.zeroOpening?"已核证唯一零余额经济账户":v.accountExists?"已有账户，未改动":v.schemaReady?"已核证对象及账户结构，尚未开户":"已核证对象，账户结构尚未迁移"):"未完成；请核对授权及已提交记录，勿重复操作"}catch{o.textContent="请求未完成；请核对已提交记录，勿重复操作"}finally{busy=false;b.forEach(x=>x.disabled=false)}}));</script></body></html>';
  return new Response(html,{headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'nonce-"+nonce+"'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"}});
 };
}
