// Scoped QA flow before first map entry. The worker supplies the authenticated
// user, release-pinned candidate catalog and a single new test identity.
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
export const saveBirthSQL=`UPDATE society_entities SET body=json_set(body,'$.birthHome',json(?)),
 revision=(SELECT version FROM society_world WHERE singleton=1)
 WHERE kind='people' AND entity_id=? AND revision=0 AND json_type(body,'$.birthHome') IS NULL
 AND json_extract(body,'$.generation')=1 AND json_type(body,'$.cid')='text'
 AND json_array_length(body,'$.history')=0
 AND EXISTS(SELECT 1 FROM users WHERE id=? AND username=? AND created_at=?)
 AND NOT EXISTS(SELECT 1 FROM society_receipts WHERE actor=?)
 AND NOT EXISTS(SELECT 1 FROM society_entities WHERE kind='people' AND json_extract(body,'$.birthHome.home')=?)
 AND NOT EXISTS(SELECT 1 FROM society_presence WHERE actor!=? AND room='street' AND seen>?
   AND abs(x-?)<96 AND abs(y-?)<96)
 RETURNING json_extract(body,'$.birthHome') AS home`;
export async function handleBirthTrial(req,env,uid,catalog,permit){
 const db=env.XILE_DB;
 const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
 const reply=(value,status=200)=>Response.json(value,{status,headers});
 const read=()=>db.prepare(`SELECT e.revision,json_extract(e.body,'$.birthHome') home FROM society_entities e JOIN users u ON u.id=e.entity_id WHERE e.kind='people' AND u.id=? AND u.username=? AND u.created_at=?`).bind(uid,...permit).first();
 const record=await read();
 if(!record)return reply({},404);
 if(req.method==='GET'){
  if(new URL(req.url).searchParams.has('status'))return reply({home:JSON.parse(record.home),fresh:record.revision===0});
  return new Response('<!doctype html><html lang="zh-CN" data-nation="63"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>出生登记 · 喜乐</title><style>*{box-sizing:border-box}body{background:#102f32;color:#f6fff9;font:17px/1.65 system-ui}main{max-width:520px;margin:6vh auto;padding:20px}button,select,a{font:inherit;display:block;width:100%;margin:8px 0 18px;padding:12px;border:none;border-radius:12px;background:#e0f4ea;color:#143734}button,a{background:#ffd187;text-align:center}button:disabled{opacity:.5}</style><main><h1>出生登记</h1><p>新角色试玩 · 出生地 3 点，与六项属性的 36 点分开计算。确认后不可重选。</p><section></section><p role="status">读取登记记录中…</p></main><script type="module" src="/world63-assets/city2d-birth-trial.js?v=w63owner2-r339"></script></html>',{headers:{...headers,'Content-Type':'text/html;charset=UTF-8','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'"}})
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
 const result=await db.prepare(saveBirthSQL).bind(JSON.stringify(point),uid,uid,...permit,uid,point.home,uid,Date.now()-10000,point.x,point.y).first();
 const saved=result??await read();
 return saved?.home?reply({home:JSON.parse(saved.home)}):reply({},409)
}
