// Narrow, revocable QA6 self-driving acceptance. No new login, role, vehicle,
// money, title or map authority. The original handlers still perform their
// normal authenticated transaction, possession, geometry, clock and CAS checks.
export const QA6_DRIVE_ORIGIN='https://qa6.xn--fjqs1p.shop';
const bodyPath='/api/world/world63/society',presencePath=bodyPath+'/presence';
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const fields=(x,allowed)=>obj(x)&&Object.keys(x).every(k=>allowed.includes(k));
const exact=(x,keys)=>fields(x,keys)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const id=x=>typeof x==='string'&&x.length>0&&x.length<=160&&x.trim()===x;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const d=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
function policy(env,now){
 if(env?.WORLD63_QA6_EGRESS_ACTIVE!=='qa6-native-egress-v1'||!id(env?.XILE_OWNER_UID))return null;
 try{const g=JSON.parse(env.WORLD63_SIGNED_ORDINARY_EGRESS_SCOPE);
  if(!exact(g,['v','uid','cid','generation','expiresAt'])||g.v!==1||!id(g.uid)||!id(g.cid)||g.uid===env.XILE_OWNER_UID||
    !Number.isSafeInteger(g.generation)||g.generation<1||!Number.isSafeInteger(g.expiresAt)||g.expiresAt<=now||g.expiresAt-now>7200000)return null;
  return g
 }catch{return null}
}
// Only real authenticated requests are recorded, never a client supplied flag.
const approvedWrites=new WeakMap(),guardedDatabases=new WeakMap();
const samePolicy=(a,b)=>!!a&&!!b&&a.v===b.v&&a.uid===b.uid&&a.cid===b.cid&&a.generation===b.generation&&a.expiresAt===b.expiresAt;
const currentSql=`SELECT u.id uid,u.username,
 CASE WHEN EXISTS(SELECT 1 FROM shop_admins a WHERE a.uid=u.id) THEN 1 ELSE 0 END admin,
 json_extract(p.body,'$.cid') cid,COALESCE(json_extract(p.body,'$.generation'),1) generation,
 COALESCE(json_extract(p.body,'$.health'),100) health,json_extract(p.body,'$.deceased') deceased,
 json_extract(p.body,'$.lifeStatus') lifeStatus,json_extract(p.body,'$.suspended') suspended,
 json_extract(p.body,'$.incident') incident,json_extract(p.body,'$.caravan') caravan,
 json_extract(p.body,'$.ride') ride,json_extract(p.body,'$.highwayJourney') highway,
 json_extract(p.body,'$.railJourney') rail,json_extract(p.body,'$.metro2Journey') metro
 FROM users u JOIN society_entities p ON p.kind='people' AND p.entity_id=u.id
 CROSS JOIN society_world w WHERE u.id=?1 AND w.singleton=1 AND p.revision<=w.version
 AND json_extract(w.body,'$.format')=2`;
async function own(req,env,authorize,now=Date.now){
 const g=policy(env,now()),url=new URL(req.url),o=req.headers.get('Origin');
 if(!g||url.origin!==QA6_DRIVE_ORIGIN||typeof authorize!=='function'||!env?.XILE_DB?.prepare||
    o!==null&&o!==url.origin||req.method==='POST'&&o!==url.origin)return null;
 try{
  if(await authorize(req,env)!==g.uid)return null;
  const p=await env.XILE_DB.prepare(currentSql).bind(g.uid).first();
  const live=policy(env,now());if(!samePolicy(live,g)||p?.uid!==g.uid||p.username!=='xile_qa_06'||
    p.cid!==g.cid||p.generation!==g.generation||p.admin!==0||!Number.isFinite(p.health)||p.health<=0||
    p.deceased!==null&&p.deceased!==0||p.lifeStatus==='deceased'||p.suspended!==null&&p.suspended!==0||p.incident!==null||
    p.ride!==null||p.highway!==null||p.rail!==null||p.metro!==null)return null;
  return {person:p,grant:g}
 }catch{return null}
}
// A streamed request can arrive after the first authenticated read. Bind it
// to the same approved original role AND native vehicle title, not mutable
// parking pose/receipt/condition snapshots. Current eligibility and the
// existing owner's own transaction/CAS are still required on every POST.
function titleKey(p){
 if(p.caravan===null)return JSON.stringify(['none']);
 try{const c=JSON.parse(p.caravan);if(!obj(c))return null;
  return JSON.stringify(['title',c.vehicleInstanceId??null,c.plate??null,c.purchased??null,c.model??null,c.city??null,c.insuredUntil??null,c.rentedUntil??null])
 }catch{return null}
}
async function afterBody(req,env,authorize,first,now){
 const next=await own(req,env,authorize,now),oldKey=titleKey(first.person);
 if(!next||!samePolicy(first.grant,next.grant)||!samePolicy(next.grant,policy(env,now()))||oldKey===null||oldKey!==titleKey(next.person))return null;
 return next.person
}
async function readBody(req,limit=800){try{
 if(req.headers.get('Content-Type')!=='application/json')return null;
 const reader=req.clone().body?.getReader();if(!reader)return null;
 const bytes=new Uint8Array(limit);let n=0;
 try{for(;;){let {value,done}=await reader.read();if(done)break;
  if(n+value.byteLength>limit){void reader.cancel();return null}bytes.set(value,n);n+=value.byteLength}
 }finally{reader.releaseLock()}
 const a=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,n)));return obj(a)?a:null
}catch{return null}}
export function qa6DriveMapAuthorize(authorize,{now=Date.now}={}){
 return async(req,env)=>{
  const first=await own(req,env,authorize,now);if(!first)return null;
  if(req.method==='POST'){
   // Existing signed-map walking/door/floor only, with original pin + scene
   // source verification. Do not open rail, air, sea or other pilot commands.
   const u=new URL(req.url),a=await readBody(req,32768);
   if(!u.pathname.startsWith('/world63-map/')||!a)return null;
   const action=u.pathname.split('/').at(-1);
   if(!['guide','search','crowd'].includes(action)&&!(action==='pose'&&['move','enter','exit','level'].includes(a.action)))return null;
   const p=await afterBody(req,env,authorize,first,now);
   return p&&rememberApproved(req,first.grant,p)?p.uid:null
  }else if(!['GET','HEAD'].includes(req.method))return null;
  return rememberApproved(req,first.grant,first.person)?first.person.uid:null
 }
}
function vehicleTitle(p){try{
 const c=JSON.parse(p.caravan??'null');return c&&id(c.plate)&&nat(c.purchased)&&nat(c.model)&&nat(c.condition)&&c.condition>0?c:null
}catch{return null}}
function parkingAllowed(a,p){
 const c=vehicleTitle(p),k=['type','op','scope','plate','purchased','request'];
 if(!c||a.type!=='vehicleParking'||!d(a.scope)||a.plate!==c.plate||a.purchased!==c.purchased||!uuid(a.request))return false;
 if(a.op==='preparePickup')return exact(a,k)||exact(a,[...k,'resumeSeated'])&&a.resumeSeated===true;
 if(a.op==='depart')return exact(a,[...k,'pickupId'])&&uuid(a.pickupId);
 return a.op==='park'&&exact(a,k)
}
function presenceAllowed(a,p){
 if(exact(a,['leave']))return a.leave===true;
 if(!fields(a,['room','emote','x','y','vehicle','directing','driving','parkingDriving','angle','paint','livery','style','color','working','brake','item','playing'])||
    a.room!=='street'||!Number.isSafeInteger(a.x)||!Number.isSafeInteger(a.y)||a.directing!==false||
    typeof a.vehicle!=='boolean'||typeof a.driving!=='boolean'||typeof a.parkingDriving!=='boolean'||
    !(a.emote==null||typeof a.emote==='string'&&a.emote.length<=64)||
    !(a.item==null||a.item==='')||!(a.playing==null||a.playing===false))return false;
 if(!a.vehicle)return a.driving===false;
 // A native car already belongs to this person. Actual title/style and
 // continuity remain the existing server parking and presence owner's job.
 return !!vehicleTitle(p)&&a.parkingDriving===true&&typeof a.style==='string'&&/^[a-z0-9-]{1,30}$/.test(a.style)&&a.style!=='tram'&&
    Number.isFinite(a.angle)&&nat(a.paint)&&nat(a.livery)&&typeof a.color==='string'&&a.color.length<=40&&a.working===false&&typeof a.brake==='boolean'
}
export async function qa6DriveWriteAllowed(req,env,authorize,{now=Date.now}={}){
 const url=new URL(req.url);
 if(url.origin!==QA6_DRIVE_ORIGIN||url.search||req.method!=='POST'||![bodyPath,presencePath].includes(url.pathname)||
    req.headers.get('X-Xile-Map-Mode')!=='national-63')return false;
 const first=await own(req,env,authorize,now);if(!first)return false;
 const a=await readBody(req);if(!a)return false;
 const p=await afterBody(req,env,authorize,first,now);if(!p)return false;
 const allowed=url.pathname===bodyPath?parkingAllowed(a,p):presenceAllowed(a,p);
 return allowed&&rememberApproved(req,first.grant,p)
}

// The original owner controls every mutation, including map/parking CAS.
// A second authorization layer is attached only to this exact QA6 request
// and never widens anything. Its SQLite predicate is executed *inside*
// each original transaction, rather than trusting an earlier JS lookup.
function rememberApproved(req,grant,person){
 const title=titleKey(person);if(title===null)return false;
 const old=approvedWrites.get(req);
 if(old)return samePolicy(old.grant,grant)&&old.title===title;
 approvedWrites.set(req,Object.freeze({grant:Object.freeze({...grant}),title}));
 return true
}
const titlePaths=['vehicleInstanceId','plate','purchased','model','city','insuredUntil','rentedUntil'];
const wallMs=`(CAST(strftime('%s','now') AS INTEGER)*1000+CAST(substr(strftime('%f','now'),4,3) AS INTEGER))`;
const wallIso="strftime('%Y-%m-%dT%H:%M:%fZ','now')";
function predicate(proof,sessionHash){
 const {grant:g,title}=proof,parts=JSON.parse(title),bind=[g.uid,g.uid,g.cid,g.generation];
 const titleSql=parts[0]==='none'?"json_extract(p.body,'$.caravan') IS NULL":
   "json_type(p.body,'$.caravan')='object' AND "+titlePaths.map(k=>"json_extract(p.body,'$.caravan."+k+"') IS ?").join(' AND ');
 if(parts[0]!=='none')bind.push(...parts.slice(1));
 return {sql:`EXISTS(SELECT 1 FROM users u JOIN society_entities p ON p.kind='people' AND p.entity_id=u.id
  CROSS JOIN society_world w WHERE u.id=? AND u.username='xile_qa_06' AND w.singleton=1
    AND p.revision<=w.version AND json_extract(w.body,'$.format')=2
    AND NOT EXISTS(SELECT 1 FROM shop_admins a WHERE a.uid=?)
    AND json_extract(p.body,'$.cid') IS ? AND COALESCE(json_extract(p.body,'$.generation'),1) IS ?
    AND COALESCE(json_extract(p.body,'$.health'),100)>0 AND typeof(COALESCE(json_extract(p.body,'$.health'),100)) IN ('integer','real')
    AND COALESCE(json_extract(p.body,'$.deceased'),0)=0 AND COALESCE(json_extract(p.body,'$.lifeStatus'),'')!='deceased'
    AND COALESCE(json_extract(p.body,'$.suspended'),0)=0 AND json_extract(p.body,'$.incident') IS NULL
    AND json_extract(p.body,'$.ride') IS NULL AND json_extract(p.body,'$.highwayJourney') IS NULL
    AND json_extract(p.body,'$.railJourney') IS NULL AND json_extract(p.body,'$.metro2Journey') IS NULL
    AND ${titleSql}) AND ${wallMs}<? AND EXISTS(SELECT 1 FROM sessions WHERE token_hash=? AND user_id=? AND expires_at>${wallIso})`,
    bind:[...bind,g.expiresAt,sessionHash,g.uid]}
}
function guardConnection(db,proof,sessionHash,env,pin){
 const f=predicate(proof,sessionHash),objects=new WeakMap();
 const guard=()=>{if(!samePolicy(proof.grant,policy(env,Date.now())))throw Error('QA6 request authorization expired');
  // CASE lazily evaluates the error arm only for a stale authorization.
  // D1 executes every statement of batch in one SQLite transaction; an
  // error here prevents all following owner writes, including RETURNING.
  return db.prepare("SELECT CASE WHEN "+f.sql+" THEN 1 ELSE json_extract('qa6_stale_authority','$') END AS ok").bind(...f.bind)};
 const transact=async(stmts)=>{const rs=await db.batch([guard(),...stmts]);return rs.slice(1)};
 const safeRead=sql=>/^\s*SELECT\b/i.test(sql);
 function wrap(stmt,sql){
  const info={stmt,sql};
  const proxy={
   bind(...args){return wrap(stmt.bind(...args),sql)},
   async first(column){
    if(safeRead(sql))return column===undefined?stmt.first():stmt.first(column);
    const [r]=await transact([stmt]),row=r?.results?.[0]??null;
    return column===undefined?row:row?.[column]??null
   },
   async all(){if(safeRead(sql))return stmt.all();const [r]=await transact([stmt]);return r},
   async run(){const [r]=await transact([stmt]);return r},
   async raw(...args){if(!safeRead(sql))throw Error('QA6 unsupported mutating raw statement');return stmt.raw(...args)}
  };
  objects.set(proxy,info);return Object.freeze(proxy)
 }
 const wrapper=Object.freeze({
  prepare(sql){return wrap(db.prepare(sql),sql)},
  async batch(list){if(!Array.isArray(list)||!list.length)throw Error('QA6 invalid original transaction');
   const original=list.map(s=>{const q=objects.get(s);if(!q)throw Error('QA6 unknown prepared statement');return q});
   // Original read batches do not require a new transaction predicate.
   // Every batch containing a mutation is guarded as one atomic unit.
   const statements=original.map(q=>q.stmt);
   return original.every(q=>safeRead(q.sql))?db.batch(statements):transact(statements)
  }
 });
 guardedDatabases.set(wrapper,Object.freeze({proof,sessionHash,pin,base:db}));return wrapper
}
export const isQa6GuardedDatabase=db=>!!db&&guardedDatabases.has(db);
const samePin=(a,b)=>!a&&!b||!!a&&!!b&&a.revision===b.revision&&a.manifestDigest===b.manifestDigest;
export async function qa6BindCurrentDatabase(req,env,pin=null){
 const proof=approvedWrites.get(req);if(!proof||!samePolicy(proof.grant,policy(env,Date.now()))||!env.XILE_DB?.batch)return null;
 const fixedPin=pin?Object.freeze({revision:pin.revision,manifestDigest:pin.manifestDigest}):null;
 if(fixedPin&&(!id(fixedPin.revision)||!d(fixedPin.manifestDigest)))return null;
 const previous=guardedDatabases.get(env.XILE_DB);
 if(previous)return previous.proof===proof&&(!fixedPin||samePin(previous.pin,fixedPin))?env:null;
 const token=req.headers.get('cookie')?.split(/; */).find(c=>c.startsWith('__Host-xile_session='))?.slice('__Host-xile_session='.length);
 if(typeof token!=='string'||token.length<8||token.length>512)return null;
 // A real session was already verified by the original authorize callback.
 // Retain only its hash privately for the final SQL predicate, not the token.
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),b=>b.toString(16).padStart(2,'0')).join('');
 if(!samePolicy(proof.grant,policy(env,Date.now())))return null;
 return {...env,XILE_DB:guardConnection(env.XILE_DB,proof,hash,env,fixedPin)}
}
