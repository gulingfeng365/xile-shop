// Standalone extension of the existing Assembly page: public structure and
// a narrowly scoped authenticated draft notebook. No official election writes.
const BASE='https://xile-shop.pages.dev';
const CSS_PATH='/assembly-election-directory.css';
const JS_PATH='/assembly-election-directory.js';
const SCOPE='xile-chamber-structure-v1';
const OWNER_JS_PATH='/assembly-election-owner.js';
const OWNER_SCRIPT="(() => {\n'use strict';\nconst mount=document.getElementById('xcd-owner-mount');\nif(!mount||!globalThis.fetch||!globalThis.crypto?.randomUUID)return;\nvoid start().catch(()=>{mount.replaceChildren();});\nasync function start(){\nconst path='/api/world/chamber-drafts';\nconst opened=await fetch(path,{credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'}});\nif(!opened.ok)return;\nconst initial=await opened.json();\nif(initial?.ownerDrafts!==true||initial?.canPublish!==false||!Array.isArray(initial.drafts))return;\nconst template=document.createElement('template');template.innerHTML=\"<details class=\\\"as-panel\\\" id=\\\"xcd-owner-draft\\\" hidden>\\n <summary>全国议会选举 · 草案（仅站长）</summary>\\n <p>这里仅保存草案。不开启投票，不生成候选或名册，也不写入正式选举记录。</p>\\n <label>已存草案 <select id=\\\"xcd-draft-choice\\\"></select></label>\\n <form id=\\\"xcd-draft-form\\\">\\n  <p><label>草案标题 <input name=\\\"title\\\" maxlength=\\\"150\\\" required></label></p>\\n  <p><label>拟议开始（北京时间，可留空） <input type=\\\"datetime-local\\\" name=\\\"opens\\\"></label></p>\\n  <p><label>拟议截止（北京时间，可留空） <input type=\\\"datetime-local\\\" name=\\\"closes\\\"></label></p>\\n  <button type=\\\"submit\\\" class=\\\"as-button\\\">保存草案</button>\\n </form>\\n <p id=\\\"xcd-draft-status\\\" role=\\\"status\\\" aria-live=\\\"polite\\\"></p>\\n</details>\";\nmount.replaceChildren(template.content);\nconst panel=document.getElementById('xcd-owner-draft');\nif(!panel)return;\nconst form=document.getElementById('xcd-draft-form'), status=document.getElementById('xcd-draft-status');\nconst picker=document.getElementById('xcd-draft-choice');\nconst title=form.elements.namedItem('title'),opens=form.elements.namedItem('opens'),closes=form.elements.namedItem('closes');\nconst submit=form.querySelector('button[type=\"submit\"]');\nlet selection=null, pending=null;\nconst drafts=new Map();\nfunction say(t){status.textContent=t;}\nfunction entry(text,value){const option=document.createElement('option');option.textContent=text;option.value=value;return option;}\nfunction choose(id){\n  selection=drafts.get(id)??null;\n  title.value=selection?.title??'';opens.value=selection?.opensBeijing??'';closes.value=selection?.closesBeijing??'';\n  picker.value=selection?.draftId??'';pending=null;\n}\nasync function refresh(restore,cache){\n  let body=cache;\n  if(!body){\n    const request=await fetch(path,{credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'}});\n    if(!request.ok){panel.hidden=true;return false;}\n    body=await request.json();\n  }\n  if(body?.ownerDrafts!==true||body?.canPublish!==false||!Array.isArray(body.drafts)){panel.hidden=true;return false;}\n  drafts.clear();picker.replaceChildren(entry('新建草案',''));\n  for(const draft of body.drafts){\n    if(draft?.state!=='draft'||typeof draft.title!=='string'||typeof draft.draftId!=='string'||!Number.isInteger(draft.revision))continue;\n    drafts.set(draft.draftId,draft);\n    picker.append(entry(draft.title+' · 第 '+draft.revision+' 版',draft.draftId));\n  }\n  panel.hidden=false;\n  choose(restore??'');\n  return true;\n}\npicker.addEventListener('change',()=>{choose(picker.value);say('');});\nform.addEventListener('submit',async e=>{\n  e.preventDefault();if(panel.hidden||submit.disabled)return;\n  const value={action:'save-draft',draftId:selection?.draftId??null,expectedRevision:selection?.revision??0,\n    title:title.value.trim(),opensBeijing:opens.value,closesBeijing:closes.value};\n  if(Boolean(value.opensBeijing)!==Boolean(value.closesBeijing)){say('开始和截止时间须同时留空，或同时填写。');return;}\n  const key=JSON.stringify(value);\n  if(!pending||pending.key!==key)pending={key,requestId:crypto.randomUUID()};\n  submit.disabled=true;picker.disabled=true;\n  try{\n    const reply=await fetch(path,{method:'POST',credentials:'same-origin',cache:'no-store',\n     headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({...value,requestId:pending.requestId})});\n    const result=await reply.json();\n    if(reply.ok&&result?.ok&&result?.draft?.state==='draft'&&result?.canPublish===false){\n      const id=result.draft.draftId;\n      say('草案已保存。没有发起选举或开放投票。');pending=null;\n      try{await refresh(id);}catch{drafts.set(id,result.draft);selection=result.draft;}\n    }else if(result?.code==='DRAFT_REVISION_STALE'){\n      say('有新版本，重新载入原议会页面后再编辑。当前输入尚未覆盖已存版本。');\n    }else if(reply.status===404){panel.hidden=true;panel.open=false;}\n    else if(reply.status===400){say('请检查标题及北京时间，截止须晚于开始。');}\n    else{say('尚未确认保存；保持内容不变可重试。');}\n  }catch{say('连接中断。保持内容不变可重试，不会生成重复草案。');}\n  finally{submit.disabled=false;picker.disabled=false;}\n});\nawait refresh('',initial);\n}\n})();";
const OWNER_MARKUP="<div id=\"xcd-owner-mount\"></div>";
const ASSETS='<link rel="stylesheet" href="'+CSS_PATH+'?v=1"><script defer src="'+JS_PATH+'?v=1"></script><script defer src="'+OWNER_JS_PATH+'?v=1"></script>';
const TIER=[
 ['federal','联邦议会',500,150],['state','州议会',250,100],['city','市议会',150,50],['district','区议会',50,20],
];
const PARTIES=['民主联盟党','社会民主党','保守党'];
const CARD=`<section class="as-panel xcd" id="${SCOPE}" aria-labelledby="xcd-title">
 <h2 id="xcd-title">四级议会选举</h2>
 <p>正式全国议会选举只能由超级管理员发起。玩家与政治 NPC 符合本级资格后一人一票，从政党名单或独立候选名单中选一项。</p>
 <p><a href="/territories">全国政区表</a> · <a href="/territories/stations">规划投票站目录</a></p>
 <div class="xcd-tiers">${TIER.map(([tier,label,total,independent])=>`
  <article class="xcd-tier" data-election-tier="${tier}" aria-labelledby="xcd-${tier}">
   <h3 id="xcd-${tier}">${label}</h3>
   <p>法定 ${total} 席：政党名单 ${total-independent} 席，独立人士保留 ${independent} 席。</p>
   <div class="xcd-lists"><section><h4>政党名单</h4>
   ${tier==='federal'?'<p>初始政党：'+PARTIES.join('、')+'。</p>':''}
   <p>本级尚无获核准的参选政党名单。</p></section>
   <section><h4>独立候选名单</h4><p>本级尚无获核准的独立候选名单。</p></section></div>
  </article>`).join('')}</div>
 <p class="xcd-note">这是法定结构和名单栏目，不是选票。目前未开放新的正式议会选举。名单核准后，投票期间只更新参与人数；关票后锁定参与人数和投票率，逐站公布结果。</p>
</section>`;

const CSS=`#${SCOPE}{margin:1.25rem 0}#${SCOPE} h2{margin-top:0}
#${SCOPE} .xcd-tier{border:1px solid #c6d3c9;border-radius:10px;margin:0.8rem 0;padding:0.9rem;min-width:0}
#${SCOPE} .xcd-tier h3,#${SCOPE} .xcd-tier h4{margin:0 0 .45rem}
#${SCOPE} .xcd-lists{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(13rem,100%),1fr));gap:.8rem}
#${SCOPE} .xcd-lists section{background:#f3f7f1;color:#18332d;border-radius:6px;padding:.75rem}
#${SCOPE} .xcd-note{font-size:.92rem}
${TIER.map(([id])=>`main:has(#parliament [data-tier="${id}"][aria-pressed="true"]) #${SCOPE} .xcd-tier:not([data-election-tier="${id}"]){display:none}`).join('\n')}
`;

const SCRIPT=`(() => {
  'use strict';
  const container=document.getElementById('parliament');
  if(!container)return;
  const buttons=Array.from(container.querySelectorAll('[data-tier][aria-pressed]'));
  function readTier(){
    const requested=new URL(location.href).searchParams.get('tier');
    const button=buttons.find(b=>b.dataset.tier===requested);
    if(button&&button.getAttribute('aria-pressed')!=='true')button.click();
  }
  readTier();
  addEventListener('popstate',readTier);
})();`;

const headEnd=/<\/head>/i;
const board=/<(?:header|section)\b[^>]*\bid=(['"])proposal-board\1[^>]*>/i;
export function injectAssembly(html){
 if(typeof html!=='string'||html.length>250000||!html.includes('id="parliament"')||html.includes('id="'+SCOPE+'"')||
  !headEnd.test(html)||!board.test(html))return html;
 return html.replace(headEnd,m=>ASSETS+m).replace(board,m=>CARD+OWNER_MARKUP+m);
}

const assetHeaders=(type)=>({'content-type':type,'cache-control':'public,max-age=600','x-content-type-options':'nosniff'});
function nextHeaders(request,forHtml){
 const h=new Headers();
 // Public Pages assets never need cookies or Authorization: account and
 // ballots are loaded by their untouched same-origin /api routes.
 const names=forHtml?['Accept','Accept-Language']:['Accept','Accept-Language','If-None-Match','If-Modified-Since','Range','If-Range'];
 for(const name of names){const v=request.headers.get(name);if(v)h.set(name,v);}
 h.set('Accept-Encoding','identity');
 return h;
}
export function createAssemblyStructureWorker({fetchOrigin=fetch}={}){
 return {
  async fetch(request){
   const u=new URL(request.url);
   if(!/^\/assembly/.test(u.pathname))return new Response('Not found',{status:404});
   if(request.method!=='GET'&&request.method!=='HEAD')return new Response(null,{status:405,headers:{allow:'GET, HEAD'}});
   if(u.pathname===CSS_PATH)return new Response(request.method==='HEAD'?null:CSS,{headers:assetHeaders('text/css; charset=utf-8')});
   if(u.pathname===JS_PATH)return new Response(request.method==='HEAD'?null:SCRIPT,{headers:assetHeaders('application/javascript; charset=utf-8')});
   if(u.pathname===OWNER_JS_PATH)return new Response(request.method==='HEAD'?null:OWNER_SCRIPT,{headers:assetHeaders('application/javascript; charset=utf-8')});
   const isAssembly=u.pathname==='/assembly'||u.pathname==='/assembly/';
   const target=new URL(BASE);
   target.pathname=isAssembly?'/assembly':u.pathname;
   target.search=u.search;
   const origin=await fetchOrigin(target,{method:request.method,headers:nextHeaders(request,isAssembly),redirect:'manual'});
   if(!isAssembly)return origin;
   if(origin.status!==200||!(origin.headers.get('content-type')??'').toLowerCase().startsWith('text/html'))return origin;
   const headers=new Headers(origin.headers);
   headers.set('cache-control','no-store');headers.set('x-xile-view','chamber-structure-v1');
   for(const name of ['content-length','content-encoding','etag','last-modified','set-cookie'])headers.delete(name);
   if(request.method==='HEAD')return new Response(null,{status:200,headers});
   return new Response(injectAssembly(await origin.text()),{status:200,headers});
  }
 };
}
const assemblyBase=createAssemblyStructureWorker();
export default {fetch(request,env){
 const url=new URL(request.url);
 if(url.pathname===DRAFT_PATH)return handleChamberDraft(request,env);
 return assemblyBase.fetch(request);
}};
// Mounted only on /api/world/chamber-drafts; cannot create anything except a draft.
export const DRAFT_PATH='/api/world/chamber-drafts';
const ENC=new TextEncoder();
const STAMP=/^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}$/;
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const DRAFT=/^chamber-draft-[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const HOUR=3600000;
const HEADERS={'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store',
 'Vary':'Cookie','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow'};
const response=(body,status=200,headers={})=>new Response(JSON.stringify(body),{status,headers:{...HEADERS,...headers}});
const bad=(code,status)=>response({ok:false,code},status);
const validOwner=x=>typeof x==='string'&&x.length>0&&x.length<=128;
const dateToBeijing=ms=>Number.isSafeInteger(ms)?new Date(ms+8*HOUR).toISOString().slice(0,16):'';
const mapDraft=row=>({draftId:row.draft_id,revision:row.revision,title:row.title,
 opensBeijing:dateToBeijing(row.opens_utc_ms),closesBeijing:dateToBeijing(row.closes_utc_ms),
 savedAt:row.saved_utc,state:'draft',tier:'federal'});
const digest=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',ENC.encode(v))),x=>x.toString(16).padStart(2,'0')).join('');
const primary=db=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
function token(req){
 const vals=(req.headers.get('Cookie')??'').split(';').map(v=>v.trim()).filter(v=>v.startsWith('__Host-xile_session='));
 if(vals.length!==1||!/^__Host-xile_session=[A-Za-z0-9_-]{43}$/.test(vals[0]))return null;
 return vals[0].slice('__Host-xile_session='.length);
}
async function authenticate(req,accounts,ownerUid){
 const t=token(req);if(!t)return null;
 const hash=await digest(t);
 const eligible=async()=>{
  const a=await primary(accounts).prepare(`SELECT 1 AS ok FROM sessions s JOIN users u ON u.id=s.user_id
    WHERE s.token_hash=? AND s.user_id=? AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')`).bind(hash,ownerUid).first();
  return a?.ok===1;
 };
 return (await eligible())?eligible:null;
}
function parseTime(value){
 if(value==='')return null;
 if(typeof value!=='string'||!STAMP.test(value)||Number(value.slice(0,4))<2000||Number(value.slice(0,4))>2199)throw Error('draft-time');
 const ms=Date.parse(value+':00+08:00');
 if(!Number.isSafeInteger(ms)||dateToBeijing(ms)!==value)throw Error('draft-time');
 return ms;
}
function parseDraft(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==7||
  !['action','draftId','expectedRevision','requestId','title','opensBeijing','closesBeijing'].every(k=>Object.hasOwn(value,k))
  ||value.action!=='save-draft'||typeof value.requestId!=='string'||!UUID.test(value.requestId)
  ||typeof value.title!=='string'||value.title.length>400)return null;
 const title=value.title.trim().normalize('NFC');
 if([...title].length<1||[...title].length>150||/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/.test(title))return null;
 const draftId=value.draftId, rev=value.expectedRevision;
 if((draftId===null&&rev!==0)||(draftId!==null&&(typeof draftId!=='string'||!DRAFT.test(draftId)||!Number.isInteger(rev)||rev<1||rev>=1000000)))return null;
 let opens,closes;
 try{opens=parseTime(value.opensBeijing);closes=parseTime(value.closesBeijing);}catch{return null;}
 if((opens===null)!==(closes===null)||(opens!==null&&opens>=closes))return null;
 return {draftId,rev,requestId:value.requestId,title,opens,closes};
}
async function readBody(request){
 const ct=(request.headers.get('Content-Type')??'').split(';')[0].trim().toLowerCase();
 if(ct!=='application/json')return null;
 const reader=request.body?.getReader();if(!reader)return null;
 let len=0,joined='';const dec=new TextDecoder('utf-8',{fatal:true});
 try{
  for(;;){const part=await reader.read();if(part.done)break;
   len+=part.value.byteLength;if(len>4096){await reader.cancel();return null;}
   joined+=dec.decode(part.value,{stream:true});
  }
  return JSON.parse(joined+dec.decode());
 }catch{return null;}
}
const readLatest=`SELECT r.draft_id,r.title,r.revision,r.opens_utc_ms,r.closes_utc_ms,r.saved_utc
 FROM xile_chamber_owner_draft_revision r WHERE r.owner_uid=? AND NOT EXISTS(
  SELECT 1 FROM xile_chamber_owner_draft_revision s WHERE s.owner_uid=r.owner_uid AND s.draft_id=r.draft_id AND s.revision>r.revision
 ) ORDER BY r.saved_utc DESC,r.draft_id LIMIT 30`;
const readRequest=`SELECT draft_id,title,revision,opens_utc_ms,closes_utc_ms,saved_utc,intent_sha256
 FROM xile_chamber_owner_draft_revision WHERE owner_uid=? AND request_id=?`;
const readHead=`SELECT COALESCE(MAX(revision),0) AS n FROM xile_chamber_owner_draft_revision WHERE owner_uid=? AND draft_id=?`;
const insert=`INSERT INTO xile_chamber_owner_draft_revision
 (owner_uid,draft_id,revision,request_id,intent_sha256,title,opens_utc_ms,closes_utc_ms)
 VALUES(?,?,?,?,?,?,?,?) RETURNING draft_id,title,revision,opens_utc_ms,closes_utc_ms,saved_utc`;

export async function handleChamberDraft(request,env){
 const url=new URL(request.url);
 if(url.origin!=='https://xn--fjqs1p.shop'||url.pathname!==DRAFT_PATH||url.search)return bad('NOT_FOUND',404);
 if(request.method!=='GET'&&request.method!=='POST')return response({ok:false,code:'METHOD_NOT_ALLOWED'},405,{'Allow':'GET, POST'});
 if(env?.CHAMBER_DRAFT_ENABLED!=='1'||typeof env?.ACCOUNTS?.prepare!=='function'||
   typeof env?.CHAMBER_DRAFTS?.prepare!=='function'||!validOwner(env.OWNER_UID))return bad('NOT_FOUND',404);
 if(request.method==='POST'&&request.headers.get('Origin')!==url.origin)return bad('NOT_FOUND',404);
 if(request.headers.get('Sec-Fetch-Site')==='cross-site')return bad('NOT_FOUND',404);
 const owner=env.OWNER_UID;
 try{
  const check=await authenticate(request,env.ACCOUNTS,owner);
  if(!check)return bad('NOT_FOUND',404);
  const db=primary(env.CHAMBER_DRAFTS);
  if(request.method==='GET'){
   const a=await db.prepare(readLatest).bind(owner).all();
   if(!a?.success)return bad('DRAFT_UNAVAILABLE',503);
   if(!await check())return bad('NOT_FOUND',404);
   return response({ok:true,ownerDrafts:true,timeBasis:'server',timezone:'Asia/Shanghai',canPublish:false,
    drafts:a.results.map(mapDraft)});
  }
  const p=parseDraft(await readBody(request));
  if(!p)return bad('INVALID_DRAFT',400);
  const intent=await digest(JSON.stringify(['chamber-owner-draft-v1',p.draftId,p.rev,p.title,p.opens,p.closes]));
  if(!await check())return bad('NOT_FOUND',404);
  const lookup=async()=>db.prepare(readRequest).bind(owner,p.requestId).first();
  const recent=await lookup();
  if(recent)return recent.intent_sha256===intent
   ?response({ok:true,draft:mapDraft(recent),replayed:true,canPublish:false}):bad('REQUEST_ID_MISMATCH',409);
  const id=p.draftId??'chamber-draft-'+crypto.randomUUID(),head=async()=>Number((await db.prepare(readHead).bind(owner,id).first())?.n);
  const latest=await head();
  if(latest!==p.rev)return latest===0&&p.draftId?bad('NOT_FOUND',404):bad('DRAFT_REVISION_STALE',409);
  if(!await check())return bad('NOT_FOUND',404);
  try{
   const saved=await db.prepare(insert).bind(owner,id,p.rev+1,p.requestId,intent,p.title,p.opens,p.closes).first();
   if(!saved)return bad('DRAFT_UNAVAILABLE',503);
   return response({ok:true,draft:mapDraft(saved),replayed:false,canPublish:false},p.draftId?200:201);
  }catch(error){
   const raced=await lookup();
   if(raced)return raced.intent_sha256===intent?response({ok:true,draft:mapDraft(raced),replayed:true,canPublish:false}):bad('REQUEST_ID_MISMATCH',409);
   if(/draft_revision_stale/.test(String(error))||p.rev!==await head())return bad('DRAFT_REVISION_STALE',409);
   throw error;
  }
 }catch{return bad('DRAFT_UNAVAILABLE',503);}
}
