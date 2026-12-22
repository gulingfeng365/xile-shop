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
export async function handleBirthTrial(req,env,uid,catalog,permit,layouts=null){
 const db=env.XILE_DB;
 const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
 const reply=(value,status=200)=>Response.json(value,{status,headers});
 const read=()=>db.prepare(`SELECT e.revision,json_extract(e.body,'$.birthHome') home FROM society_entities e JOIN users u ON u.id=e.entity_id WHERE e.kind='people' AND u.id=? AND u.username=? AND u.created_at=?`).bind(uid,...permit).first();
 const record=await read();
 if(req.method==='GET'&&new URL(req.url).searchParams.has('eligibility'))
  return reply({eligible:!!record&&(!!record.home||record.revision===0)});
 if(!record)return reply({},404);
 if(req.method==='GET'){
  if(new URL(req.url).searchParams.has('status'))return reply({home:JSON.parse(record.home),fresh:record.revision===0});
  return new Response('<!doctype html><html lang="zh-CN" data-nation="63"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>出生登记 · 喜乐</title><style>*{box-sizing:border-box}body{background:#102f32;color:#f6fff9;font:17px/1.65 system-ui}main{max-width:520px;margin:6vh auto;padding:20px}button,select,a{font:inherit;display:block;width:100%;margin:8px 0 18px;padding:12px;border:none;border-radius:12px;background:#e0f4ea;color:#143734}button,a{background:#ffd187;text-align:center}button:disabled{opacity:.5}</style><main><h1>出生登记</h1><p>首次自愿登记 · 出生地 3 点，与六项属性的 36 点分开计算。系统按本楼实际住宅层分配空户。确认后不可重选，不授予产权。</p><section></section><a href="/open-world">返回地图</a><p role="status">读取登记记录中…</p></main><script type="module" src="/world63-assets/city2d-birth-trial.js?v=w63owner2-r342"></script></html>',{headers:{...headers,'Content-Type':'text/html;charset=UTF-8','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'"}})
 }
 if(req.method!=='POST'||req.headers.get('origin')!==new URL(req.url).origin||
    req.headers.get('content-type')!=='application/json')return reply({},403);
 if(record.home)return reply({home:JSON.parse(record.home)});
 if(record.revision!==0)return reply({},409);
 const raw=await req.text();
 if(raw.length>160)return reply({},400);
 let choice;try{choice=JSON.parse(raw)}catch{return reply({},400)}
 const point=chooseBirth(catalog,choice,crypto.getRandomValues(new Uint32Array(1))[0]);
 if(!point)return reply({},400);
 const layout=layouts?.plans[layouts.index[point.ward]];
 if(layouts&&!layout)return reply({},409);
 const [rooms,offsets]=layout??[[Number(point.room)],[0]];
 const result=await db.prepare(saveBirthSQL).bind(JSON.stringify(point),point.door,uid,
  JSON.stringify(rooms),JSON.stringify(offsets),Date.now()-10000,uid,uid,...permit,uid).first();
 const saved=result??await read();
 return saved?.home?reply({home:JSON.parse(saved.home)}):reply({},409)
}
