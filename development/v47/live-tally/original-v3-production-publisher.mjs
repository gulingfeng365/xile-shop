import {nativeV3ElectionRequest} from './native-v3-public-route.mjs';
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
 return {timing:'poll-window-arrival-v1',options:options.length,mode:binary?'binary':'choices',yesIndex:positive<0?0:positive,effects:base,alternatives,labels:options,topic:title};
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
SELECT c.*,strftime('%Y-%m-%dT%H:%M:%fZ','now') db_now,COALESCE(s.done,0) done,COALESCE(s.covered,0) covered,
 EXISTS(SELECT 1 FROM xile_mixed_station_mode sm WHERE sm.election_id=c.id) station_mode,
 (SELECT json_array_length(x.stations)-1 FROM xile_mixed_station_expected x WHERE x.election_id=c.id) stations_expected,
 (SELECT COUNT(*) FROM xile_mixed_station_result st WHERE st.election_id=c.id AND st.station<>128 AND st.published_at IS NOT NULL) stations_published,
 EXISTS(SELECT 1 FROM xile_mixed_station_result st WHERE st.election_id=c.id AND st.station=128 AND st.published_at IS NOT NULL) online_counted,
 ac.step_ms,ac.cumulative,ac.npc_final,
 (SELECT json_group_object(pos,votes) FROM (
  SELECT j.key pos,SUM(CAST(j.value AS INTEGER)) votes FROM xile_mixed_station_result st JOIN json_each(st.counts_json) j
  WHERE st.election_id=c.id AND st.published_at IS NOT NULL GROUP BY j.key
 )) station_totals,
 (SELECT json_group_array(json_object('id',id,'label',label,'player',player,'npc',npc))
  FROM (SELECT o.id,o.label,COALESCE(h.votes,0) player,COALESCE(n.votes,0) npc FROM civic_options o
   LEFT JOIN human h ON h.id=o.election_id AND h.option_id=o.id LEFT JOIN npc n ON n.id=o.election_id AND n.pos=o.position
   WHERE o.election_id=c.id ORDER BY o.position)) options
 FROM chosen c LEFT JOIN seen s ON s.id=c.id LEFT JOIN xile_mixed_live_attendance ac ON ac.election_id=c.id
`;
async function dashboard(env){
 try{const result=await env.ELECTIONS.prepare(DASH).all();if(!result.success)throw Error();const now=result.results.length?Date.parse(result.results[0].db_now):Date.now(),rows=result.results.map(r=>{
  const unopened=now<Date.parse(r.closes_at);const o=JSON.parse(r.options);if(!Array.isArray(o)||o.length<2||o.some(x=>!Number.isSafeInteger(x.player)||!Number.isSafeInteger(x.npc)||x.player<0||x.npc<0))throw Error();
  const player=o.reduce((s,x)=>s+x.player,0),npc=o.reduce((s,x)=>s+x.npc,0);
  if(player>r.player_registered||npc>r.covered||r.covered>r.registered_npc||r.done>r.total_parts)throw Error();

  const registered=r.player_registered+r.registered_npc,closed=now>=Date.parse(r.closes_at);
  const locked=closed&&r.done===r.total_parts&&r.covered===r.registered_npc;
  const station=r.station_mode===1,stationTotals=JSON.parse(r.station_totals);
  const stationFinished=station&&r.stations_expected>0&&r.stations_expected===r.stations_published&&r.online_counted===1;
  const totals=station&&r.stations_published&&r.online_counted===1?o.map((_x,i)=>stationTotals[i]):null;
  if(totals&&totals.some((x,i)=>!Number.isSafeInteger(x)||x<0||x>o[i].player+o[i].npc))throw Error();
  const done=locked&&(!station||stationFinished&&totals?.every((x,i)=>x===o[i].player+o[i].npc));

  let cast=null;
  if(r.cumulative!==null&&now>=Date.parse(r.opens_at)){
   const ladder=JSON.parse(r.cumulative);
   if(!Array.isArray(ladder)||!Number.isSafeInteger(r.step_ms)||r.step_ms<1000||ladder.at(-1)!==r.npc_final||r.npc_final>r.registered_npc)throw Error();
   const point=closed?ladder.length-1:Math.min(ladder.length-1,Math.floor((now-Date.parse(r.opens_at))/r.step_ms));
   const arrived=ladder[point];
   if(!Number.isSafeInteger(arrived)||arrived<0||arrived>r.npc_final||locked&&npc!==r.npc_final)throw Error();
   cast=player+arrived;
  }else if(locked)cast=player+npc;
  return {id:r.id,title:r.title,opensAt:r.opens_at,closesAt:r.closes_at,status:now<Date.parse(r.opens_at)?'scheduled':!closed?'open':done?'final':'counting',
   registered,cast,turnout:cast===null?null:registered?cast/registered:0,
   stationsReported:closed&&station?r.stations_published:null,stationsTotal:closed&&station?r.stations_expected:null,
   options:o.map((x,i)=>({id:x.id,label:x.label,total:!closed?null:station?totals?.[i]??null:done?x.player+x.npc:null}))};
 });return civil({scope:'official-in-game-mixed',serverNow:new Date(now).toISOString(),polls:rows});}catch{return err('暂时无法读取混合计票。',503);}
}

const FORM_SCRIPT="(() => {\n const pane=document.getElementById('referendum-admin');\n const form=pane.querySelector('form'), status=pane.querySelector('[role=\"status\"]');\n const zone = value => {\n  if(!/^\\d{4}-\\d\\d-\\d\\dT\\d\\d:\\d\\d$/.test(value))throw new Error('请填写完整时间。');\n  const date=new Date(value+':00+08:00');\n  const local=new Date(+date+28800000).toISOString().slice(0,16);\n  if(local!==value)throw new Error('请检查日期。');\n  return date.toISOString();\n };\n let tag=null, pending=null, busy=false;\n const entry=document.getElementById('publish-entry'),entryHelp=document.getElementById('publish-entry-help');\n entry?.addEventListener('click',event=>{\n   event.preventDefault();\n   if(!tag){if(entryHelp)entryHelp.hidden=false;location.href='/account#desk';return;}\n   pane.hidden=false;pane.open=true;history.replaceState(null,'','#referendum-admin');pane.scrollIntoView({block:'start'});\n });\n const picker=document.createElement('select');picker.name='rosterId';\n const base=document.createElement('option');base.value='';base.textContent='沿用已上传的玩家与 NPC 名册';picker.append(base);\n const holder=document.createElement('label');holder.append(document.createTextNode('名册'),picker);\n const fset=form.querySelector('fieldset');const info=[...fset.querySelectorAll('p')].find(x=>(x.textContent.includes('不含 NPC')||x.textContent.includes('复用所选的玩家与 NPC 名册')));\n if(info){info.textContent='玩家和 NPC 同场，公开结果只显示合计。此表单目前仍使用旧版计票，新版 2,080 站流程尚未接通。';info.before(holder);}else fset.append(holder);\n const submissionBox=document.createElement('section');\n submissionBox.hidden=true;submissionBox.style.marginTop='1rem';submissionBox.style.overflowWrap='anywhere';\n const submissionHeading=document.createElement('h3');submissionHeading.textContent='最近提交';\n const submissionHint=document.createElement('p');submissionHint.textContent='仅站长可见。未正式发布的场次不会出现在公开列表。';\n const submissionRows=document.createElement('ul');\n submissionBox.append(submissionHeading,submissionHint,submissionRows);form.after(submissionBox);\n let submissionRefresh=0;\n const recentFormat=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});\n async function loadSubmissions(bound){\n  if(!bound)return;const seq=++submissionRefresh;\n  try{\n   const r=await fetch('/api/elections/referendum',{cache:'no-store',credentials:'same-origin',headers:{'X-Xile-Native-Status':'recent','X-Xile-Civic-Session':bound}});\n   const j=await r.json();if(seq!==submissionRefresh||tag!==bound)return;\n   if(!r.ok||!Array.isArray(j.submissions)){submissionBox.hidden=true;return;}\n   const labels={draft:'草案已保存',signed:'已签发，站点待核验',expired:'开票时间已过，未发布',published:'已正式发布',revoked:'已撤销'};\n   const rows=j.submissions.map(x=>{\n    const li=document.createElement('li'),name=document.createElement('strong');\n    name.textContent=x.title;li.append(name,document.createTextNode(' · '+(labels[x.state]??'状态待核对')));\n    const schedule=document.createElement('small');schedule.style.display='block';\n    schedule.textContent='计划开票 '+recentFormat.format(new Date(x.opensAt))+'（北京时间）';li.append(schedule);return li;\n   });\n   if(!rows.length){const li=document.createElement('li');li.textContent='还没有新版提交。';rows.push(li);}\n   submissionRows.replaceChildren(...rows);submissionBox.hidden=false;\n  }catch{/* Keep the form usable if the history request fails. */}\n }\n async function loadRosters(bound){\n  try{const r=await fetch('/api/elections/mixed-rosters',{cache:'no-store',credentials:'same-origin',headers:{'X-Xile-Civic-Session':bound}});\n   const j=await r.json();if(tag!==bound||!r.ok||!Array.isArray(j.rosters))return;\n   const keep=picker.value;picker.replaceChildren(base);\n   for(const x of j.rosters){if(!/^c38-ref-[0-9a-f-]{36}$/.test(x.id))continue;const o=document.createElement('option');o.value=x.id;\n     const clock=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(x.opensAt));\n     o.textContent=clock+' · '+x.title;picker.append(o);}\n   if([...picker.options].some(x=>x.value===keep))picker.value=keep;\n  }catch{/* Default audited roster remains usable. */}}\n \n document.addEventListener('xile-election-session',event=>{\n  const d=event.detail;\n  const changed=tag!==d.tag;if(changed)pending=null;\n  tag=d.tag;if(changed&&tag){void loadRosters(tag);void loadSubmissions(tag);}\n  pane.hidden=!tag;if(entryHelp)entryHelp.hidden=!!tag;\n  if(!tag){pane.open=false;form.reset();status.textContent='';submissionRefresh++;submissionBox.hidden=true;submissionRows.replaceChildren();}else if(location.hash==='#referendum-admin'){pane.open=true;pane.scrollIntoView({block:'start'});}\n });\n let pollSequence=0;\n async function followNative(id,bound){\n  const sequence=++pollSequence;\n  const labels={queued:'已提交，正在自动核验。',published:'已正式发布。',expired:'开始时间已过，本场没有发布。',failed:'后台核验未通过，本场没有发布。',draft:'草案已保存，正式发布尚未确认。',signed:'已验签，正在等发布处理。'};\n  for(let i=0;i<180&&sequence===pollSequence&&tag===bound;i++){\n   try{\n    const r=await fetch('/api/elections/referendum',{method:'GET',credentials:'same-origin',cache:'no-store',headers:{'X-Xile-Native-Status':id,'X-Xile-Civic-Session':bound}});\n    if(r.ok){const x=await r.json();if(sequence!==pollSequence||tag!==bound)return;if(labels[x.state])status.textContent=labels[x.state];\n     if(['published','expired','failed'].includes(x.state)){void loadSubmissions(bound);if(x.state==='published')document.getElementById('refresh-elections').click();return;}}\n   }catch{}\n   await new Promise(r=>setTimeout(r,5000));\n  }\n }\n form.addEventListener('submit',async event=>{\n  event.preventDefault();\n  if(busy||!tag)return;\n  let proposal;\n  try{\n   const values=new FormData(form);\n   proposal={title:values.get('title').trim(),options:values.get('options').split(/\\r?\\n/).map(x=>x.trim()).filter(Boolean),opensAt:zone(values.get('opens')),closesAt:zone(values.get('closes'))};if(picker.value)proposal.rosterId=picker.value;\n   if(!proposal.title||proposal.options.length<2||proposal.options.length>20||new Set(proposal.options).size!==proposal.options.length||proposal.options.some(x=>[...x].length>100)||proposal.opensAt>=proposal.closesAt)throw new Error('请核对标题、选项和起止时间。');\n  }catch(error){status.textContent=error.message;return;}\n  const key=JSON.stringify(proposal);\n  if(!pending||pending.key!==key){\n   if(pending?.uncertain){status.textContent='上次发布状态未确认。请恢复原表重试。';return;}\n   if(!window.confirm('发布「'+proposal.title+'」？发布后不能修改。'))return;\n   pending={key,id:crypto.randomUUID(),uncertain:false};\n  }\n  busy=true;\n  const fields=form.querySelector('fieldset');\n  fields.disabled=true;\n  status.textContent='正在发布…';\n  try{\n   const response=await fetch('/api/elections/referendum',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000),headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({...proposal,requestId:pending.id,sessionTag:tag})});\n   const data=await response.json();\n   if(response.ok&&data.ok===true){\n    pending=null;form.reset();void loadSubmissions(tag);status.textContent=data.npcPreparing===true?(data.countingDispatch==='retry-needed'?'已正式发布，玩家投票不受影响；NPC 后台任务等待恢复。':'已正式发布。到了开票时间，玩家可投票；NPC 正在后台准备。'):data.queued===true?'已提交新版公投，系统将在核验后自动发布。':data.npcIncluded?'已发布，玩家和 NPC 同场计票。':'已发布。';\n    if(data.queued===true&&typeof data.id==='string')void followNative(data.id,tag);\n    document.getElementById('refresh-elections').click();\n   }else if(response.status<500){\n    pending=null;status.textContent=data.error||'发布失败。';\n   }else {const message=new Error();message.notice=typeof data?.error==='string'?data.error:'';throw message;}\n  }catch(error){\n   if(pending)pending.uncertain=true;\n   status.textContent=error?.notice||'未确认是否发布，请用原表重试。';\n  }finally{busy=false;fields.disabled=false;}\n });\n})();",ELECTION_SCRIPT="(() => {\n  'use strict';\n  const byId = id => document.getElementById(id);\n  const list = byId('election-list'), empty = byId('election-empty');\n  const status = byId('election-status'), timestamp = byId('election-time');\n  const refresh = byId('refresh-elections'), account = byId('account-link');\n  const dialog = byId('vote-dialog'), confirm = byId('confirm-vote');\n  const stageNames = {upcoming:'即将开始', open:'投票中', closed:'已截止'};\n  const formatter = new Intl.DateTimeFormat('zh-CN', {\n    year:'numeric', month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',\n    hourCycle:'h23',timeZone:'Asia/Shanghai'\n  });\n  let pending = null;\n  let busy = false;\n  function el(tag, text, cls) {\n    const n = document.createElement(tag);\n    if (text !== undefined) n.textContent = text;\n    if (cls) n.className = cls;\n    return n;\n  }\n  function message(text, bad = false) {\n    status.textContent = text;\n    status.classList.toggle('bad', bad);\n  }\n  const count = n => Number.isSafeInteger(n) && n >= 0;\n  const nonblank = x => typeof x === 'string' && x.trim().length > 0;\n  const utc = x => nonblank(x) && x.endsWith('Z') && Number.isFinite(Date.parse(x));\n  const moment = x => formatter.format(new Date(x));\n  const percent = (part, total) => total ? (part / total * 100).toFixed(1) + '%' : '—';\n  const integer = n => n.toLocaleString('zh-CN');\n  function checkSnapshot(s) {\n    if (!s || s.clock !== 'server-utc' || !utc(s.serverNow) || typeof s.configured !== 'boolean'\n      || typeof s.authenticated !== 'boolean' || !Array.isArray(s.elections)\n      || (!s.configured && s.elections.length)\n      || (s.authenticated && s.configured && !/^[a-f0-9]{64}$/i.test(s.voterTag))) return false;\n    const ids = new Set();\n    for (const e of s.elections) {\n      if (!e || !nonblank(e.id) || ids.has(e.id) || !nonblank(e.title)\n        || !['election','referendum'].includes(e.kind) || !Object.hasOwn(stageNames, e.stage)\n        || !utc(e.opensAt) || !utc(e.closesAt) || Date.parse(e.opensAt) >= Date.parse(e.closesAt)\n        || typeof e.eligible !== 'boolean' || typeof e.hasVoted !== 'boolean'\n        || (!s.authenticated && e.eligible) || (e.hasVoted && !e.eligible)\n        || !count(e.registered) || !count(e.cast) || e.cast > e.registered\n        || (e.hasVoted && !e.cast && e.nativeV3!==true) || (e.eligible && !e.registered)\n        || (e.stage === 'upcoming' && e.cast) || !Array.isArray(e.options) || e.options.length < 2) return false;\n      const snapshotTime = Date.parse(s.serverNow);\n      const stage = snapshotTime < Date.parse(e.opensAt) ? 'upcoming' : snapshotTime < Date.parse(e.closesAt) ? 'open' : 'closed';\n      if (e.stage !== stage) return false;\n      ids.add(e.id);\n      const optionIds = new Set();\n      let sum = 0;\n      for (const o of e.options) {\n        if (!o || !nonblank(o.id) || optionIds.has(o.id) || !nonblank(o.label)) return false;\n        optionIds.add(o.id);\n        if (e.stage === 'closed') {\n          if (e.nativeV3===true&&o.votes===null)continue;\n          if (!count(o.votes)) return false;\n          sum += o.votes;\n        } else if (o.votes !== null) return false;\n      }\n      if (e.stage === 'closed' && (e.nativeV3===true?sum>e.cast:sum!==e.cast)) return false;\n    }\n    return true;\n  }\n  function voterState(e, s) {\n    if (e.hasVoted) return '你的选票已登记。';\n    if (e.stage === 'closed') return e.eligible ? '你没有参加本场投票。' : '本场已结束。';\n    if (!s.authenticated) return '登录后查看本场投票资格。';\n    if (!e.eligible) return '你的账户不在本场选民名册中。';\n    return e.stage === 'upcoming' ? '你在本场名册中，开放后可以投票。' : '你有投票资格，请选择一项。';\n  }\n\n  const mixedById=new Map();let mixedReady=false;\n  const mixedSummary=(box,m)=>{\n    const stats=box.querySelector('.rule');stats.dataset.combinedStats='';\n    const title='联合登记 '+integer(m.registered)+' 人';\n    const cast=Number.isSafeInteger(m.cast)?'已投 '+integer(m.cast)+' 人':m.status==='scheduled'?'尚未开始':m.status==='open'?(m.npcEvidenceReady===false?'投票已开放，混合人数待核实':'已投人数待核实'):'投票已截止';\n    const participation=Number.isSafeInteger(m.cast)?'投票率 '+percent(m.cast,m.registered):m.status==='scheduled'?'':'投票率待核实';\n    const label=[title,cast,participation];\n    if(stats.children.length!==3||label.some((x,i)=>stats.children[i]?.textContent!==x))stats.replaceChildren(el('span',title),el('span',cast),el('b',participation));\n    const prior=box.querySelector('[data-xile-mixed-count]');\n    if(m.status==='scheduled'||m.status==='open'){prior?.remove();return;}\n    const summary=prior||el('section',undefined,'notice');summary.dataset.xileMixedCount='';\n    if(!prior){\n      for(const n of [...box.children])if(n.classList.contains('result')||n.classList.contains('note')||n.tagName==='H3')n.remove();\n      box.append(summary);\n    }\n    const key=JSON.stringify([m.status,m.stationsReported,m.stationsTotal,m.options.map(x=>x.total)]);\n    if(summary.dataset.snapshot===key)return;\n    summary.dataset.snapshot=key;\n    summary.replaceChildren(el('h3',m.status==='final'?'联合计票结果':'实时计票结果'));\n    if(Number.isInteger(m.stationsReported)){\n      summary.append(el('p','已公布投票站 '+integer(m.stationsReported)+(Number.isInteger(m.stationsTotal)?' / '+integer(m.stationsTotal):'')+' 个'));\n    }\n    if(!m.options.some(x=>Number.isSafeInteger(x.total))){summary.append(el('p',m.stationsReported===null?'此场按旧版汇总，没有逐站结果。':'投票已截止，正在核对首批投票站的选票。'));return;}\n    const counted=m.options.reduce((n,x)=>n+(x.total??0),0);\n    if(m.status!=='final')summary.append(el('p','已公布投票站累计开出 '+integer(counted)+' 票；不是已投票人数。'));\n    for(const x of m.options){\n      const row=el('div',undefined,'result'),line=el('div',undefined,'result-line'),bar=el('progress');\n      line.append(el('span',x.label),el('span',integer(x.total)+' 票 · '+percent(x.total,counted)));\n      bar.max=counted||1;bar.value=x.total;bar.setAttribute('aria-hidden','true');row.append(line,bar);summary.append(row);\n    }\n    if(m.status!=='final')summary.append(el('p','得票比例按已公布投票站的选票计算。','note'));\n  };\n  const guide=[...document.querySelectorAll('aside .guide p')].find(x=>x.textContent.includes('不计 NPC 票'));\n  if(guide)guide.textContent='混合公投合并玩家与 NPC 的选票。投票截止后，按投票站实时公布结果。';\n  let liveBusy=false;\n  const acceptMixed=mix=>{\n    if(mix?.scope!=='official-in-game-mixed'||!Array.isArray(mix.polls))return false;\n    mixedById.clear();mixedReady=true;\n    for(const m of mix.polls)if(typeof m.id==='string'&&Number.isSafeInteger(m.registered)&&(m.cast===null||Number.isSafeInteger(m.cast))&&Array.isArray(m.options))mixedById.set(m.id,m);\n    return true;\n  };\n  async function liveMixed(){\n    if(liveBusy||document.hidden)return;liveBusy=true;\n    try{\n      const init={cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(6000)};\n      const fetchJSON=path=>fetch(path,init).then(r=>r.ok?r.json():null).catch(()=>null);\n      const [old,native]=await Promise.all([fetchJSON('/api/elections/mixed-progress'),fetchJSON('/api/elections/v3-native')]);\n      if(!old&&!native)return;\n      if(!acceptMixed({scope:'official-in-game-mixed',polls:[...(old?.polls??[...mixedById.values()].filter(m=>m.countModel!=='xile-national-station-policy-v3')),...(native?.polls??[...mixedById.values()].filter(m=>m.countModel==='xile-national-station-policy-v3'))]}))return;\n      let boundary=!!list.querySelector('[data-await-mixed]')||!!native?.elections?.some(e=>!Array.from(list.querySelectorAll('[data-election-id]')).some(x=>x.dataset.electionId===e.id));\n      for(const box of list.querySelectorAll('[data-election-id]')){\n        const m=mixedById.get(box.dataset.electionId);if(!m)continue;\n        if(m.status==='open'&&box.dataset.stage==='upcoming'||!['open','scheduled'].includes(m.status)&&box.dataset.stage!=='closed')boundary=true;\n        delete box.dataset.playerOnly;mixedSummary(box,m);\n      }\n      if(boundary&&!dialog.open&&!busy)refresh.click();\n    }catch{}finally{liveBusy=false;}\n  }\n  setInterval(liveMixed,2000);\n  document.addEventListener('visibilitychange',()=>{if(!document.hidden)void liveMixed();});\n\n  function card(e, s, index) {\n    const box = el('article', undefined, 'card');\n    box.dataset.stage = e.stage;\n    box.dataset.voted = String(e.hasVoted);\n    box.dataset.electionId = e.id;\n    box.dataset.eligible = String(e.eligible);\n    const top = el('div', undefined, 'card-head');\n    top.append(el('span', e.kind === 'election' ? '选举' : '公投'), el('span', stageNames[e.stage], 'pill'));\n    const heading = el('h2', e.title);\n    heading.id = 'event-' + index;\n    box.setAttribute('aria-labelledby',heading.id);\n    const dates = el('p', undefined, 'dates');\n    for (const [label, date] of [['开始 ', e.opensAt],['截止 ',e.closesAt]]) {\n      const t = el('time', moment(date));\n      t.dateTime = date;\n      const row = el('span');\n      row.append(label,t);\n      dates.append(row);\n    }\n    dates.append(el('span','UTC+8'));\n    const stats = el('div', undefined, 'rule');\n    const m=mixedById.get(e.id); if(m)stats.dataset.combinedStats='';\n    const enrolled=m?.registered??e.registered,cast=m?.cast??e.cast;\n    if(!m&&mixedReady)stats.append(el('span','玩家登记 '+integer(enrolled)+' 人'),el('span','玩家已投 '+integer(cast)+' 人'),el('b','投票率 '+percent(cast,enrolled)));\n    if(!m&&mixedReady)box.dataset.playerOnly='true';\n    if(!mixedReady){box.dataset.awaitMixed='';stats.append(el('span','正在核实投票统计…'));}\n    box.append(top, heading, dates, stats, el('p', voterState(e, s), 'notice'));\n    if(m)mixedSummary(box,m);\n    if (e.stage === 'closed') {\n      if(m||!mixedReady)return box;\n      box.append(el('h3','计票结果'));\n      for (const o of e.options) {\n        const result = el('div', undefined, 'result');\n        const line = el('div', undefined, 'result-line');\n        const share = integer(o.votes) + ' 票 · ' + percent(o.votes, e.cast);\n        line.append(el('span',o.label), el('span',share));\n        const bar = el('progress');\n        bar.max = e.cast || 1;\n        bar.value = o.votes;\n        bar.setAttribute('aria-hidden','true');\n        result.append(line, bar);\n        box.append(result);\n      }\n      box.append(el('p', e.cast ? '占比按本场已投票数计算，四舍五入至一位小数。' : '本场无人投票，无得票比例。', 'note'));\n      return box;\n    }\n    const canVote = e.stage === 'open' && e.eligible && !e.hasVoted && s.authenticated;\n    const options = el('fieldset');\n    const legend = el('legend', e.kind === 'election' ? '候选名单' : '公投选项');\n    options.append(legend);\n    const review = el('button', '核对选票', 'primary');\n    review.type = 'button';\n    review.dataset.review = '';\n    review.disabled = true;\n    let choice = null;\n    for (const o of e.options) {\n      const row = el(canVote ? 'label' : 'div', undefined, 'option');\n      if (canVote) {\n        const radio = el('input');\n        radio.type = 'radio';\n        radio.name = 'choice-' + index;\n        radio.autocomplete = 'off';\n        radio.value = o.id;\n        radio.addEventListener('change', () => {\n          if (radio.checked) {\n            choice = o;\n            review.disabled = false;\n          }\n        });\n        row.append(radio);\n      }\n      row.append(el('span',o.label));\n      options.append(row);\n    }\n    box.append(options);\n    if (canVote) {\n      review.addEventListener('click', () => {\n        if (!choice || busy || pending) return;\n        if (!window.crypto?.randomUUID || !dialog.showModal) {\n          message('请使用支持安全连接和确认窗口的新版浏览器投票。', true);\n          return;\n        }\n        pending = {electionId:e.id,optionId:choice.id,requestId:crypto.randomUUID(),voterTag:s.voterTag};\n        byId('confirm-election').textContent = e.title;\n        byId('confirm-choice').textContent = choice.label;\n        dialog.showModal();\n        byId('cancel-vote').focus();\n      });\n      box.append(review);\n    }\n    return box;\n  }\n  function render(s) {\n    if (!checkSnapshot(s)) throw new Error('invalid snapshot');\n    document.dispatchEvent(new CustomEvent('xile-election-session',{detail:{tag:s.configured&&s.authenticated&&s.canPublish===true?s.voterTag:null}}));\n    account.textContent = s.authenticated ? '查看账户 →' : '登录账户 →';\n    timestamp.textContent = '服务器更新于 ' + moment(s.serverNow) + '（UTC+8）';\n    empty.hidden = s.elections.length !== 0;\n    list.replaceChildren();\n    if (!s.elections.length) {\n      empty.querySelector('h2').textContent = s.configured ? '暂无选举或公投公告' : '全站投票尚未开放';\n      empty.querySelector('p').textContent = s.configured\n        ? '登录后可查看投票资格。'\n        : '全站投票暂不可用。';\n      message(s.authenticated ? '已登录' : '访客浏览');\n      return;\n    }\n    const stages = ['open','upcoming','closed'];\n    const ordered = [...s.elections].sort((a,b) => stages.indexOf(a.stage) - stages.indexOf(b.stage)\n      || (a.stage === 'closed' ? Date.parse(b.closesAt) - Date.parse(a.closesAt) : Date.parse(a.opensAt) - Date.parse(b.opensAt)));\n    ordered.forEach((e, i) => list.append(card(e, s, i)));\n    message((s.authenticated ? '已登录' : '访客浏览') + ' · ' + ordered.filter(e=>e.stage==='open').length + ' 场投票中');\n  }\n  async function api(payload) {\n    const controller = new AbortController();\n    const timeout = setTimeout(() => controller.abort(), 12000);\n    try {\n      const headers = {Accept:'application/json'};\n      const init = {method:'GET',cache:'no-store',credentials:'same-origin',redirect:'error',headers,signal:controller.signal};\n      if (payload) {\n        init.method = 'POST';\n        headers['Content-Type'] = 'application/json';\n        init.body = JSON.stringify(payload);\n      }\n      const endpoint=payload&&typeof payload.electionId==='string'&&payload.electionId.startsWith('c38-ref-')?'/api/elections/v3-native':'/api/elections';\n      const response = await fetch(endpoint,init);\n      const data = await response.json();\n      if (!response.ok) {\n        const error = new Error('request failed');\n        if (response.status >= 400 && response.status < 500 && nonblank(data?.error)) error.notice = data.error;\n        throw error;\n      }\n      return data;\n    } finally {\n      clearTimeout(timeout);\n    }\n  }\n  async function refreshList(ballot = null) {\n    if (busy || pending) return;\n    busy = true;\n    refresh.disabled = true;\n    empty.hidden = true;\n    timestamp.textContent = '';\n    list.replaceChildren();\n    let accepted = false, rejected = '';\n    try {\n      if (ballot) {\n        message('正在提交，请勿重复操作…');\n        try {\n          const result = await api(ballot);\n          accepted = result?.ok === true && typeof result.replayed === 'boolean';\n        } catch (error) {\n          rejected = error.notice || '';\n        }\n      }\n      message('正在核对服务器记录…');\n      let [s,mix,v3] = await Promise.all([api(),fetch('/api/elections/mixed-progress',{cache:'no-store',credentials:'same-origin'}).then(r=>r.ok?r.json():null).catch(()=>null),fetch('/api/elections/v3-native',{cache:'no-store',credentials:'same-origin'}).then(r=>r.ok?r.json():null).catch(()=>null)]);\n      if(Array.isArray(v3?.elections)){const ids=new Set(s.elections.map(e=>e.id));const t=Date.parse(s.serverNow);s.elections.push(...v3.elections.filter(a=>!ids.has(a.id)&&a.stage===(t<Date.parse(a.opensAt)?'upcoming':t<Date.parse(a.closesAt)?'open':'closed')));}\n      if(Array.isArray(v3?.polls))mix={scope:'official-in-game-mixed',polls:[...(mix?.polls??[]),...v3.polls]};\n      acceptMixed(mix);\n      render(s);\n      if (ballot) {\n        const receipt = s.voterTag === ballot.voterTag && s.elections.some(e => e.id === ballot.electionId && e.hasVoted);\n        if (accepted) message(receipt ? '投票成功，已核对登记记录。' : '服务器已接受选票。请登录原账户核对登记。');\n        else if (rejected) message(rejected, true);\n        else if (receipt) message('已查到你的投票记录，无需再次提交。');\n        else message('未能确认本次提交。请先刷新公告核对登记状态。', true);\n      }\n    } catch {\n      list.replaceChildren();\n      empty.hidden = true;\n      timestamp.textContent = '';\n      message(accepted ? '服务器已接受选票，但未能刷新公告。请稍后重试刷新。'\n        : ballot ? (rejected || '尚未确认投票结果。') + ' 请刷新公告核对登记状态。'\n        : '暂时无法核实投票公告，请稍后刷新。', true);\n    } finally {\n      busy = false;\n      refresh.disabled = false;\n      if (ballot) {\n        status.tabIndex = -1;\n        status.focus();\n      }\n    }\n  }\n  function clearDialog() {\n    pending = null;\n    byId('confirm-election').textContent = '';\n    byId('confirm-choice').textContent = '';\n    if (dialog.open) dialog.close();\n  }\n  byId('cancel-vote').addEventListener('click',clearDialog);\n  dialog.addEventListener('cancel',clearDialog);\n  confirm.addEventListener('click', () => {\n    if (busy || !pending || !dialog.open) return;\n    const payload = pending;\n    clearDialog();\n    refreshList(payload);\n  });\n  refresh.addEventListener('click', () => refreshList());\n  window.addEventListener('pagehide', () => {\n    clearDialog();\n    list.replaceChildren();\n    empty.hidden = true;\n    timestamp.textContent = '';\n    message('正在重新核对投票公告…');\n  });\n  window.addEventListener('pageshow', event => {\n    if (event.persisted) refreshList();\n  });\n  refreshList();\n})();\n",ELECTION_PAGE="<!doctype html>\n<html lang=\"zh-Hans\">\n<head>\n  <meta charset=\"utf-8\">\n  <meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n  <title>选举与公投｜喜乐便利店</title>\n  <meta name=\"description\" content=\"喜乐城选举、公投与计票公告。\">\n  <link rel=\"stylesheet\" href=\"/site-nav.css?v=7\">\n  <link rel=\"stylesheet\" href=\"/elections.css?v=m41\">\n  <script defer src=\"/assembly-notice.js?v=1\"></script>\n  <script defer src=\"/cart-badge.js?v=1\"></script>\n  <script defer src=\"/street-return.js?v=m40\"></script>\n  <script defer src=\"/referendum-admin.js?v=native-v3-owner-history-2256\"></script>\n  <script defer src=\"/elections.js?v=mixed261\"></script>\n<style id=\"xile-referendum-mobile\">\n#referendum-admin,#referendum-admin form,#referendum-admin fieldset,#referendum-admin label{min-inline-size:0;max-inline-size:100%;box-sizing:border-box}\n#referendum-admin select,#referendum-admin input,#referendum-admin textarea{inline-size:100%;min-inline-size:0;max-inline-size:100%;box-sizing:border-box}\n#referendum-admin p,#referendum-admin [role=status]{min-inline-size:0;max-inline-size:100%;white-space:normal;overflow-wrap:anywhere;word-break:normal}\n</style>\n</head>\n<body>\n<header class=\"xile-nav\">\n  <a class=\"xile-nav-brand\" href=\"/\" aria-label=\"喜乐便利店首页\"><span aria-hidden=\"true\">喜</span><b>喜乐便利店</b></a>\n  <nav aria-label=\"全站导航\">\n    <a href=\"/shop#shop\">超市</a>\n    <a href=\"/\">地图</a>\n    <a href=\"/bank\">银行</a>\n    <a href=\"/account#desk\">账户</a>\n    <a href=\"/cart\" class=\"xile-cart-nav\">购物车<span data-xile-cart-count hidden aria-hidden=\"true\"></span></a>\n    <details class=\"xile-nav-more\">\n      <summary>更多</summary>\n      <div>\n        <a href=\"/reading#reading\">店长阅读区</a>\n        <a href=\"/mailbox\">信箱</a>\n        <a href=\"/npc\">认识店员</a>\n        <a href=\"/neighbors\">认识街坊</a>\n        <a href=\"/phone\">随身手机</a>\n        <a href=\"/telecom\">证件与营业厅</a>\n        <a href=\"/city-hall\">市政厅</a><a href=\"/elections\" aria-current=\"page\">选举中心</a>\n        <a href=\"/assembly\">议会入口</a>\n        <a href=\"/services\">联邦公共服务</a>\n        <a href=\"/explore\">第一人称漫游</a>\n        <a href=\"/home\">我的家</a>\n        <a href=\"/loan\">原耽银行贷款</a>\n        <a href=\"/props\">靶场装备店</a>\n        <a href=\"/range\">星光靶场</a>\n        <a href=\"/duel\">NPC 自愿对练</a>\n        <a href=\"/zones\">分区与房价</a>\n        <a href=\"/avatar\">我的角色</a>\n        <a href=\"/archive#archive\">研究档案</a>\n        <a href=\"/credit\">原耽银行信用卡</a>\n        \n      </div>\n    </details>\n  </nav>\n</header>\n<main>\n  <header class=\"hero\">\n    <div>\n      <p class=\"rubric\"><a href=\"/city-hall\">市政厅</a>　 /　 公共事务</p>\n      <h1>选举与公投</h1>\n      \n    </div>\n    <svg viewBox=\"0 0 390 185\" aria-hidden=\"true\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.4\">\n      <defs>\n        <g id=\"pillar\">\n          <path d=\"M0 0h19v5H0z M2 5v4h15V5 M4 9v62h11V9 M8 12v56m3-56v56 M1 76v-5h17v5 M0 76h19v5H0z\"/>\n        </g>\n        <g id=\"wing\">\n          <path d=\"M0 120V66h65v54 M-4 66v-5h73v5Z M7 113V82a7 7 0 0 1 14 0v31z M26 113V82a7 7 0 0 1 14 0v31z M45 113V82a7 7 0 0 1 14 0v31z M7 85h14m5 0h14m5 0h14M0 118h65\"/>\n        </g>\n      </defs>\n      <circle cx=\"286\" cy=\"80\" r=\"61\" stroke=\"none\" fill=\"#f9cc76\"/>\n      <path d=\"M40 45h63m-18-7h27m207 23h67m-16-7h-20M30 172h350M14 178h117m103 0h61\" stroke=\"#b2c8b2\"/>\n      <g transform=\"translate(60 35)\" fill=\"#143c35\">\n        <use href=\"#wing\" x=\"0\"/><use href=\"#wing\" x=\"218\"/>\n        <path d=\"M54 120V42h176v78M46 42v-7l96-35 96 35v7z M46 35h192M69 30l73-26 73 26z M139 19a4 4 0 1 1 8 0 4 4 0 1 1-8 0 M54 46h176\" />\n        <use href=\"#pillar\" x=\"57\" y=\"46\"/><use href=\"#pillar\" x=\"87\" y=\"46\"/><use href=\"#pillar\" x=\"117\" y=\"46\"/>\n        <use href=\"#pillar\" x=\"148\" y=\"46\"/><use href=\"#pillar\" x=\"178\" y=\"46\"/><use href=\"#pillar\" x=\"208\" y=\"46\"/>\n        <path d=\"M-3 127h289v5H-3z M51 132v-5h182v5M46 132h192v5H46z\" />\n      </g>\n      <path stroke=\"#f6c879\" d=\"M202 35V7c9 1 14 6 25 3v13c-11 3-16-2-25-3\" fill=\"#f6c879\"/>\n    </svg>\n  </header>\n  <section class=\"toolbar\" aria-label=\"投票服务\">\n    <div>\n      <p id=\"election-status\" role=\"status\" aria-live=\"polite\">正在读取投票公告…</p>\n      <p id=\"election-time\"></p>\n    </div>\n    <button id=\"refresh-elections\" type=\"button\" disabled>刷新公告</button>\n  </section>\n  <noscript>请启用 JavaScript 查看服务器公告和投票状态。</noscript>\n  <div class=\"columns\">\n    <div>\n      <section id=\"election-empty\" class=\"card\" hidden>\n        <div class=\"empty-art\" aria-hidden=\"true\">\n          <svg viewBox=\"0 0 92 76\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linejoin=\"round\" stroke-linecap=\"round\">\n            <path d=\"M10 43h72v28H10z M10 43l12-15h48l12 15z M28 36h36\" fill=\"#e9efe4\"/>\n            <path d=\"M41 36L28 16 54 2l15 23-19 11Z\" fill=\"#ffd68c\"/>\n            <path d=\"M41 19l7 2 4-10M32 54h28m-22 6h16\"/>\n          </svg>\n        </div>\n        <h2>暂无选举或公投公告</h2>\n        <p>登录后可查看投票资格。</p>\n      </section>\n      <div id=\"election-list\"></div>\n    </div>\n    <aside>\n      <details id=\"referendum-admin\" class=\"card guide\" hidden>\n        <summary>发布公投</summary>\n        <form>\n          <fieldset>\n            <label>标题<input name=\"title\" maxlength=\"150\" required></label>\n            <label>选项（每行一项，2–20 项）<textarea name=\"options\" rows=\"3\" maxlength=\"2200\" required>赞成\n反对</textarea></label>\n            <label>开始时间（UTC+8）<input name=\"opens\" type=\"datetime-local\" required></label>\n            <label>截止时间（UTC+8）<input name=\"closes\" type=\"datetime-local\" required></label>\n            <p>复用所选的玩家与 NPC 名册；同场投票，分别计票并汇总。</p>\n            <button type=\"submit\" class=\"primary\">发布公投</button>\n          </fieldset>\n          <p role=\"status\" aria-live=\"polite\"></p>\n        </form>\n      </details>\n\n      <section class=\"card guide\">\n        <h2>投票须知</h2>\n        <p>按公告名册投票，每个账户限一票，不可改票。</p>\n        <p>投票时间为现实时间（UTC+8）。</p>\n        <p>混合公投只公开合计。投票截止前实时更新参与人数；截止后按投票站公布计票结果。</p>\n        <a id=\"account-link\" href=\"/account#desk\">登录账户 →</a>\n      </section>\n      <nav class=\"card other\" aria-label=\"其他公共事务\">\n        <a href=\"/assembly\"><b>议会入口 ↗</b></a>\n        \n      </nav>\n    </aside>\n  </div>\n</main>\n<dialog id=\"vote-dialog\" aria-labelledby=\"confirm-title\" aria-describedby=\"confirm-info\">\n  <h2 id=\"confirm-title\">确认投票</h2>\n  <p id=\"confirm-election\"></p>\n  <strong id=\"confirm-choice\"></strong>\n  <p id=\"confirm-info\">提交后不能改票。</p>\n  <div class=\"actions\">\n    <button id=\"cancel-vote\" type=\"button\" autofocus>返回修改</button>\n    <button id=\"confirm-vote\" type=\"button\" class=\"primary\">确认投票</button>\n  </div>\n</dialog>\n</body>\n</html>\n";
async function recoverNativeV3Dispatch(env){
 if(env.XILE_V3_ONLINE_RECOVERY_MODE!=='verified-online-outbox/1')return;
 const d=env.ELECTIONS,db=typeof d.withSession==='function'?d.withSession('first-primary'):d;
 const batch=await db.prepare(`SELECT e.id,e.opens_at,e.closes_at,i.request_digest
  FROM xile_ref_station_v3_online_release o JOIN civic_elections e ON e.id=o.election_id
  JOIN xile_c38_v3_owner_form_intent i ON i.election_id=e.id
  JOIN xile_ref_publication_seal s ON s.election_id=e.id AND s.plan_digest=o.plan_digest
  JOIN xile_ref_station_v3_owner_extension v ON v.election_id=e.id AND v.plan_digest=s.plan_digest AND v.issue_policy_digest=o.issue_digest
  JOIN xile_ref_owner_custody g ON g.election_id=e.id AND g.npc_authority_digest=i.authority_pin
  WHERE v.expires_at_utc_ms>CAST(unixepoch('subsec')*1000 AS INTEGER)
   AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id IN(e.id,i.roster_id))
   AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id IN(e.id,i.roster_id))
   AND NOT EXISTS(SELECT 1 FROM xile_ref_owner_retired r WHERE (r.target='trust-root' AND r.digest=g.trust_root) OR (r.target='approval-epoch' AND r.digest=g.approval_epoch))
   AND NOT EXISTS(SELECT 1 FROM xile_c38_v3_cutoff k WHERE k.election_id=e.id AND k.plan_digest=s.plan_digest)
  ORDER BY e.opens_at DESC LIMIT 8`).all();
 if(batch?.success!==true||!Array.isArray(batch.results))throw Error('native-online-outbox-unavailable');
 for(const row of batch.results){
  if(!row.id?.startsWith('c38-ref-')||!UID.test(row.id.slice(8))||!HEX.test(row.request_digest)||!validDate(row.opens_at)||!validDate(row.closes_at))continue;
  const workflowId=row.id+'-original-form';
  let state;try{state=(await(await env.V3_NATIVE_PUBLICATION.get(workflowId)).status())?.status;}catch{}
  if(state&&state!=='unknown')continue;
  try{await env.V3_NATIVE_PUBLICATION.create({id:workflowId,params:{id:row.id,requestDigest:row.request_digest,opensAt:row.opens_at,closesAt:row.closes_at}});}
  catch{console.warn('native-online-dispatch-unconfirmed');}
 }
}
export default {async scheduled(controller,env,ctx){ctx.waitUntil(recoverNativeV3Dispatch(env));},async fetch(req,env){const u=new URL(req.url);
if(u.origin===ORIGIN&&u.pathname==='/api/elections/v3-native'){const r=await nativeV3ElectionRequest(req,env);const h=new Headers(r.headers);h.set('X-Xile-Publication-Model',env.NATIVE_V3_FORM_MODE==='enabled'?'xile-national-station-policy-v3':'legacy');return new Response(r.body,{status:r.status,headers:h});}
if(u.origin===ORIGIN&&u.pathname==='/elections'&&['GET','HEAD'].includes(req.method))return new Response(req.method==='HEAD'?null:(env.NATIVE_V3_FORM_MODE==='enabled'?ELECTION_PAGE.replace('此表单目前仍使用旧版计票，新版 2,080 站流程尚未接通。','新场次使用 2,080 站混合计票。提交后自动核验，正式发布后才会出现在公告中。'):ELECTION_PAGE),{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
if(u.origin===ORIGIN&&['/referendum-admin.js','/elections.js'].includes(u.pathname)){
 if(!['GET','HEAD'].includes(req.method))return new Response(null,{status:405,headers:{...headers,Allow:'GET, HEAD'}});
 return new Response(req.method==='HEAD'?null:(u.pathname==='/elections.js'?ELECTION_SCRIPT:env.NATIVE_V3_FORM_MODE==='enabled'?FORM_SCRIPT.replace('此表单目前仍使用旧版计票，新版 2,080 站流程尚未接通。','新场次使用 2,080 站混合计票。请为名册核验留出准备时间，系统不会自动改期。'):FORM_SCRIPT),{headers:{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}
if(u.origin===ORIGIN&&!u.search&&[PROGRESS,ROSTERS].includes(u.pathname)){
 if(req.method!=='GET')return new Response(null,{status:405,headers:{...headers,Allow:'GET'}});
 return u.pathname===PROGRESS?dashboard(env):rosterChoices(req,env);
}
async function readOriginalV3Status(req,env){
 try{
 const id=req.headers.get('X-Xile-Native-Status');
 if(id!=='recent'&&(typeof id!=='string'||!id.startsWith('c38-ref-')||!UID.test(id.slice(8))))return err('没有可核对的新版场次。',404);
 const cookie=(req.headers.get('Cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith('__Host-xile_session='));
 if(cookie.length!==1||!/^__Host-xile_session=[A-Za-z0-9_-]{43}$/.test(cookie[0]))return err('请先登录。',401);
 const token=await sha(cookie[0].slice('__Host-xile_session='.length));
 const auth=await env.ACCOUNTS.prepare("SELECT u.id FROM users u JOIN sessions s ON s.user_id=u.id WHERE s.token_hash=? AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now') AND u.id=?").bind(token,env.OWNER_UID).first();
 if(!auth||!eq(req.headers.get('X-Xile-Civic-Session'),await sha(JSON.stringify(['civic-session-v1',env.OWNER_UID,token]))))return err('此入口仅供站长使用。',403);
 if(id==='recent'){
  const q=await env.ELECTIONS.prepare(`SELECT e.title,e.opens_at,
    EXISTS(SELECT 1 FROM xile_ref_publication_seal s WHERE s.election_id=e.id) published,
    EXISTS(SELECT 1 FROM xile_ref_station_v3_owner_extension x WHERE x.election_id=e.id) signed,
    EXISTS(SELECT 1 FROM xile_ref_publication_revoked x WHERE x.election_id=e.id) revoked
    FROM xile_c38_v3_owner_form_intent i JOIN civic_elections e ON e.id=i.election_id
    JOIN civic_publications p ON p.election_id=e.id ORDER BY p.published_at DESC,e.id DESC LIMIT 12`).all();
  if(q?.success!==true||!Array.isArray(q.results))return err('暂时无法读取提交记录。',503);
  const now=Date.now();
  return civil({submissions:q.results.map(v=>({title:v.title,opensAt:v.opens_at,
    state:v.revoked===1?'revoked':v.published===1?'published':Date.parse(v.opens_at)<=now?'expired':v.signed===1?'signed':'draft'}))});
 }
 const v=await env.ELECTIONS.prepare(`SELECT e.opens_at, e.closes_at,
   EXISTS(SELECT 1 FROM xile_ref_publication_seal p WHERE p.election_id=e.id) published,
   EXISTS(SELECT 1 FROM xile_ref_station_v3_owner_extension s WHERE s.election_id=e.id) signed
   FROM xile_c38_v3_owner_form_intent i JOIN civic_elections e ON e.id=i.election_id WHERE e.id=?`).bind(id).first();
 if(!v)return civil({id,state:'not-saved'});
 if(v.published===1)return civil({id,state:'published',opensAt:v.opens_at,closesAt:v.closes_at});
 if(Date.parse(v.opens_at)<=Date.now())return civil({id,state:'expired',opensAt:v.opens_at,closesAt:v.closes_at});
 try{
   const f=await(await env.V3_NATIVE_PUBLICATION.get(id+'-original-form')).status();
   if(['errored','terminated'].includes(f.status))return civil({id,state:'failed'});
   if(f.status!=='unknown')return civil({id,state:'queued'});
 }catch{}
 return civil({id,state:v.signed===1?'signed':'draft'});
 }catch{return err('暂时无法核对发布状态。',503);}
}
if(u.origin!==ORIGIN||u.pathname!==PATH||u.search)return err('找不到发布接口。',404);
if(req.method==='GET')return readOriginalV3Status(req,env);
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
 if(env.NATIVE_V3_FORM_MODE==='enabled'){
  if(!env.V3_NATIVE_DRAFT_HTTP?.fetch||!env.V3_NATIVE_OWNER_HTTP?.fetch||!env.V3_NATIVE_PUBLICATION?.create)return err('新版发布服务未接通，未建立公投。',503);
  const requestId=x.requestId.toLowerCase(),id='c38-ref-'+requestId,rosterId=x.rosterId??COHORT;
  const form={requestId,rosterId,title:x.title.trim().normalize('NFC'),options:x.options.map(v=>v.trim().normalize('NFC')),opensAt:x.opensAt,closesAt:x.closesAt,sessionTag:x.sessionTag};
  if(!/^c38-ref-[a-f0-9-]{36}$/.test(rosterId))return err('请选择有效名册。',409);
  // A dropped reply after a genuine seal is not a failed publication. A retry
  // must match the same owner's exact original request, never create a second poll.
  const storedRequestDigest=await sha(JSON.stringify(['xile-original-v3-form/1',row.id,form.requestId,form.title,form.options,form.opensAt,form.closesAt,form.rosterId]));
  const db=typeof env.ELECTIONS.withSession==='function'?env.ELECTIONS.withSession('first-primary'):env.ELECTIONS;
  const published=await db.prepare(`SELECT i.request_digest,
    EXISTS(SELECT 1 FROM xile_ref_station_v3_evidence p WHERE p.election_id=i.election_id AND p.plan_digest=s.plan_digest AND p.kind='partitions') npc_ready
    FROM xile_c38_v3_owner_form_intent i JOIN xile_ref_publication_seal s ON s.election_id=i.election_id
    JOIN xile_new_referendum r ON r.id=i.election_id
    WHERE i.election_id=?
    AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked q WHERE q.election_id IN(i.election_id,i.roster_id))
    AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked q WHERE q.contest_id IN(i.election_id,i.roster_id))`).bind(id).first();
  if(published){
   if(!eq(published.request_digest,storedRequestDigest))return err('该提交编号已用于另一场公投，未重复发布。',409);
   return civil({ok:true,id,published:true,replayed:true,npcPreparing:published.npc_ready!==1,npcIncluded:true,countModel:'xile-national-station-policy-v3'},200);
  }
  if(Date.parse(form.opensAt)<=Date.now())return err('请选择有效名册与未来的开始时间。',409);
  let stage='DRAFT';try{
  async function privatePost(service,path,payload){
   const h=new Headers({'Content-Type':'application/json','Origin':ORIGIN,'Cookie':req.headers.get('Cookie')??''});
   const site=req.headers.get('Sec-Fetch-Site');if(site)h.set('Sec-Fetch-Site',site);
   const r=await service.fetch(new Request(ORIGIN+path,{method:'POST',headers:h,body:JSON.stringify(payload)}));
   const d=await r.json();
   if(!r.ok)throw Error(stage==='DRAFT'?'private-draft:'+String(d?.code??'internal'):'owner-approval:'+String(d?.code??'internal'));
   return d;
  }
  const draft=await privatePost(env.V3_NATIVE_DRAFT_HTTP,'/__private/native-v3/draft',form);
  if(draft?.id!==id||!HEX.test(draft?.requestDigest??'')||draft.rosterId!==rosterId)return err('新版草案未通过核验。',503);
  stage='AUTH';
  const signed=await privatePost(env.V3_NATIVE_OWNER_HTTP,'/__private/native-v3/authority',{id,requestDigest:draft.requestDigest,sessionTag:form.sessionTag});
  if(signed?.id!==id||signed?.authorized!==true||signed?.countModel!=='xile-national-station-policy-v3')return err('新版授权未通过核验。',503);
  stage='QUEUE';
  const workflowId=id+'-original-form';
  let sent=false;
  try{await env.V3_NATIVE_PUBLICATION.create({id:workflowId,params:{id,requestDigest:draft.requestDigest,opensAt:form.opensAt,closesAt:form.closesAt}});sent=true;}
  catch(e){
   let prior;try{prior=await (await env.V3_NATIVE_PUBLICATION.get(workflowId)).status();}catch{}
   sent=!!prior?.status&&!['errored','terminated','unknown'].includes(prior.status);
   if(!sent&&signed.published!==true)throw e;
   if(prior?.status==='complete'&&prior.output?.published===true&&prior.output?.id===id)
    return civil({ok:true,id,published:true,npcIncluded:true,countModel:signed.countModel},200);
  }
  if(signed.published===true)return civil({ok:true,id,published:true,npcPreparing:true,countingDispatch:sent?'queued':'retry-needed',countModel:signed.countModel},200);
  return civil({ok:true,id,published:false,queued:true,npcIncluded:true,countModel:signed.countModel},202);
  }catch(e){
   const m=String(e?.message??'');
   const code=(m.match(/(?:private-draft|c38-v3-release-source|native-v3-release|official-custody|owner-approval):([a-z0-9-]{3,80})/i)?.[1]??(m.includes('Request')?'request-transport':m.includes('method')?'binding-method':m.includes('D1')?'database-write':'internal'));
   console.warn('native-v3-form',stage,code);
   if(stage!=='QUEUE'&&Date.now()>=Date.parse(form.opensAt))
    return civil({ok:false,error:'开始时间已到，核验未完成。本场没有发布，也没有改期。',code:'opening-window-elapsed'},409);
   return civil({ok:false,error:'新版发布未确认，请保留原表单。诊断：'+stage+'/'+code},503);
  }
 }
 const db=env.ELECTIONS,id='ref-'+x.requestId.toLowerCase(),title=x.title.trim().normalize('NFC'),options=x.options.map(v=>v.trim().normalize('NFC')),cohort=x.rosterId??COHORT;
 if(typeof cohort!=='string'||!/^c38-ref-[a-f0-9-]{36}$/.test(cohort))return err('请选择已上传的名册。',400);
 if(new Set(options).size!==options.length)return err('选项不能重复。',400);
 const q=(sql,...xs)=>db.prepare(sql).bind(...xs);
 const intent=await sha(JSON.stringify(['mixed-owner-referendum/1',id,title,options,x.opensAt,x.closesAt,cohort]));
 async function prior(){const a=await q("SELECT r.intent_digest,e.opens_at,e.closes_at FROM xile_legacy_publish_provenance r JOIN civic_publications p ON p.election_id=r.id JOIN civic_elections e ON e.id=r.id WHERE r.id=?",id).first();return a?{...a,match:a.intent_digest===intent}:null;}
 const replay=await prior();if(replay)return replay.match?civil({ok:true,id,replayed:true,opensAt:replay.opens_at,closesAt:replay.closes_at}):err('该发布编号已被另一份草案使用。',409);
 const close=Date.parse(x.closesAt);if(close<=Math.max(Date.parse(x.opensAt),Date.now()+3500))return err('截止时间已经过了，请填未来的截止时间。',409);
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
 const still=await env.ACCOUNTS.prepare("SELECT 1 AS ok FROM sessions WHERE token_hash=? AND user_id=? AND expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')").bind(tok,row.id).first();
 if(still?.ok!==1)return err('登录已过期。',401);
 const start=Math.max(Date.parse(x.opensAt),Date.now()+3500);
 if(close<=start)return err('截止时间已经过了，请填未来的截止时间。',409);
 const opens=new Date(start).toISOString(),closes=x.closesAt;
 const plan=[q("INSERT INTO civic_elections VALUES(?,?,'referendum',?,?)",id,title,opens,closes),
 ...options.map((v,i)=>q("INSERT INTO civic_options VALUES(?,?,?,?)",id,'option-'+(i+1),v,i+1)),
 q("INSERT INTO civic_roll SELECT ?,user_id FROM civic_roll WHERE election_id=?",id,cohort),
 q("INSERT INTO civic_publications(election_id) VALUES(?)",id),
 q("INSERT INTO xile_legacy_publish_provenance VALUES(?,?,?,strftime('%Y-%m-%dT%H:%M:%fZ','now'))",id,cohort,intent),
 q("INSERT INTO xile_mixed_ref_binding(election_id,roster_id,roster_manifest,authority_pin,registered_npc,total_parts,seed,model,policy_json) VALUES(?,?,?,?,?,?,?,?,?)",id,cohort,b.manifest,b.manifest_digest,b.registered,b.part_count,seed,'xile-mixed-issue-model/2',model),
 q("INSERT INTO xile_mixed_ref_parts(election_id,part,registered,roll_root) SELECT ?,part,registered,roll_root FROM xile_ref_national_roll_parts WHERE election_id=?",id,cohort),
 q("INSERT INTO xile_mixed_station_mode VALUES(?,'frozen-station-v1')",id)];
 try{const res=await db.batch(plan);if(!res.every(z=>z.success))throw Error('write');}
 catch{const old=await prior();if(!old?.match)return err('本次未确认发布，输入已保留，请重试。',503);}
 const saved=await prior();if(!saved?.match)return err('本次未确认发布，输入已保留。',503);

 if(env.POLL_COUNT)await Promise.allSettled([
  env.POLL_COUNT.create({id:id+'-prepare-live',params:{id,mode:'prepare-live'}}),
  env.POLL_COUNT.create({id:id+'-after-close',params:{id,mode:'count-and-publish'}})
 ]);

 return civil({ok:true,id,replayed:false,opensAt:saved.opens_at,closesAt:saved.closes_at,rosterSource:cohort,npcIncluded:true,npcRegistered:b.registered,countModel:"frozen-station-v1"},201);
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
  try{await this.env.POLL_COUNT.create({id:LIVE+'-after-close',params:{id:LIVE}});}catch{/* production scheduler is backup */}
  return r;
 }
}
