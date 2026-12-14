const ORIGIN='https://xn--fjqs1p.shop',PATH='/api/elections/referendum',COHORT='c38-ref-d177e98b-8c94-4583-a982-8be501c92abb';
const HEX=/^[0-9a-f]{64}$/,UID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,ISO=/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;
const enc=new TextEncoder(),headers={'Cache-Control':'private,no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'};
const civil=(j,status=200)=>Response.json(j,{status,headers}),err=(s,status)=>civil({error:s},status);
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(x))),b=>b.toString(16).padStart(2,'0')).join('');
const eq=(a,b)=>{if(!HEX.test(a||'')||!HEX.test(b||''))return false;let n=0;for(let i=0;i<64;i++)n|=a.charCodeAt(i)^b.charCodeAt(i);return n===0;};
const validDate=x=>typeof x==='string'&&ISO.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const safe=(s,n)=>typeof s==='string'&&s.trim()&&[...s.trim()].length<=n&&!/[\x00-\x1f\x7f]/.test(s);

const axes=['education','transport','health','tax','green','privacy','housing','labor','governance','justice','redistribution','business','cultureAccess','expression','equalRights','heritage'];
const patterns=[
 /学校|教育|学费|奖学金|大学|课程/,/交通|铁路|公交|地铁|道路|车费|出行/,/医院|医保|医疗|卫生|诊疗|药/,/税|征收|财政|联邦预算|国库/,/环保|污染|气候|能源|生态/,/私隐|隐私|监控|个人资料|个人数据/,/住房|房价|房租|住居|房产/,/工人|工资|工时|劳动|雇佣|就业/,/政府|议会|选举|公投|行政|审批|规则|制度/,/法院|司法|公平|审判|罚|犯罪/,/补贴|福利|免单|免费|餐费|救助|贫|养老金/,/企业|商家|餐厅|商业|银行|投资|市场/,/文化|原耽|美术|创作|图书|艺术/,/表达|审查|言论|出版|创作自由/,/平等|反歧视|同性|性少数|性别|权利/,/传统|文物|遗产|历史|古迹/
];
const clean=(v)=>{const seen=new Set();return (Array.isArray(v)?v:[]).filter(x=>axes.includes(x?.axis)&&[-2,-1,1,2].includes(x.change)&&!seen.has(x.axis)&&seen.add(x.axis)).map(x=>({axis:x.axis,change:x.change}));};
function effects(text){const clauses=text.normalize('NFKC').split(/[，,。；;、]/u);const map=new Map();for(const part of clauses){const lastDown=/取消|禁止|削减|压缩|减少|降低|限制|禁止|下调|关闭|废除|减免/u.test(part);const lastUp=/增加|提高|扩大|加强|支持|开放|设立|支付|保障|补贴|免费|上调|恢复/u.test(part);for(let i=0;i<axes.length;i++)if(patterns[i].test(part)){let d=lastDown&&!lastUp?-1:1;if(axes[i]==='tax'&&/由.{0,9}(预算|国库)|政府.{0,6}(买单|支付)/.test(part))d=1;map.set(axes[i],d);}}return [...map].map(([axis,change])=>({axis,change}));}
function policyFor(title,options,m){
 const yes=/^(赞成|同意|支持|通过|是|同意该议案)$/,no=/^(反对|不赞成|不同意|不支持|否决|否|维持现状)$/;
 const set=(title===m.text?clean(m.effects):[]);
 const base=set.length?set:effects(title);
 const positive=options.findIndex(x=>yes.test(x)),negative=options.findIndex(x=>no.test(x));
 const binary=options.length===2&&positive>=0&&negative>=0;
 const alternatives=options.map((o,i)=>{if(yes.test(o)&&base.length)return base;if(no.test(o)&&base.length)return base.map(x=>({...x,change:-x.change}));const x=effects(o);if(x.length)return x;return [];});
 return {options:options.length,mode:binary?'binary':'choices',yesIndex:positive<0?0:positive,effects:base,alternatives,labels:options,topic:title};
}

async function body(r){if(!r.body||Number(r.headers.get('content-length'))>8192)return null;const b=new Uint8Array(8192), reader=r.body.getReader();let n=0;try{for(;;){const x=await reader.read();if(x.done)break;if(n+x.value.length>b.length){reader.cancel().catch(()=>{});return null;}b.set(x.value,n);n+=x.value.length;}return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b.subarray(0,n)));}catch{return null;}finally{reader.releaseLock();}}

const PROGRESS='/api/elections/mixed-progress',ROSTERS='/api/elections/mixed-rosters';
async function rosterChoices(req,env){
 try{if(['same-site','cross-site'].includes(req.headers.get('Sec-Fetch-Site')))return err('请求来源无效。',403);
 const cookies=(req.headers.get('Cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith('__Host-xile_session='));
 if(cookies.length!==1||!/^__Host-xile_session=[A-Za-z0-9_-]{43}$/.test(cookies[0]))return err('请先登录。',401);
 const token=await sha(cookies[0].split('=')[1]);
 const auth=await env.ACCOUNTS.prepare("SELECT 1 AS ok FROM sessions WHERE token_hash=? AND user_id=? AND expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')").bind(token,env.OWNER_UID).first();
 if(!auth?.ok||!eq(req.headers.get('X-Xile-Civic-Session'),await sha(JSON.stringify(['civic-session-v1',env.OWNER_UID,token]))))return err('此入口仅供站长使用。',403);
 const r=await env.ELECTIONS.prepare(`SELECT p.election_id id,e.title,e.opens_at opensAt, a.manifest_digest authority,
  (SELECT sum(registered) FROM xile_ref_national_roll_parts q WHERE q.election_id=p.election_id) npc,
  (SELECT count(*) FROM civic_roll q WHERE q.election_id=p.election_id) players
  FROM xile_ref_national_packages p JOIN xile_ref_npc_v2_authority a ON a.contest_id=p.election_id JOIN civic_elections e ON e.id=p.election_id
  WHERE NOT EXISTS (SELECT 1 FROM xile_ref_npc_v2_authority_revoked t WHERE t.contest_id=p.election_id)
  ORDER BY (p.election_id=?) DESC,e.opens_at DESC LIMIT 20`).bind(COHORT).all();
 if(!r.success)throw Error('read');
 return civil({defaultId:COHORT,rosters:r.results.filter(x=>x.npc>0&&x.players>0).map(({id,title,opensAt,npc,players})=>({id,title,opensAt,npc,players}))});
 }catch{return err('暂时不能读取名册。',503);}
}
const DASH=`
WITH chosen AS (
 SELECT b.election_id id,e.title,e.opens_at,e.closes_at,b.registered_npc,b.total_parts,
 (SELECT count(*) FROM civic_roll cr WHERE cr.election_id=b.election_id) player_registered
 FROM xile_mixed_ref_binding b JOIN civic_elections e ON e.id=b.election_id JOIN civic_publications p ON p.election_id=e.id
 WHERE b.model='xile-mixed-issue-model/2'
 ORDER BY (e.closes_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')) DESC,p.published_at DESC LIMIT 16
), seen AS (
 SELECT z.election_id id, COUNT(*) done,SUM(z.registered) covered
 FROM xile_mixed_ref_parts z JOIN chosen c ON c.id=z.election_id
 WHERE z.state='done' AND z.counts_json IS NOT NULL GROUP BY z.election_id
), npc AS (
 SELECT z.election_id id,CAST(j.key AS INTEGER)+1 pos,SUM(CAST(j.value AS INTEGER)) votes
 FROM xile_mixed_ref_parts z JOIN chosen c ON c.id=z.election_id JOIN json_each(z.counts_json) j
 WHERE z.state='done' AND z.counts_json IS NOT NULL GROUP BY z.election_id,CAST(j.key AS INTEGER)
), human AS (
 SELECT b.election_id id,b.option_id,COUNT(*) votes FROM civic_ballots b JOIN chosen c ON c.id=b.election_id GROUP BY b.election_id,b.option_id
)
SELECT c.*,COALESCE(s.done,0) done,COALESCE(s.covered,0) covered,
 (SELECT json_group_array(json_object('id',id,'label',label,'player',player,'npc',npc))
  FROM (SELECT o.id,o.label,COALESCE(h.votes,0) player,COALESCE(n.votes,0) npc FROM civic_options o
   LEFT JOIN human h ON h.id=o.election_id AND h.option_id=o.id LEFT JOIN npc n ON n.id=o.election_id AND n.pos=o.position
   WHERE o.election_id=c.id ORDER BY o.position)) options
 FROM chosen c LEFT JOIN seen s ON s.id=c.id
`;
async function dashboard(env){
 try{const result=await env.ELECTIONS.prepare(DASH).all();if(!result.success)throw Error();const now=Date.now(),rows=result.results.map(r=>{
  const o=JSON.parse(r.options);if(!Array.isArray(o)||o.length<2||o.some(x=>!Number.isSafeInteger(x.player)||!Number.isSafeInteger(x.npc)||x.player<0||x.npc<0))throw Error();
  const player=o.reduce((s,x)=>s+x.player,0),npc=o.reduce((s,x)=>s+x.npc,0);
  if(player>r.player_registered||npc>r.covered||r.covered>r.registered_npc||r.done>r.total_parts)throw Error();
  const registered=r.player_registered+r.registered_npc,cast=player+npc,done=now>=Date.parse(r.closes_at)&&r.done===r.total_parts;
  return {id:r.id,title:r.title,opensAt:r.opens_at,closesAt:r.closes_at,status:now<Date.parse(r.opens_at)?'scheduled':now<Date.parse(r.closes_at)?'open':done?'final':'counting',
   registered,cast,turnout:registered?cast/registered:0,npcRegistered:r.registered_npc,playerRegistered:r.player_registered,playerCast:player,npcCast:npc,
   completedParts:r.done,totalParts:r.total_parts,npcUncounted:r.registered_npc-r.covered,npcAbstainedCounted:r.covered-npc,options:o.map(x=>({...x,total:x.player+x.npc}))};
 });return civil({scope:'official-in-game-mixed',serverNow:new Date(now).toISOString(),polls:rows});}catch{return err('暂时无法读取混合计票。',503);}
}

const FORM_SCRIPT="(() => {\n const pane=document.getElementById('referendum-admin');\n const form=pane.querySelector('form'), status=pane.querySelector('[role=\"status\"]');\n const zone = value => {\n  if(!/^\\d{4}-\\d\\d-\\d\\dT\\d\\d:\\d\\d$/.test(value))throw new Error('请填写完整时间。');\n  const date=new Date(value+':00+08:00');\n  const local=new Date(+date+28800000).toISOString().slice(0,16);\n  if(local!==value)throw new Error('请检查日期。');\n  return date.toISOString();\n };\n let tag=null, pending=null, busy=false;\n const picker=document.createElement('select');picker.name='rosterId';\n const base=document.createElement('option');base.value='';base.textContent='沿用已上传的玩家与 NPC 名册';picker.append(base);\n const holder=document.createElement('label');holder.append(document.createTextNode('名册'),picker);\n const fset=form.querySelector('fieldset');const info=[...fset.querySelectorAll('p')].find(x=>x.textContent.includes('不含 NPC'));\n if(info){info.textContent='玩家和 NPC 用同一场次投票，分项展示并统一计票。';info.before(holder);}else fset.append(holder);\n async function loadRosters(bound){\n  try{const r=await fetch('/api/elections/mixed-rosters',{cache:'no-store',credentials:'same-origin',headers:{'X-Xile-Civic-Session':bound}});\n   const j=await r.json();if(tag!==bound||!r.ok||!Array.isArray(j.rosters))return;\n   const keep=picker.value;picker.replaceChildren(base);\n   for(const x of j.rosters){if(!/^c38-ref-[0-9a-f-]{36}$/.test(x.id))continue;const o=document.createElement('option');o.value=x.id;\n     const clock=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(x.opensAt));\n     o.textContent=clock+' · 玩家 '+x.players.toLocaleString('zh-CN')+'、NPC '+x.npc.toLocaleString('zh-CN');picker.append(o);}\n   if([...picker.options].some(x=>x.value===keep))picker.value=keep;\n  }catch{/* Default audited roster remains usable. */}}\n \n document.addEventListener('xile-election-session',event=>{\n  const d=event.detail;\n  const changed=tag!==d.tag;if(changed)pending=null;\n  tag=d.tag;if(changed&&tag)void loadRosters(tag);\n  pane.hidden=!tag;\n  if(!tag){pane.open=false;form.reset();status.textContent='';}\n });\n form.addEventListener('submit',async event=>{\n  event.preventDefault();\n  if(busy||!tag)return;\n  let proposal;\n  try{\n   const values=new FormData(form);\n   proposal={title:values.get('title').trim(),options:values.get('options').split(/\\r?\\n/).map(x=>x.trim()).filter(Boolean),opensAt:zone(values.get('opens')),closesAt:zone(values.get('closes'))};if(picker.value)proposal.rosterId=picker.value;\n   if(!proposal.title||proposal.options.length<2||proposal.options.length>20||new Set(proposal.options).size!==proposal.options.length||proposal.options.some(x=>[...x].length>100)||proposal.opensAt>=proposal.closesAt)throw new Error('请核对标题、选项和起止时间。');\n  }catch(error){status.textContent=error.message;return;}\n  const key=JSON.stringify(proposal);\n  if(!pending||pending.key!==key){\n   if(pending?.uncertain){status.textContent='上次发布状态未确认。请恢复原表重试。';return;}\n   if(!window.confirm('发布「'+proposal.title+'」？发布后不能修改。'))return;\n   pending={key,id:crypto.randomUUID(),uncertain:false};\n  }\n  busy=true;\n  const fields=form.querySelector('fieldset');\n  fields.disabled=true;\n  status.textContent='正在发布…';\n  try{\n   const response=await fetch('/api/elections/referendum',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000),headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({...proposal,requestId:pending.id,sessionTag:tag})});\n   const data=await response.json();\n   if(response.ok&&data.ok===true){\n    pending=null;form.reset();status.textContent=data.npcIncluded?'已发布，玩家和 NPC 同场计票。':'已发布。';\n    document.getElementById('refresh-elections').click();\n   }else if(response.status<500){\n    pending=null;status.textContent=data.error||'发布失败。';\n   }else throw new Error();\n  }catch{\n   if(pending)pending.uncertain=true;\n   status.textContent='未确认是否发布，请用原表重试。';\n  }finally{busy=false;fields.disabled=false;}\n });\n})();\n\n\n(() => {\n const list=document.getElementById('election-list');\n if(!list)return;\n const f=x=>Number(x).toLocaleString('zh-CN');\n const snapshots=new Map(),phase={scheduled:'待开票',open:'投票中',counting:'已关票，NPC 仍在计票',final:'已结束'};\n let busy=false,lastRefresh=0;\n const guidance=[...document.querySelectorAll('aside .guide p')].find(x=>x.textContent.includes('不计 NPC 票'));\n if(guidance)guidance.textContent='混合公投会实时显示玩家票、NPC 票及合计；旧场次仍按原公告计票。';\n function decorate(){\n  for(const el of list.querySelectorAll('[data-election-id]')){\n   const m=snapshots.get(el.dataset.electionId);if(!m)continue;\n   const old=el.querySelector('.cd-scope');if(old)old.textContent='正式游戏公投：玩家与 NPC 各一票，合计。';\n   const body=el.querySelector('.cd-lead');if(body)body.textContent='下方为同场玩家与 NPC 合计；原版选项只计玩家票。';\n   let el2=el.querySelector('[data-xile-mixed-count]');\n   if(!el2){el2=document.createElement('section');el2.dataset.xileMixedCount='';el2.className='notice';el.append(el2);}\n   const contents=JSON.stringify([m.status,m.cast,m.completedParts,m.options.map(x=>[x.player,x.npc])]);if(el2.dataset.snapshot===contents)continue;\n   el2.dataset.snapshot=contents;el2.replaceChildren();\n   const put=(tag,text,parent=el2)=>{const n=document.createElement(tag);n.textContent=text;parent.append(n);return n;};\n   put('h3','实时混合计票 · '+(phase[m.status]||'状态待核验'));\n   put('p','登记 '+f(m.registered)+'（玩家 '+f(m.playerRegistered)+'、NPC '+f(m.npcRegistered)+'）；已投 '+f(m.cast)+'（玩家 '+f(m.playerCast)+'、NPC '+f(m.npcCast)+'）；当前投票率 '+(m.turnout*100).toFixed(2)+'%。');\n   if(m.npcUncounted>0)put('p','NPC 分片 '+f(m.completedParts)+'/'+f(m.totalParts)+'；'+f(m.npcUncounted)+' 名 NPC 尚未计票，不计为弃权。');\n   else put('p','NPC 分片全部完成；NPC 弃权 '+f(m.npcAbstainedCounted)+'。');\n   const ul=put('ul','');\n   for(const x of m.options)put('li',x.label+'：玩家 '+f(x.player)+'，NPC '+f(x.npc)+'，合计 '+f(x.total),ul);\n  }\n }\n new MutationObserver(rs=>{if(rs.some(x=>x.target===list))decorate();}).observe(list,{childList:true,subtree:false});\n async function refresh(){\n  if(busy||document.hidden)return;busy=true;\n  try{const r=await fetch('/api/elections/mixed-progress',{credentials:'same-origin',cache:'no-store'});const j=await r.json();\n   if(!r.ok||j.scope!=='official-in-game-mixed'||!Array.isArray(j.polls))return;\n   snapshots.clear();for(const m of j.polls)if(/^ref-[0-9a-f-]{36}$/.test(m.id))snapshots.set(m.id,m);decorate();\n   if(!document.querySelector('#vote-dialog[open]')&&Date.now()-lastRefresh>20000&&j.polls.some(m=>(m.status==='open'||m.status==='scheduled')&&!list.querySelector('[data-election-id=\"'+m.id+'\"]'))){lastRefresh=Date.now();document.getElementById('refresh-elections')?.click();}\n  }catch{/* leave last verified counts visible */}finally{busy=false;}\n }\n void refresh();setInterval(refresh,5000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refresh();});\n})();\n";
export default {async fetch(req,env){const u=new URL(req.url);
if(u.origin===ORIGIN&&u.pathname==='/referendum-admin.js'){
 if(!['GET','HEAD'].includes(req.method))return new Response(null,{status:405,headers:{...headers,Allow:'GET, HEAD'}});
 return new Response(req.method==='HEAD'?null:FORM_SCRIPT,{headers:{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}
if(u.origin===ORIGIN&&!u.search&&[PROGRESS,ROSTERS].includes(u.pathname)){
 if(req.method!=='GET')return new Response(null,{status:405,headers:{...headers,Allow:'GET'}});
 return u.pathname===PROGRESS?dashboard(env):rosterChoices(req,env);
}
if(u.origin!==ORIGIN||u.pathname!==PATH||u.search)return err('找不到发布接口。',404);
if(req.method!=='POST')return new Response(null,{status:405,headers:{...headers,Allow:'POST'}});
if(req.headers.get('Origin')!==ORIGIN||['same-site','cross-site'].includes(req.headers.get('Sec-Fetch-Site')))return err('请求来源无效。',403);
try{
 const cook=(req.headers.get('Cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith('__Host-xile_session='));
 if(cook.length!==1||!/^__Host-xile_session=[A-Za-z0-9_-]{43}$/.test(cook[0]))return err('请先登录。',401);
 const tok=await sha(cook[0].split('=')[1]);
 const row=await env.ACCOUNTS.prepare("SELECT u.id FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')").bind(tok).first();
 if(!row)return err('请先登录。',401);
 if(row.id!==env.OWNER_UID)return err('只有超级管理员可以发布公投。',403);
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('Content-Type')||''))return err('请核对标题、选项和起止时间。',400);
 const x=await body(req);
 if(!x||!['closesAt,opensAt,options,requestId,sessionTag,title','closesAt,opensAt,options,requestId,rosterId,sessionTag,title'].includes(Object.keys(x).sort().join(','))||!UID.test(x.requestId||'')||
    !safe(x.title,150)||!Array.isArray(x.options)||x.options.length<2||x.options.length>20||
    !x.options.every(v=>safe(v,100))||new Set(x.options.map(v=>v.trim())).size!==x.options.length||
    !validDate(x.opensAt)||!validDate(x.closesAt)||x.opensAt>=x.closesAt)return err('请核对标题、选项和起止时间。',400);
 if(!eq(x.sessionTag,await sha(JSON.stringify(['civic-session-v1',row.id,tok]))))return err('登录状态已改变，请刷新。',409);
 const db=env.ELECTIONS,id='ref-'+x.requestId.toLowerCase(),title=x.title.trim().normalize('NFC'),options=x.options.map(v=>v.trim().normalize('NFC')),cohort=x.rosterId??COHORT;
 if(typeof cohort!=='string'||!/^c38-ref-[a-f0-9-]{36}$/.test(cohort))return err('请选择已上传的名册。',400);
 if(new Set(options).size!==options.length)return err('选项不能重复。',400);
 const q=(sql,...xs)=>db.prepare(sql).bind(...xs);
 const intent=await sha(JSON.stringify(['mixed-owner-referendum/1',id,title,options,x.opensAt,x.closesAt,cohort]));
 async function prior(){const a=await q("SELECT r.intent_digest,e.opens_at,e.closes_at FROM xile_legacy_publish_provenance r JOIN civic_publications p ON p.election_id=r.id JOIN civic_elections e ON e.id=r.id WHERE r.id=?",id).first();return a?{...a,match:a.intent_digest===intent}:null;}
 const replay=await prior();if(replay)return replay.match?civil({ok:true,id,replayed:true,opensAt:replay.opens_at,closesAt:replay.closes_at}):err('该发布编号已被另一份草案使用。',409);
 const start=Math.max(Date.parse(x.opensAt),Date.now()+3500),close=Date.parse(x.closesAt);if(close<=start)return err('截止时间已经过了，请填未来的截止时间。',409);
 const [p,b]=await Promise.all([q("SELECT COUNT(*) n FROM civic_roll WHERE election_id=?",cohort).first(),
  q(`SELECT n.manifest,n.package_json,a.manifest_digest,a.manifest_json,
   (SELECT COUNT(*) FROM xile_ref_national_roll_parts r WHERE r.election_id=n.election_id) part_count,
   (SELECT SUM(registered) FROM xile_ref_national_roll_parts r WHERE r.election_id=n.election_id) registered
   FROM xile_ref_national_packages n JOIN xile_ref_npc_v2_authority a ON a.contest_id=n.election_id
   WHERE n.election_id=? AND NOT EXISTS (SELECT 1 FROM xile_ref_npc_v2_authority_revoked v WHERE v.contest_id=n.election_id)`,cohort).first()]);
 if(!Number.isInteger(p?.n)||p.n<1||p.n>1000)return err('已上传玩家名册暂不可读取。',503);
 if(!b||!HEX.test(b.manifest)||!HEX.test(b.manifest_digest)||await sha(b.package_json)!==b.manifest)return err('选定的 NPC 名册不可读取。',409);
 const pack=JSON.parse(b.package_json),manifest=JSON.parse(b.manifest_json);
 if(pack.id!==cohort||pack.authorityPin!==b.manifest_digest||!Array.isArray(pack.parts)||pack.parts.length!==b.part_count||
  !Number.isSafeInteger(b.registered)||b.registered<=0||pack.parts.reduce((a,s)=>a+s.registered,0)!==b.registered)return err('所选 NPC 名册不完整。',409);
 const seed=Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('');
 const model=JSON.stringify(policyFor(title,options,manifest));
 const opens=new Date(start).toISOString(),closes=x.closesAt;
 const still=await env.ACCOUNTS.prepare("SELECT 1 AS ok FROM sessions WHERE token_hash=? AND user_id=? AND expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')").bind(tok,row.id).first();
 if(still?.ok!==1)return err('登录已过期。',401);
 const plan=[q("INSERT INTO civic_elections VALUES(?,?,'referendum',?,?)",id,title,opens,closes),
 ...options.map((v,i)=>q("INSERT INTO civic_options VALUES(?,?,?,?)",id,'option-'+(i+1),v,i+1)),
 q("INSERT INTO civic_roll SELECT ?,user_id FROM civic_roll WHERE election_id=?",id,cohort),
 q("INSERT INTO civic_publications(election_id) VALUES(?)",id),
 q("INSERT INTO xile_legacy_publish_provenance VALUES(?,?,?,strftime('%Y-%m-%dT%H:%M:%fZ','now'))",id,cohort,intent),
 q("INSERT INTO xile_mixed_ref_binding(election_id,roster_id,roster_manifest,authority_pin,registered_npc,total_parts,seed,model,policy_json) VALUES(?,?,?,?,?,?,?,?,?)",id,cohort,b.manifest,b.manifest_digest,b.registered,b.part_count,seed,'xile-mixed-issue-model/2',model),
 q("INSERT INTO xile_mixed_ref_parts(election_id,part,registered,roll_root) SELECT ?,part,registered,roll_root FROM xile_ref_national_roll_parts WHERE election_id=?",id,cohort)];
 try{const res=await db.batch(plan);if(!res.every(z=>z.success))throw Error('write');}
 catch{const old=await prior();if(!old?.match)return err('本次未确认发布，输入已保留，请重试。',503);}
 const saved=await prior();if(!saved?.match)return err('本次未确认发布，输入已保留。',503);
 if(env.POLL_COUNT)try{await env.POLL_COUNT.create({id,params:{id}});}catch{/* independent scheduled sweep recovers unfinished launches */}
 return civil({ok:true,id,replayed:false,opensAt:saved.opens_at,closesAt:saved.closes_at,rosterSource:cohort,npcIncluded:true,npcRegistered:b.registered},201);
}catch{return err('后台未确认发布，原表单数据不会被清空。',503);}
}};
import {WorkerEntrypoint} from 'cloudflare:workers';
const MOVED='c38-ref-0fdd478a-4707-403d-9799-46f222f51564', LIVE='ref-0fdd478a-4707-403d-9799-46f222f51564';
export class MixedAuthorizedRelease extends WorkerEntrypoint {
 async fetch(){return new Response(null,{status:404});}
 async release(from){
  if(arguments.length!==1||from!==MOVED)throw Error('exact authorized draft only');
  const db=this.env.ELECTIONS,q=(s,...v)=>db.prepare(s).bind(...v);
  const prior=await q("SELECT e.id,e.opens_at,e.closes_at,p.published_at FROM civic_elections e JOIN civic_publications p ON p.election_id=e.id JOIN xile_mixed_ref_binding m ON m.election_id=e.id WHERE e.id=?",LIVE).first();
  if(prior)return {...prior,replayed:true};
  const a=await q(`SELECT s.approval_source,s.approval_message_id,s.prior_id,s.prior_manifest,
   e.title,e.opens_at,e.closes_at FROM xile_ref_owner_reschedule_provenance s JOIN civic_elections e ON e.id=s.new_id
   WHERE s.new_id=? AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_seal k WHERE k.election_id=e.id)
   AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked k WHERE k.election_id=e.id)`,MOVED).first();
  if(a?.approval_source!=='verified-owner-chat'||a.approval_message_id!=='Sentinel_0a5d87cb7e688191a8e1c2e160a2ea02'||a.prior_id!==COHORT||
   a.title!=='是否同意由联邦预算为战战支付餐费？'||a.opens_at!=='2026-12-14T11:15:00.000Z'||a.closes_at!=='2026-12-14T11:30:00.000Z'||
   Date.parse(a.opens_at)<=Date.now())throw Error('unauthorized or expired migration');
  const b=await q(`SELECT p.manifest,p.package_json,a.manifest_json,a.manifest_digest,
   (SELECT count(*) FROM xile_ref_national_roll_parts WHERE election_id=p.election_id) parts,
   (SELECT sum(registered) FROM xile_ref_national_roll_parts WHERE election_id=p.election_id) registered
   FROM xile_ref_national_packages p JOIN xile_ref_npc_v2_authority a ON a.contest_id=p.election_id
   WHERE p.election_id=? AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked v WHERE v.contest_id=p.election_id)`,COHORT).first();
  if(!b||b.manifest!==a.prior_manifest||await sha(b.package_json)!==b.manifest||b.parts!==500||b.registered!==19176433)throw Error('unconfirmed historical record');
  const players=await q("SELECT count(*) n FROM civic_roll WHERE election_id=?",COHORT).first();
  if(!players?.n)throw Error('empty existing player roster');
  const seed=Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('');
  const policy=JSON.stringify(policyFor(a.title,['赞成','反对'],JSON.parse(b.manifest_json)));
  const intent=await sha(JSON.stringify(['formal-mixed-approved-migration/1',MOVED,LIVE,a.approval_message_id,b.manifest,a.opens_at,a.closes_at]));
  const result=await db.batch([
   q("INSERT INTO civic_elections VALUES(?,?,'referendum',?,?)",LIVE,a.title,a.opens_at,a.closes_at),
   q("INSERT INTO civic_options VALUES(?,'option-1','赞成',1),(?,'option-2','反对',2)",LIVE,LIVE),
   q("INSERT INTO civic_roll SELECT ?,user_id FROM civic_roll WHERE election_id=?",LIVE,COHORT),
   q("INSERT INTO civic_publications(election_id) VALUES(?)",LIVE),
   q("INSERT INTO xile_legacy_publish_provenance VALUES(?,?,?,strftime('%Y-%m-%dT%H:%M:%fZ','now'))",LIVE,COHORT,intent),
   q("INSERT INTO xile_mixed_ref_binding(election_id,roster_id,roster_manifest,authority_pin,registered_npc,total_parts,seed,model,policy_json) VALUES(?,?,?,?,?,?,?,?,?)",LIVE,COHORT,b.manifest,b.manifest_digest,b.registered,b.parts,seed,'xile-mixed-issue-model/2',policy),
   q("INSERT INTO xile_mixed_ref_parts(election_id,part,registered,roll_root) SELECT ?,part,registered,roll_root FROM xile_ref_national_roll_parts WHERE election_id=?",LIVE,COHORT),
   q("INSERT INTO xile_mixed_release_provenance(election_id,authorized_draft,source_message,source_manifest) VALUES (?,?,?,?)",LIVE,MOVED,a.approval_message_id,b.manifest)
  ]);
  if(!result.every(x=>x.success))throw Error('unconfirmed atomic migration');
  const r=await q("SELECT e.id,e.opens_at,e.closes_at,p.published_at,m.registered_npc,m.total_parts FROM civic_elections e JOIN civic_publications p ON p.election_id=e.id JOIN xile_mixed_ref_binding m ON m.election_id=e.id WHERE e.id=?",LIVE).first();
  if(!r||r.total_parts!==500||r.registered_npc!==19176433)throw Error('missing publication readback');
  try{await this.env.POLL_COUNT.create({id:LIVE,params:{id:LIVE}});}catch{/* production scheduler is backup */}
  return r;
 }
}
