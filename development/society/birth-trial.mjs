// Scoped QA flow before first map entry. The worker supplies the authenticated
// user, release-pinned candidate catalog and an eligible first-registration identity.
export function chooseBirth(catalog,input,seed){
 if(!input||typeof input!=='object'||Array.isArray(input)||
    !Object.keys(input).every(k=>['state','city','ward'].includes(k)&&Number.isSafeInteger(input[k])&&input[k]>=0))return null;
 const {state,city,ward}=input;
 if((city!=null&&state==null)||(ward!=null&&city==null))return null;
 const matches=[];
 for(const [i,[s,c]] of catalog.entries()){
  if((state==null||state===s)&&(city==null||city===c)&&(ward==null||i===ward))matches.push(i)
 }
 if(!matches.length)return null;
 const index=matches[seed%matches.length];
 const [province,town,plot,room,x,y]=catalog[index];
 const cost=ward!=null?3:city!=null?2:state!=null?1:0;
 const door='road-'+plot;
 return {ward:index,state:province,city:town,door,room:String(room),floor:Math.floor(room/100),
  home:door+'#'+room,x,y,cost,remaining:3-cost}
}
// One SQLite statement selects the room and safe sidewalk slot under the
// same write lock. Reserved market units are removed by the catalog builder.
export const saveBirthSQL=`WITH
 request AS MATERIALIZED (SELECT json(?) AS seed, ? AS door, ? AS actor),
 occupied AS MATERIALIZED (
  SELECT json_extract(body,'$.birthHome.home') AS home,
   json_extract(body,'$.birthHome.door') AS entrance,
   json_extract(body,'$.lease.home') AS rent,json_extract(body,'$.homeTitle.home') AS title,
   json_extract(body,'$.lease.door') AS rentedDoor,json_extract(body,'$.homeTitle.door') AS soldDoor
  FROM society_entities WHERE kind='people'
 ),
 rooms AS MATERIALIZED (
  SELECT cast(r.value AS TEXT) AS room, door||'#'||r.value AS address
  FROM request,json_each(?) r
  WHERE NOT EXISTS(SELECT 1 FROM occupied o
   WHERE o.home=door OR (o.entrance=door AND o.home IS NULL)
    OR door||'#'||r.value IN (o.home,o.rent,o.title)
    OR o.rent=door OR o.title=door OR (o.rentedDoor=door AND o.rent IS NULL)
    OR (o.soldDoor=door AND o.title IS NULL))
  AND NOT EXISTS(SELECT 1 FROM world63_residential_family_assignment_v1 a JOIN world63_residential_unit_registration_v1 registered USING(epoch_id,epoch_at,home_id)
    JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) current_epoch ON current_epoch.request_id=a.epoch_id AND current_epoch.world_ms=a.epoch_at
    WHERE registered.door_id=request.door AND registered.floor=CAST(r.value AS INTEGER)/100)
  ORDER BY r.key LIMIT 1
 ),
 landing AS MATERIALIZED (
  SELECT json_extract(seed,'$.x')+d.value AS px
  FROM request,json_each(?) d
  WHERE NOT EXISTS(SELECT 1 FROM society_presence p
   WHERE p.actor!=request.actor AND p.room='street' AND p.seen>?
    AND abs(p.x-(json_extract(seed,'$.x')+d.value))<96 AND abs(p.y-json_extract(seed,'$.y'))<96)
  ORDER BY d.key LIMIT 1
 ),
 selected AS MATERIALIZED (
  SELECT json_set(seed,'$.home',address,'$.room',room,'$.floor',cast(room AS INTEGER)/100,'$.x',px) AS point
   FROM request,rooms,landing
 )
 UPDATE society_entities SET body=json_set(body,'$.birthHome',json((SELECT point FROM selected))),
 revision=(SELECT version FROM society_world WHERE singleton=1)
 WHERE kind='people' AND entity_id=? AND revision=0 AND json_type(body,'$.birthHome') IS NULL
 AND json_extract(body,'$.generation')=1 AND json_type(body,'$.cid')='text'
 AND json_array_length(body,'$.history')=0
 AND EXISTS(SELECT 1 FROM users WHERE id=? AND username=? AND created_at=?)
 AND NOT EXISTS(SELECT 1 FROM society_receipts WHERE actor=?)
 AND EXISTS(SELECT 1 FROM selected)
 RETURNING json_extract(body,'$.birthHome') AS home`;
// Registration remains separate from ownership and the currency ledger.
// Only the authenticated holder may create or revoke an invitation.
const fields=['fitness','agility','learning','craft','social','presence'];
function allocation(input){
 if(!input||Array.isArray(input)||Object.keys(input).length!==6||
  !fields.every(k=>Number.isInteger(input[k])&&input[k]>=2&&input[k]<=10)||
  fields.reduce((a,k)=>a+input[k],0)!==36)return null;
 return Object.fromEntries(fields.map(k=>[k,input[k]]))
}
function placements(offsets,n){
 const result=[];
 function visit(i,chosen){
  if(chosen.length===n){result.push(chosen);return}
  for(;i<offsets.length;i++){
   const x=offsets[i];
   if(chosen.every(v=>Math.abs(x-v)>=32))visit(i+1,[...chosen,x])
  }
 }
 visit(0,[]);
 return result
}
const freshSQL=`e.kind='people' AND e.revision=0 AND json_type(e.body,'$.birthHome') IS NULL
 AND json_extract(e.body,'$.generation')=1 AND json_type(e.body,'$.cid')='text'
 AND length(json_extract(e.body,'$.cid'))>0 AND json_array_length(e.body,'$.history')=0
 AND json_type(e.body,'$.lease') IS NULL AND json_type(e.body,'$.homeTitle') IS NULL
 AND NOT EXISTS(SELECT 1 FROM society_receipts WHERE actor=e.entity_id)
 AND NOT EXISTS(SELECT 1 FROM shop_admins WHERE uid=e.entity_id)
 AND EXISTS(SELECT 1 FROM users WHERE id=e.entity_id AND julianday(created_at)>=julianday(?))`;
const getStats=`SELECT json_object('fitness',fitness,'agility',agility,'learning',learning,'craft',craft,'social',social,'presence',presence) FROM xile_character_stats_v1 WHERE user_id=e.entity_id`;
const familySQL=saveBirthSQL.slice(0,saveBirthSQL.indexOf(' landing AS'))+`
 members AS MATERIALIZED (
  SELECT e.entity_id AS id,row_number() OVER(ORDER BY json_extract(e.body,'$.birthInvite.code'))-1 AS slot,
   json_extract(e.body,'$.cid') AS cid,json_extract(e.body,'$.birthInvite.code') AS code
  FROM society_entities e WHERE ${freshSQL}
   AND json_extract(e.body,'$.birthInvite.cid')=json_extract(e.body,'$.cid')
   AND json_extract(e.body,'$.birthInvite.until')>?
   AND json_extract(e.body,'$.birthInvite.consent')=?
   AND json_extract(e.body,'$.birthInvite.code') IN (SELECT value FROM json_each(?))
   AND (${getStats}) IS json_extract(e.body,'$.birthInvite.prior')
 ),
 landing AS MATERIALIZED (
  SELECT d.value AS offsets FROM request,json_each(?) d
  WHERE NOT EXISTS(SELECT 1 FROM society_presence p,json_each(d.value) candidate
   WHERE p.room='street' AND p.seen>?
    AND abs(p.x-(json_extract(seed,'$.x')+candidate.value))<96 AND abs(p.y-json_extract(seed,'$.y'))<96)
  ORDER BY d.key LIMIT 1
 ),
 chosen AS MATERIALIZED (
  SELECT id,json_set(seed,'$.home',address,'$.room',room,'$.floor',cast(room AS INTEGER)/100,
   '$.x',json_extract(seed,'$.x')+json_extract(offsets,'$['||slot||']')) AS point
  FROM request,members,rooms,landing
  WHERE EXISTS(SELECT 1 FROM members WHERE id=actor)
   AND EXISTS(SELECT 1 FROM society_entities WHERE kind='people' AND entity_id=actor AND json_extract(body,'$.birthChange')=?)
   AND (SELECT count(*) FROM members)=?
   AND (SELECT count(DISTINCT code) FROM members)=(SELECT count(*) FROM members)
   AND (SELECT count(DISTINCT cid) FROM members)=(SELECT count(*) FROM members)
 )
 UPDATE society_entities SET body=json_set(body,'$.birthHome',json((SELECT point FROM chosen WHERE id=entity_id))),
 revision=(SELECT version+1 FROM society_world WHERE singleton=1)
 WHERE kind='people' AND entity_id IN (SELECT id FROM chosen)`;
const readEnrollment=(db,uid,since)=>db.prepare(`SELECT e.revision,json_extract(e.body,'$.birthHome') home,
 json_extract(e.body,'$.birthInvite') invite,json_extract(e.body,'$.cid') cid,
 (${getStats}) stats, (${freshSQL}) AS fresh FROM society_entities e
 WHERE e.kind='people' AND e.entity_id=?`).bind(since,uid).first();
async function registrationScope(uid,record){
 const key=JSON.stringify(['birth-v1',uid,record.cid]);
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key))),b=>b.toString(16).padStart(2,'0')).join('')
}
async function enroll(req,db,uid,catalog,layouts,since,record,reply,origin=null){
 const raw=await req.text();
 if(raw.length>1200)return reply({},400);
 let form;try{form=JSON.parse(raw)}catch{return reply({},400)}
 const bad=()=>reply({},400);
 if(!form||typeof form!=='object'||Array.isArray(form))return bad();
 const now=Date.now(),old=JSON.parse(record.invite),active=old?.until>now&&old.cid===record.cid;
 const stamp=crypto.randomUUID(),sql=(query,...args)=>db.prepare(query).bind(...args);
 const bump=sql(`UPDATE society_world SET version=version+1 WHERE singleton=1 AND EXISTS(
  SELECT 1 FROM society_entities WHERE kind='people' AND entity_id=? AND json_extract(body,'$.birthChange')=?)`,uid,stamp);
 const update=invite=>sql(`UPDATE society_entities AS e SET body=json_set(
  json_remove(body,'$.birthInvite'),'$.birthChange',?,'$.birthInvite',json(?))
  WHERE entity_id=? AND ${freshSQL} AND json_extract(body,'$.cid')=?
   AND json_extract(body,'$.birthInvite') IS ? AND (${getStats}) IS ?`,
  stamp,JSON.stringify(invite),uid,since,record.cid,record.invite,record.stats);
 if(form.op==='issue'||form.op==='cancel'){
  if(Object.keys(form).length!==1)return bad();
  if(form.op==='issue'&&active)return reply({issued:true});
  const invite=form.op==='issue'?{code:crypto.randomUUID(),cid:record.cid,until:now+900000}:null;
  const [r]=await db.batch([update(invite),bump]);
  return r.meta.changes===1?reply({issued:!!invite}):reply({},409)
 }
 if(form.op!=='confirm'||Object.keys(form).some(k=>!['op','choice','stats','members'].includes(k)))return bad();
 const point=chooseBirth(catalog,form.choice,crypto.getRandomValues(new Uint32Array(1))[0]);
 const stats=allocation(form.stats);
 if(!point||!stats||record.stats&&JSON.stringify(stats)!==record.stats)return bad();
 const codes=form.members;
 if(!Array.isArray(codes)||codes.length>4||codes.length===1||new Set(codes).size!==codes.length||
   codes.some(s=>typeof s!=='string'||!/^([a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12})$/.test(s)))return bad();
 const group=codes.length>0;
 if(group&&(!active||!codes.includes(old.code)||point.cost!==3)||!group&&active)return reply({},409);
 if(!group)codes.push(crypto.randomUUID());
 codes.sort();
 const layout=layouts.plans[layouts.index[point.ward]];
 if(!layout)return reply({},409);
 const slots=placements(layout[1],codes.length);
 if(!slots.length)return reply({},409);
 const consent=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([codes,point.ward]))))).join('.');
 if(group&&old.consent&&(old.consent!==consent||JSON.stringify(old.stats)!==JSON.stringify(stats)))
  return reply({locked:true},409);
 const invite={code:group?old.code:codes[0],cid:record.cid,until:group?old.until:now+60000,
  consent,ward:point.ward,size:codes.length,stats,prior:record.stats};
 point.registration=stamp;
 if(group)point.cohortSize=codes.length;
 const changed=`kind='people' AND json_extract(body,'$.birthHome.registration')=?`;
 const roster=sql(`SELECT count(*) n FROM society_entities WHERE kind='people' AND
  json_extract(body,'$.birthInvite.consent')=? AND json_extract(body,'$.birthInvite.until')>?`,consent,now);
 const results=await db.batch([
  update(invite),roster,
  sql(origin?origin.capture(familySQL):familySQL,
   JSON.stringify(point),point.door,uid,JSON.stringify(layout[0]),since,now,consent,JSON.stringify(codes),
   JSON.stringify(slots),now-10000,stamp,codes.length),
  sql(`INSERT INTO xile_character_stats_v1(user_id,fitness,agility,learning,craft,social,presence,revision,updated_at)
   SELECT entity_id,${fields.map(k=>"json_extract(body,'$.birthInvite.stats."+k+"')").join(',')},1,?
   FROM society_entities WHERE ${changed} AND json_extract(body,'$.birthInvite.prior') IS NULL`,new Date(now).toISOString(),stamp),
  sql(`UPDATE society_entities SET body=json_remove(body,'$.birthInvite') WHERE ${changed}`,stamp),
  sql(`UPDATE society_entities SET body=json_remove(body,'$.birthInvite') WHERE kind='people' AND entity_id=?
    AND json_extract(body,'$.birthChange')=? AND json_extract(body,'$.birthInvite.size')=1`,uid,stamp),
  bump
 ]);
 const saved=await readEnrollment(db,uid,since);
 if(saved?.home){const home=JSON.parse(saved.home);if(origin&&home.registration===stamp)await origin.initialize(stamp);return reply({home})}
 if(!results[0].meta.changes||!group)return reply({},409);
 if(results[1].results[0].n>=codes.length)return reply({pending:true,unavailable:true},409);
 return reply({pending:true},202)
}
export async function handleBirthTrial(req,env,uid,catalog,permit,layouts=null,since=null,originAuthority=null){
 const db=env.XILE_DB;
 // Only a future explicitly approved INTERNAL writer may request this extra
 // origin owner. Existing public entry passes neither authority nor activation.
 let origin=null;
 if(originAuthority&&env.WORLD63_ORDINARY_BIRTH_FOOT_ORIGIN==='owner-approved-fresh-birth-v1'){
  const m=await import('./world63-ordinary-foot-origin.mjs');
  if(m.ordinaryBirthCaptureEnabled(env,originAuthority))origin={
   capture:sql=>m.captureOrdinaryBirthSQL(sql,env,originAuthority),
   initialize:async stamp=>{try{return await m.initializeOrdinaryBirthFoot(env,uid,stamp,originAuthority)}catch{return null}}
  }
 }
 const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
 const reply=(value,status=200)=>Response.json(value,{status,headers});
 const read=()=>db.prepare(`SELECT e.revision,json_extract(e.body,'$.birthHome') home FROM society_entities e JOIN users u ON u.id=e.entity_id WHERE e.kind='people' AND u.id=? AND u.username=? AND u.created_at=?`).bind(uid,...permit).first();
 const record=since?await readEnrollment(db,uid,since):await read();
 const fresh=!!record&&(since?!!record.fresh:record.revision===0);
 if(req.method==='GET'&&new URL(req.url).searchParams.has('eligibility'))
  return reply({eligible:!!record&&(!!record.home||fresh)});
 if(!record||since&&!fresh&&!record.home)return reply({},404);
 if(req.method==='GET'){
  if(new URL(req.url).searchParams.has('status')){
   const data={home:JSON.parse(record.home),fresh};
   if(since){
    data.enrollment=true;data.scope=await registrationScope(uid,record);data.stats=JSON.parse(record.stats);
    const invite=JSON.parse(record.invite);
    if(!data.home&&invite?.until>Date.now()&&invite.cid===record.cid)
     data.invitation={code:invite.code,until:invite.until,size:invite.size,ward:invite.ward,stats:invite.stats}
   }
   return reply(data)
  }
  return new Response('<!doctype html><html lang="zh-CN" data-nation="63"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>出生登记 · 喜乐</title><style>*{box-sizing:border-box}body{background:#102f32;color:#f6fff9;font:17px/1.65 system-ui}main{max-width:520px;margin:6vh auto;padding:20px}button,select,a{font:inherit;display:block;width:100%;margin:8px 0 18px;padding:12px;border:none;border-radius:12px;background:#e0f4ea;color:#143734}button,a{background:#ffd187;text-align:center}button:disabled{opacity:.5}</style><main><h1>出生登记</h1><p>首次自愿登记 · 出生地 3 点，与六项属性的 36 点分开计算。按住宅楼层和房号分配空户。登记只决定出生住址。确认后不可重选，不授予产权。</p><section></section><a href="/open-world">返回地图</a><p role="status">读取登记记录中…</p></main><script type="module" src="/world63-assets/city2d-birth-trial.js?v=w63owner2-r348"></script></html>',{headers:{...headers,'Content-Type':'text/html;charset=UTF-8','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'"}})
 }
 if(req.method!=='POST'||req.headers.get('origin')!==new URL(req.url).origin||
    req.headers.get('content-type')!=='application/json')return reply({},403);
 if(since&&req.headers.get('x-birth-scope')!==await registrationScope(uid,record))return reply({},409);
 if(record.home)return reply({home:JSON.parse(record.home)});
 if(!fresh)return reply({},409);
 if(since)return enroll(req,db,uid,catalog,layouts,since,record,reply,origin);
 const raw=await req.text();
 if(raw.length>160)return reply({},400);
 let choice;try{choice=JSON.parse(raw)}catch{return reply({},400)}
 const point=chooseBirth(catalog,choice,crypto.getRandomValues(new Uint32Array(1))[0]);
 if(!point)return reply({},400);
 const layout=layouts?.plans[layouts.index[point.ward]];
 if(layouts&&!layout)return reply({},409);
 const [rooms,offsets]=layout??[[Number(point.room)],[0]];
 const stamp=origin?crypto.randomUUID():null;if(stamp)point.registration=stamp;
 const result=await db.prepare(origin?origin.capture(saveBirthSQL):saveBirthSQL).bind(JSON.stringify(point),point.door,uid,
  JSON.stringify(rooms),JSON.stringify(offsets),Date.now()-10000,uid,uid,...permit,uid).first();
 const saved=result??await read();
 if(!saved?.home)return reply({},409);const home=JSON.parse(saved.home);
 if(origin&&result&&home.registration===stamp)await origin.initialize(stamp);
 return reply({home})
}
