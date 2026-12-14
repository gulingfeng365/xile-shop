const pg="<!doctype html><html lang=\"zh-CN\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>非正式公投测试｜喜乐.shop</title><style nonce=\"__N__\">body{font:16px/1.55 system-ui,sans-serif;max-width:42rem;padding:18px;margin:auto;color:#142827}section{padding:15px;border:1px solid #aac2bd;border-radius:12px;margin:16px 0}button{font:inherit;padding:12px 24px;margin:3px}a{color:#00665d}small{display:block}</style><main><p>喜乐.shop · <strong>游戏内非正式技术测试</strong></p><h1>是否同意由联邦预算为战战支付餐费？</h1><p>北京时间 17:37:25 至 17:52:25。测试不产生正式选务结果，也不执行餐费政策。</p><section><h2>玩家投票</h2><p id=\"phase\">正在读取官网状态…</p><p id=\"human\" aria-live=\"polite\"></p><button data-option=\"yes\" disabled>赞成</button><button data-option=\"no\" disabled>反对</button><p id=\"hint\" aria-live=\"polite\"></p><a href=\"/account#desk\">登录游戏</a>　<a href=\"/elections\">选举与公投列表</a></section><section><h2>NPC 模拟计票</h2><p>复用 17:22 历史名册的 500 份分片、19,176,433 个登记名额；未重新生成人口或名册。</p><p><strong>赞成 6,233,084 · 反对 6,234,170</strong><br>模拟投票 12,467,254，未投 6,709,179。</p><small>历史名册测试场；每名登记 NPC 生成一次可复算的模拟投票，设定投票概率 65%，投票者赞成与反对各 50%。这是中性流程测试，不估计政策偏好。 模拟票不计入玩家选票，不写入正式选务记录。</small></section></main><script nonce=\"__N__\">const id=\"sim-warmeal-20261214-1737\";const q=x=>document.getElementById(x);let poll=null,tag=null,busy=false,request=null;const num=n=>Number(n).toLocaleString('zh-CN');\nfunction toggle(){for(const x of document.querySelectorAll('[data-option]'))x.disabled=busy||!poll||poll.stage!=='open'||!poll.eligible||poll.hasVoted||!tag;}\nasync function load(){try{const r=await fetch('/api/elections',{credentials:'same-origin',cache:'no-store'});if(!r.ok)throw Error();const j=await r.json();poll=j.elections?.find(x=>x.id===id);tag=j.authenticated?j.voterTag:null;if(!poll)throw Error();q('phase').textContent=poll.stage==='open'?'投票进行中':poll.stage==='scheduled'?'尚未开票':'投票已结束';q('human').textContent='本场玩家已投 '+num(poll.cast)+' 票'+(poll.options?.every(x=>Number.isInteger(x.votes))?'：'+poll.options.map(x=>x.label+' '+num(x.votes)).join('，'):'。截止后显示各选项票数。');const hint=poll.hasVoted?'你已投票。':!j.authenticated?'请先登录游戏账户。':!poll.eligible?'该账户没有本次测试的投票资格。':'';q('hint').textContent=hint;}catch{q('phase').textContent='暂不能读取玩家投票状态';}finally{toggle();}}\nfor(const x of document.querySelectorAll('[data-option]'))x.addEventListener('click',async()=>{if(busy||!poll?.eligible||poll.hasVoted||poll.stage!=='open'||!tag)return;const optionId=x.dataset.option;if(request&&request.optionId!==optionId){q('hint').textContent='上次提交尚未核实，请重试同一选项。';return;}request??={optionId,requestId:crypto.randomUUID()};busy=true;toggle();try{const r=await fetch('/api/elections',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({electionId:id,...request,voterTag:tag})});const d=await r.json();if(!r.ok||!d.ok){if(r.status<500)request=null;q('hint').textContent=typeof d.error==='string'?d.error:'未确认投票。';return;}request=null;await load();q('hint').textContent='玩家选票已接收。';}catch{q('hint').textContent='未确认提交，请重试同一选项。';}finally{busy=false;toggle();}});load();setInterval(()=>{if(!busy)load();},8000);</script></html>",data={"scope":"independent-game-technical-test","historicalRosterReused":true,"formalSignaturesRequired":false,"playerPoll":"sim-warmeal-20261214-1737","opensAt":"2026-12-14T09:37:25.000Z","closesAt":"2026-12-14T09:52:25.000Z","registeredNpc":19176433,"simulation":{"eligible":19176433,"cnt":12467254,"yes":6233084,"no":6234170,"abstained":6709179,"parts":500,"seed":"3b82451f01288fd0d7e67bf9520a6af791d42a212283e892fba91f6930adaf10","scenario":"历史名册测试场；每名登记 NPC 生成一次可复算的模拟投票，设定投票概率 65%，投票者赞成与反对各 50%。这是中性流程测试，不估计政策偏好。"}};export default {async fetch(r,env){const u=new URL(r.url);if(u.hostname!=='xn--fjqs1p.shop'||!['/test-referendum','/test-referendum.json'].includes(u.pathname))return new Response(null,{status:404});if(r.method!=='GET'&&r.method!=='HEAD')return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});const h={'Cache-Control':'private,no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex'};const row=await env.TEST_DB.prepare("SELECT r.id,r.source_id,r.registered_npc,r.simulation,e.title,e.opens_at,e.closes_at FROM xile_test_referendum_slots s JOIN xile_test_referendum_registry r ON r.id=s.poll_id JOIN civic_elections e ON e.id=r.id WHERE s.slot='current'").first();if(!row||!/^sim-[a-z0-9-]{8,60}$/.test(row.id))return new Response(null,{status:503,headers:h});const current={...data,playerPoll:row.id,historicalSource:row.source_id,proposal:row.title.replace(/^【非正式模拟】/,''),opensAt:row.opens_at,closesAt:row.closes_at,registeredNpc:row.registered_npc,simulation:JSON.parse(row.simulation)};if(u.pathname.endsWith('.json'))return r.method==='HEAD'?new Response(null,{headers:h}):Response.json(current,{headers:h});const n=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');return new Response(r.method==='HEAD'?null:render(current).replaceAll('__N__',n),{headers:{...h,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none';base-uri 'none';frame-ancestors 'none';connect-src 'self';script-src 'nonce-"+n+"';style-src 'nonce-"+n+"'"}});}};

const BASE_ID=data.playerPoll,fmtNum=n=>n.toLocaleString('zh-CN'),esc=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const time=s=>new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(new Date(s));
function render(p){
 const old=data.simulation,x=p.simulation;
 if(p.playerPoll===BASE_ID)return pg;
 let out=pg.replaceAll(BASE_ID,p.playerPoll).replace('<h1>是否同意由联邦预算为战战支付餐费？</h1>','<h1>'+esc(p.proposal)+'</h1>')
  .replace('北京时间 17:37:25 至 17:52:25','北京时间 '+time(p.opensAt)+' 至 '+time(p.closesAt))
  .replace('复用 17:22 历史名册的 500 份分片、'+fmtNum(old.eligible)+' 个登记名额','复用历史名册的 '+x.parts+' 份分片、'+fmtNum(x.eligible)+' 个登记名额');
 for(const [a,b] of [['赞成 '+fmtNum(old.yes),'赞成 '+fmtNum(x.yes)],['反对 '+fmtNum(old.no),'反对 '+fmtNum(x.no)],['模拟投票 '+fmtNum(old.cnt),'模拟投票 '+fmtNum(x.cnt)],['未投 '+fmtNum(old.abstained),'未投 '+fmtNum(x.abstained)]]) out=out.replace(a,b);
 return out.replace(old.scenario,esc(x.scenario));
}

import {WorkflowEntrypoint} from 'cloudflare:workers';
function need(x,msg){if(!x)throw Error(msg);}
const SCOPE='independent-game-technical-test';
function simulation(rows,seed){
 let cnt=0,yes=0,no=0,eligible=0;
 for(const row of rows){eligible+=row.registered;let k=(parseInt(seed.slice(0,8),16)^Math.imul(row.part+1,0x9e3779b9))|0;
 const rand=()=>{k^=k<<13;k^=k>>>17;k^=k<<5;return k>>>0;};
 for(let i=0;i<row.registered;i++)if(rand()<2791728742){cnt++;if(rand()<2147483648)yes++;else no++;}}
 return {eligible,cnt,yes,no,abstained:eligible-cnt,parts:rows.length,seed,scenario:"历史名册技术测试。假定每人 65% 概率投票，投票者赞成或反对各 50%；不是正式选票或政策偏好预测。"};
}
// Private Cloudflare workflow control plane only. The public fetch handler
// remains read-only. Router override changes only the test-slot pointer.
export class OwnerHistoricalTestPublication extends WorkflowEntrypoint {
 async run(event,step){
  const p=event.payload,id=p?.testId,source=p?.sourceId;
  need(p?.mode===SCOPE&&/^sim-[a-z0-9-]{8,60}$/.test(id||"")&&/^c38-ref-[a-f0-9-]{36}$/.test(source||"")&&
   typeof p?.replaceCurrent==="boolean"&&Number.isInteger(p?.durationMinutes)&&p.durationMinutes>=5&&p.durationMinutes<=180,"invalid scoped test request");
  const e=this.env.TEST_DB,a=this.env.TEST_ACCOUNTS;
  const sampled=await step.do('Reuse actual historical registered NPC shard totals',async()=>{
   const t=await e.prepare("SELECT c.title,n.manifest FROM civic_elections c JOIN xile_ref_national_packages n ON n.election_id=c.id WHERE c.id=? AND c.kind='referendum'").bind(source).first();
   need(t?.title&&/^[a-f0-9]{64}$/.test(t.manifest),"historical NPC package missing");
   const d=(await e.prepare("SELECT part,registered,person_count FROM xile_ref_national_roll_parts WHERE election_id=? ORDER BY part LIMIT 2001").bind(source).all()).results;
   need(d.length>0&&d.length<=2000&&d.every((x,i)=>x.part===i&&Number.isSafeInteger(x.registered)&&x.registered>=0&&x.registered<=x.person_count)&&
    d.reduce((n,x)=>n+x.registered,0)<=25000000,"unusable historical shards");
   return {title:t.title.slice(0,142),sim:simulation(d,t.manifest)};
  });
  return await step.do('Force publish in the test namespace only',async()=>{
   const existing=await e.prepare("SELECT r.id,r.source_id,p.published_at,e.opens_at,e.closes_at FROM xile_test_referendum_registry r JOIN civic_publications p ON p.election_id=r.id JOIN civic_elections e ON e.id=r.id WHERE r.id=?").bind(id).first();
   if(existing){need(existing.source_id===source,"test ID belongs to different source");return existing;}
   const accounts=(await a.prepare("SELECT id FROM users ORDER BY id LIMIT 1001").all()).results;
   need(accounts.length>0&&accounts.length<=1000&&accounts.every(x=>/^[a-f0-9-]{36}$/.test(x.id)),"invalid test player basis");
   const start=Math.ceil((Date.now()+30000)/5000)*5000,opens=new Date(start).toISOString(),closes=new Date(start+p.durationMinutes*60000).toISOString();
   const st=[e.prepare("INSERT INTO civic_elections VALUES(?,?,'referendum',?,?)").bind(id,"【非正式模拟】"+sampled.title,opens,closes),
    e.prepare("INSERT INTO civic_options VALUES(?,'yes','赞成',1),(?,'no','反对',2)").bind(id,id),
    e.prepare("INSERT INTO civic_roll SELECT ?,value FROM json_each(?)").bind(id,JSON.stringify(accounts.map(x=>x.id))),
    e.prepare("INSERT INTO civic_publications(election_id) VALUES(?)").bind(id),
    e.prepare("INSERT INTO xile_test_referendum_registry VALUES(?,?,?,?,?,strftime('%Y-%m-%dT%H:%M:%fZ','now'))").bind(id,source,sampled.sim.seed,sampled.sim.eligible,JSON.stringify(sampled.sim))];
   if(p.replaceCurrent)st.push(e.prepare("INSERT INTO xile_test_referendum_slots VALUES('current',?,strftime('%Y-%m-%dT%H:%M:%fZ','now')) ON CONFLICT(slot) DO UPDATE SET poll_id=excluded.poll_id,switched_at=excluded.switched_at").bind(id));
   const result=await e.batch(st);need(result.length===st.length&&result.every(x=>x.success),"failed to publish test");
   const checked=await e.prepare("SELECT id FROM xile_test_referendum_registry WHERE id=?").bind(id).first();need(checked?.id===id,"test publish readback failed");
   return {id,scope:SCOPE,published:true,opensAt:opens,closesAt:closes,reusedHistoricalSource:source,testSlotReplaced:p.replaceCurrent};
  });
 }
}
