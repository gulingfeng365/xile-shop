import {WorkerEntrypoint} from 'cloudflare:workers';

const ORIGIN='https://xn--fjqs1p.shop', clock="CAST(unixepoch('subsec')*1000 AS INTEGER)";
const allowedGroups={referendum:['option'],parliament:['party','independent'],presidential:['candidate']};
const ID=/^story-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const simpleId=/^q[1-9][0-9]?$/;
const utf=new TextEncoder(), nowStmt='SELECT '+clock+' AS now';
const int=(v,min=0,max=100000000)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const exact=(o,ks)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const safe=(x,max)=>typeof x==='string'&&[...x].length<=max&&x.trim().length>0&&!/[\p{Cc}\p{Cf}\p{Cs}]/u.test(x);
const createdHeaders={'Cache-Control':'private,no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie'};
const json=(x,status=200)=>Response.json(x,{status,headers:createdHeaders});
const fail=(code,status)=>json({ok:false,code},status);
const dbOf=e=>e.WORLD.withSession?.('first-primary')??e.WORLD;
const sha=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',utf.encode(v))),b=>b.toString(16).padStart(2,'0')).join('');
function parseOptions(kind,v){
 if(typeof kind!=='string'||!Object.hasOwn(allowedGroups,kind)||!Array.isArray(v)||v.length<2||v.length>30)return null;
 const ids=new Set(),labels=new Set(), q=[];
 for(const x of v){
  if(!exact(x,['id','label','group'])||typeof x.id!=='string'||!simpleId.test(x.id)||ids.has(x.id)||
   !safe(x.label,100)||!allowedGroups[kind].includes(x.group))return null;
  const name=x.label.trim().normalize('NFC');if(labels.has(name))return null;
  ids.add(x.id);labels.add(name);q.push({id:x.id,label:name,group:x.group});
 }
 return q;
}
function parseTargets(data,options){
 if(!exact(data,['electorate','blank','invalid','votes'])||!int(data.electorate,1)||!int(data.blank)||!int(data.invalid)||!exact(data.votes,options.map(x=>x.id)))return null;
 const votes={},valid=options.reduce((count,x)=>{const v=data.votes[x.id];if(!int(v))return NaN;votes[x.id]=v;return count+v;},0);
 const participants=valid+data.blank+data.invalid;
 if(!int(valid)||!int(participants,0,data.electorate))return null;
 return {electorate:data.electorate,blank:data.blank,invalid:data.invalid,votes,valid,participants};
}
async function isOwner(req,env){
 const values=(req.headers.get('Cookie')??'').split(';').map(x=>x.trim()).filter(x=>x.startsWith('__Host-xile_session='));
 if(values.length!==1||!/^__Host-xile_session=[a-zA-Z0-9_-]{43}$/.test(values[0])||typeof env.OWNER_UID!=='string')return false;
 const hash=await sha(values[0].slice('__Host-xile_session='.length));
 const db=env.ACCOUNTS.withSession?.('first-primary')??env.ACCOUNTS;
 const x=await db.prepare("SELECT 1 AS ok FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND u.id=? AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')").bind(hash,env.OWNER_UID).first();
 return x?.ok===1;
}
async function readSmall(req){
 if(!/^application\/json(?:;|$)/i.test(req.headers.get('Content-Type')??'')||!req.body)return null;
 const rd=req.body.getReader(), dec=new TextDecoder('utf-8',{fatal:true});let n=0,out='';
 try{for(;;){const x=await rd.read();if(x.done)break;n+=x.value.byteLength;if(n>22000){void rd.cancel().catch(()=>{});return null;}out+=dec.decode(x.value,{stream:true});}
 return JSON.parse(out+dec.decode());}catch{return null;}finally{rd.releaseLock();}
}
const latest="SELECT s.*,(SELECT k.game_election_id FROM xile_game_official_result_link k WHERE k.setting_id=s.id) official_id,r.revision,r.operation_id,r.electorate,r.blank,r.invalid,r.targets_json,("+clock+">=s.closes_ms) is_closed,EXISTS(SELECT 1 FROM xile_scripted_contest_archive a WHERE a.contest_id=s.id) archived FROM xile_scripted_contest s JOIN xile_scripted_contest_revision r ON r.contest_id=s.id AND r.revision=(SELECT max(q.revision) FROM xile_scripted_contest_revision q WHERE q.contest_id=s.id)";
const readContest=(db,id)=>db.prepare(latest+" WHERE s.id=?").bind(id).first();
const insertRevision="INSERT INTO xile_scripted_contest_revision(contest_id,revision,operation_id,electorate,blank,invalid,targets_json,saved_ms) VALUES(?,?,?,?,?,?,?,"+clock+")";
const targetFields=(p)=>[p.electorate,p.blank,p.invalid,JSON.stringify(p.votes)];
const matched=(row,targets)=>row&&row.electorate===targets.electorate&&row.blank===targets.blank&&row.invalid===targets.invalid&&row.targets_json===JSON.stringify(targets.votes);
function publicContest(row,now){
 const opts=JSON.parse(row.options_json),stage=now<row.opens_ms?'scheduled':now>=row.closes_ms?'closed':'open';
 const fixed={id:row.id,kind:row.kind,title:row.title,opensMs:row.opens_ms,closesMs:row.closes_ms,stage,options:opts,source:'scripted-fiction-only'};
 if(stage!=='closed')return fixed;
 const count=parseTargets({electorate:row.electorate,blank:row.blank,invalid:row.invalid,votes:JSON.parse(row.targets_json)},opts);
 if(!count)throw Error('story result integrity');
 return {...fixed,result:{electorate:count.electorate,blank:count.blank,invalid:count.invalid,valid:count.valid,participants:count.participants,
  options:opts.map(o=>({...o,votes:count.votes[o.id],share:count.valid?count.votes[o.id]/count.valid:null})),turnout:count.participants/count.electorate}};
}
async function publicApi(req,env){
 if(req.method!=='GET')return fail('method',405);
 const db=dbOf(env);
 // Before closing, production selects no target fields from the private table.
 const rows=await db.prepare("WITH time AS ("+nowStmt+") SELECT s.id,s.kind,s.title,s.opens_ms,s.closes_ms,s.options_json,time.now,CASE WHEN time.now>=s.closes_ms THEN r.electorate END electorate,CASE WHEN time.now>=s.closes_ms THEN r.blank END blank,CASE WHEN time.now>=s.closes_ms THEN r.invalid END invalid,CASE WHEN time.now>=s.closes_ms THEN r.targets_json END targets_json FROM xile_scripted_contest s JOIN xile_scripted_contest_revision r ON r.contest_id=s.id AND r.revision=(SELECT max(q.revision) FROM xile_scripted_contest_revision q WHERE q.contest_id=s.id) CROSS JOIN time WHERE NOT EXISTS(SELECT 1 FROM xile_scripted_contest_archive a WHERE a.contest_id=s.id) ORDER BY s.opens_ms DESC LIMIT 40").all();
 if(!rows.success)throw Error('could not load story list');
 return json({ok:true,source:'scripted-fiction-only',contests:rows.results.map(r=>publicContest(r,r.now))});
}
async function adminApi(req,env){
 if(!await isOwner(req,env))return fail('owner-only',403);
 const db=dbOf(env);
 if(req.method==='GET'){
  const [r,n,available]=await Promise.all([db.prepare(latest+" WHERE s.owner_uid=? ORDER BY s.opens_ms DESC LIMIT 50").bind(env.OWNER_UID).all(),db.prepare(nowStmt).first(),upcomingNative(env)]);
  if(!r.success||!int(n?.now,1,Number.MAX_SAFE_INTEGER))throw Error('story list');
  return json({ok:true,now:n.now,available,contests:r.results.map(x=>({
   id:x.id,title:x.title,kind:x.kind,opensMs:x.opens_ms,closesMs:x.closes_ms,options:JSON.parse(x.options_json),
   revision:x.revision,officialId:x.official_id??null,archived:!!x.archived,locked:!!x.is_closed,targets:{electorate:x.electorate,blank:x.blank,invalid:x.invalid,votes:JSON.parse(x.targets_json)}
  }))});
 }
 if(req.method!=='POST')return fail('method',405);
 if(req.headers.get('Origin')!==ORIGIN||['cross-site','same-site'].includes(req.headers.get('Sec-Fetch-Site')))return fail('origin',403);
 const x=await readSmall(req);if(!x||typeof x.action!=='string')return fail('invalid-input',400);
 if(x.action==='create'){
  if(!exact(x,['action','operation','nativeId','title','kind','opensMs','closesMs','options','targets'])||typeof x.operation!=='string'||!UUID.test(x.operation)||
     !safe(x.title,150)||!int(x.opensMs,1,Number.MAX_SAFE_INTEGER)||!int(x.closesMs,x.opensMs+1,Number.MAX_SAFE_INTEGER))return fail('invalid-input',400);
  const options=parseOptions(x.kind,x.options),targets=options&&parseTargets(x.targets,options);if(!targets)return fail('invalid-targets',400);
  const native=x.nativeId!==null?await readNative(env,x.nativeId):null;
  if(x.nativeId!==null&&(!native||x.kind!=='referendum'||native.row.opens_ms<=Date.now()||native.row.opens_ms!==x.opensMs||native.row.closes_ms!==x.closesMs||native.row.title.normalize('NFC')!==x.title.trim().normalize('NFC')||!sameOptions(options,native.opts)))return fail('official-source-unavailable',409);
  if(x.nativeId===null&&x.kind==='referendum')return fail('official-source-required',400);
  const id='story-'+x.operation,title=x.title.trim().normalize('NFC'),optionText=JSON.stringify(options);
  let old=await readContest(db,id);
  const replay=old=>old.owner_uid===env.OWNER_UID&&old.title===title&&old.kind===x.kind&&old.opens_ms===x.opensMs&&old.closes_ms===x.closesMs&&old.options_json===optionText&&(old.official_id??null)===x.nativeId&&old.revision===1&&matched(old,targets);
  if(old)return replay(old)?json({ok:true,id,replay:true}):fail('conflict',409);
  if(!await isOwner(req,env))return fail('owner-only',403);
  try{
   const r=await db.batch([db.prepare("INSERT INTO xile_scripted_contest VALUES(?,?,?,?,?,?,?,"+clock+")").bind(id,env.OWNER_UID,x.kind,title,x.opensMs,x.closesMs,optionText),
     db.prepare(insertRevision).bind(id,1,x.operation,...targetFields(targets)),...(native?[db.prepare('INSERT INTO xile_game_official_result_link VALUES(?,?,?,?,?,'+clock+')').bind(native.row.id,native.row.plan_digest,id,native.row.opens_ms,native.row.closes_ms)]:[])]);
   if(!r.every(s=>s.success))throw Error('create');
   return json({ok:true,id,revision:1},201);
  }catch{old=await readContest(db,id);return old&&replay(old)?json({ok:true,id,replay:true}):fail('closed-or-conflict',409);}
 }
 if(typeof x.id!=='string'||!ID.test(x.id))return fail('invalid-input',400);
 let row=await readContest(db,x.id);if(!row||row.owner_uid!==env.OWNER_UID)return fail('not-found',404);
 if(x.action==='archive'){
  if(row.official_id)return fail('cancel-official-event-instead',409);
  if(!exact(x,['action','id']))return fail('invalid-input',400);
  if(row.archived)return json({ok:true,status:'archived',replay:true});
  if(!await isOwner(req,env))return fail('owner-only',403);
  try{await db.prepare("INSERT INTO xile_scripted_contest_archive VALUES(?,?,"+clock+")").bind(row.id,env.OWNER_UID).run();}
  catch{row=await readContest(db,x.id);if(!row?.archived)throw Error('archive');}
  return json({ok:true,status:'archived'});
 }
 if(x.action!=='revise'||!exact(x,['action','id','operation','expectedRevision','targets'])||!int(x.expectedRevision,1,100000000)||typeof x.operation!=='string'||!UUID.test(x.operation))return fail('invalid-input',400);
 const targets=parseTargets(x.targets,JSON.parse(row.options_json));if(!targets)return fail('invalid-targets',400);
 const replay=async()=>{const v=await db.prepare("SELECT * FROM xile_scripted_contest_revision WHERE contest_id=? AND operation_id=?").bind(row.id,x.operation).first();return v?matched(v,targets)&&v.revision===x.expectedRevision+1:undefined;};
 const previous=await replay();if(previous!==undefined)return previous?json({ok:true,id:row.id,replay:true}):fail('conflict',409);
 if(row.archived||row.is_closed||row.revision!==x.expectedRevision)return fail('closed-or-conflict',409);
 if(!await isOwner(req,env))return fail('owner-only',403);
 try{await db.prepare(insertRevision).bind(row.id,row.revision+1,x.operation,...targetFields(targets)).run();}
 catch{return await replay()===true?json({ok:true,id:row.id,replay:true}):fail('closed-or-conflict',409);}
 return json({ok:true,id:row.id,revision:row.revision+1});
}

const HTML_ASSETS={"/election-scenarios":"<!doctype html><html lang=\"zh-Hans\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>剧情选举与公投｜喜乐世界</title><link rel=\"stylesheet\" href=\"/election-scenarios/style.css\"><script src=\"/election-scenarios/public.js\" defer></script></head><body><main><header><h1>剧情选举与公投</h1><p>这些场次的结果由剧情规则裁定，与实票计票分开。</p><a href=\"/elections\">返回实票公投</a> · <a href=\"/assembly\">返回议会</a></header><p id=\"status\" role=\"status\"></p><div id=\"cards\"></div></main></body></html>","/election-scenarios/admin":"<!doctype html><html lang=\"zh-Hans\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>结果核定配置｜站长后台</title><link rel=\"stylesheet\" href=\"/election-scenarios/style.css\"><script src=\"/election-scenarios/admin.js?v=2\" defer></script></head><body><main><header><h1>正式选举与公投 · 结果核定</h1><p>仅超级管理员可见。默认实票计票；开启某场次的结果核定后，使用你的设定作为该场最终公布结果。实投记录不改。</p><a href=\"/election-scenarios\">看公开结果</a></header><section class=\"card\"><h2 id=\"title\">配置公布结果</h2><form id=\"form\"><label>关联已发布、尚未开票的正式公投<select name=\"native\"><option value=\"\">无关联：只保存议会／总统候选配置</option></select></label><div class=\"grid\"><label>类型<select name=\"kind\"><option value=\"referendum\">公投</option><option value=\"parliament\">议会选举</option><option value=\"presidential\">总统选举</option></select></label><label>场次标题<input name=\"name\" maxlength=\"150\" required></label><label>开始（UTC+8）<input type=\"datetime-local\" name=\"opens\" required></label><label>截止（UTC+8）<input type=\"datetime-local\" name=\"closes\" required></label><label>合格人数<input type=\"number\" min=\"1\" max=\"100000000\" value=\"10000\" name=\"electorate\" required></label><label>空白票<input type=\"number\" min=\"0\" value=\"0\" name=\"blank\" required></label><label>无效票<input type=\"number\" min=\"0\" value=\"0\" name=\"invalid\" required></label></div><p class=\"muted\">直接填写票数，或先按比例换成整数票数。已有场次只允许在关票前修改目标值。</p><div class=\"grid\"><label>目标投票率 %<input id=\"target-turnout\" type=\"text\" inputmode=\"decimal\" placeholder=\"如 38.50\"></label><label>各项得票率 %（按下方顺序）<input id=\"target-shares\" type=\"text\" placeholder=\"如 49.25, 50.75\"></label></div><button type=\"button\" id=\"apply-percent\" class=\"alt\">换算成目标票数</button><div id=\"rows\"></div><button type=\"button\" id=\"add\" class=\"alt\">加候选项</button><output id=\"calc\" aria-live=\"polite\"></output><button type=\"submit\" id=\"submit\">保存核定设置</button><button type=\"button\" id=\"clear\" class=\"alt\">清空／新建</button><p id=\"status\" role=\"status\"></p></form></section><section class=\"card\"><h2>已设定的场次</h2><div id=\"cards\"></div></section></main></body></html>","/election-scenarios/public.js":"const q=id=>document.getElementById(id),e=(tag,str)=>{const x=document.createElement(tag);if(str!==undefined)x.textContent=str;return x;};\nconst pct=v=>v===null?'无有效票':(v*100).toFixed(2)+'%';\nconst number=n=>n.toLocaleString('zh-CN');\nconst moment=ms=>new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',dateStyle:'short',timeStyle:'short',hourCycle:'h23'}).format(new Date(ms));\nconst groups={party:'政党名单',independent:'独立候选人',candidate:'候选人',option:'选项'};\nconst kindLabel={referendum:'公投',parliament:'议会选举',presidential:'总统选举'};\n(async()=>{try{\n const r=await fetch('/election-scenarios/api',{cache:'no-store',credentials:'omit'}),a=await r.json();\n if(!r.ok||!Array.isArray(a.contests))throw Error();\n q('status').textContent=a.contests.length?'':'暂无剧情场公告。';\n for(const c of a.contests){\n  const article=e('article');article.className='card';\n  const badge=e('span','剧情裁定');badge.className='badge';article.append(badge,e('h2',c.title),e('p',kindLabel[c.kind]+' · '+moment(c.opensMs)+' 至 '+moment(c.closesMs)+'（UTC+8）'));\n  if(c.stage!=='closed'){article.append(e('p',c.stage==='open'?'剧情进行中，关票后才公布结果。':'尚未开始。'));const ul=e('ul');for(const x of c.options)ul.append(e('li',x.label));article.append(ul);}\n  else{\n   const n=c.result;article.append(e('p','按剧情裁定：共 '+number(n.participants)+' 票，投票率 '+pct(n.turnout)+'；有效票 '+number(n.valid)+'。'));\n   for(const g of Object.keys(groups)){const entries=n.options.filter(x=>x.group===g);if(!entries.length)continue;article.append(e('h3',groups[g]));\n    for(const x of entries){const row=e('div');row.className='choice';const progress=e('progress');progress.max=1;progress.value=x.share??0;progress.setAttribute('aria-label',x.label+'得票率');\n     row.append(e('span',x.label),e('span',number(x.votes)+' 票 · '+pct(x.share)),progress);article.append(row);}\n   }\n  }\n  q('cards').append(article);\n }\n}catch{q('status').textContent='暂时无法读取剧情场。';}})();","/election-scenarios/admin.js":"function percentPoints(input){\n const t=String(input).trim().match(/^(\\d{1,3})(?:\\.(\\d{1,2}))?$/);\n if(!t)return null;\n const n=Number(t[1])*100+Number((t[2]??'').padEnd(2,'0'));\n return n<=10000?n:null;\n}\nfunction allocateTargets(eligible,blank,invalid,turnout,shares){\n if(!Number.isSafeInteger(eligible)||eligible<1||eligible>100000000||\n  ![blank,invalid].every(v=>Number.isSafeInteger(v)&&v>=0&&v<=eligible)||\n  !Number.isInteger(turnout)||turnout<0||turnout>10000||!Array.isArray(shares)||shares.length<2||\n  !shares.every(v=>Number.isInteger(v)&&v>=0&&v<=10000)||shares.reduce((a,b)=>a+b,0)!==10000)return null;\n const participants=Math.floor((eligible*turnout+5000)/10000), valid=participants-blank-invalid;if(valid<0)return null;\n const parts=shares.map((v,i)=>({i,n:Math.floor(valid*v/10000),r:(valid*v)%10000}));\n const missing=valid-parts.reduce((a,b)=>a+b.n,0);\n for(const p of [...parts].sort((a,b)=>b.r-a.r||a.i-b.i).slice(0,missing))p.n++;\n return parts.map(p=>p.n);\n}\n\nconst q=id=>document.getElementById(id),e=(tag,str)=>{const x=document.createElement(tag);if(str!==undefined)x.textContent=str;return x;};\nconst pct=v=>v===null?'无有效票':(v*100).toFixed(2)+'%';\nconst number=n=>n.toLocaleString('zh-CN');\nconst moment=ms=>new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',dateStyle:'short',timeStyle:'short',hourCycle:'h23'}).format(new Date(ms));\nconst groups={party:'政党名单',independent:'独立候选人',candidate:'候选人',option:'选项'};\nconst kindLabel={referendum:'公投',parliament:'议会选举',presidential:'总统选举'};\nconst f=q('form'),roll=f.elements.electorate,blank=f.elements.blank,invalid=f.elements.invalid;\nlet editing=null,request=null,available=new Map();\nconst groupKinds={referendum:['option'],parliament:['party','independent'],presidential:['candidate']};\nconst dt=ms=>new Date(ms+8*36e5).toISOString().slice(0,16);\nconst parse=s=>Date.parse((s??'')+':00+08:00');\nconst rowNodes=()=>[...q('rows').querySelectorAll('.row')];\nconst createRow=(v={},canEdit=true)=>{\n const r=e('div');r.className='row';const select=e('select'),label=e('input'), votes=e('input'),del=e('button','移除');\n for(const g of groupKinds[f.elements.kind.value]){const o=e('option',groups[g]);o.value=g;select.append(o);}\n select.value=v.group??select.options[0].value;\n select.setAttribute('aria-label','候选项类别');select.disabled=!canEdit;\n label.type='text';label.required=true;label.maxLength=100;label.value=v.label??'';label.placeholder='候选人、政党或选项';label.disabled=!canEdit;label.setAttribute('aria-label','名称');\n votes.type='number';votes.min=0;votes.max=100000000;votes.value=v.votes??0;votes.required=true;votes.setAttribute('aria-label','目标票数');\n del.type='button';del.className='alt';del.disabled=!canEdit;del.addEventListener('click',()=>{if(rowNodes().length>2){r.remove();preview();}});\n r.dataset.choice=v.id??'';r.append(select,label,votes,del);q('rows').append(r);\n};\nconst values=()=>rowNodes().map((r,i)=>({id:r.dataset.choice||'q'+(i+1),label:r.children[1].value,group:r.children[0].value,votes:Number(r.children[2].value)}));\nfunction preview(){\n const items=values(),valid=items.reduce((n,x)=>n+x.votes,0),part=valid+Number(blank.value)+Number(invalid.value),all=Number(roll.value);\n q('calc').textContent='目标参与 '+number(part)+'／'+number(all)+'，投票率 '+pct(all?part/all:null)+'。有效票 '+number(valid)+'。'+items.map(x=>(x.label||'未命名')+' '+pct(valid?x.votes/valid:null)).join('；');\n}\nq('apply-percent').onclick=()=>{\n const rows=rowNodes(), values=q('target-shares').value.split(/[，,、；;]+/);\n const amounts=values.length===rows.length?allocateTargets(Number(roll.value),Number(blank.value),Number(invalid.value),\n  percentPoints(q('target-turnout').value),values.map(percentPoints)):null;\n if(!amounts){q('status').textContent='请输入 0–100 的投票率和各项得票率，最多两位小数；得票率合计须等于 100%，空白及无效票不能超过目标参与人数。';return;}\n rows.forEach((r,i)=>{r.children[2].value=amounts[i];});preview();q('status').textContent='已换算为整数票；核对后点击保存。';\n};\n\nfunction reset(now=Date.now()){\n editing=null;request=null;f.reset();f.elements.native.disabled=false;f.elements.opens.value=dt(now+120000);f.elements.closes.value=dt(now+1200000);\n for(const k of ['kind','name','opens','closes'])f.elements[k].disabled=false;\n q('add').disabled=false;q('title').textContent='配置公布结果';q('submit').textContent='保存核定设置';\n q('rows').replaceChildren();createRow({label:'赞成'});createRow({label:'反对'});preview();\n}\nfunction edit(c){\n if(c.archived||c.locked)return;\n q('target-turnout').value='';q('target-shares').value='';\n editing=c;request=null;f.elements.native.disabled=true;q('title').textContent='修改目标：'+c.title;q('submit').textContent='保存目标修订';\n f.elements.kind.value=c.kind;f.elements.name.value=c.title;f.elements.opens.value=dt(c.opensMs);f.elements.closes.value=dt(c.closesMs);\n for(const k of ['kind','name','opens','closes'])f.elements[k].disabled=true;\n roll.value=c.targets.electorate;blank.value=c.targets.blank;invalid.value=c.targets.invalid;q('add').disabled=true;\n q('rows').replaceChildren();for(const x of c.options)createRow({...x,votes:c.targets.votes[x.id]},false);preview();f.scrollIntoView({block:'start'});\n}\nasync function api(x){\n const req=x?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(x)}:{};\n const r=await fetch('/election-scenarios/admin-api',{...req,cache:'no-store',credentials:'same-origin'}),a=await r.json();\n if(!r.ok||!a.ok)throw Error({ 'owner-only':'这一步只开放给超级管理员。','closed-or-conflict':'已关票或记录刚被改过，请刷新。','official-source-required':'公投必须关联已发布、尚未开始的真实场次。','official-source-unavailable':'正式场次已开票或选项与原公告不符。','invalid-targets':'目标票数和空白、无效票加起来不能超过合格人数。'}[a.code]||'处理失败，检查名称、时间和票数后重试。');\n return a;\n}\nasync function load(first=false){\n const a=await api();available=new Map(a.available.map(v=>[v.id,v]));const select=f.elements.native,old=select.value;select.replaceChildren(...[['','无关联：只保存议会／总统候选配置'],...a.available.map(v=>[v.id,v.title+' · '+moment(v.opensMs)])].map(([id,label])=>{const o=e('option',label);o.value=id;return o;}));if(available.has(old))select.value=old;if(first)reset(a.now);\n q('cards').replaceChildren();\n for(const c of a.contests){\n  const card=e('article');card.className='card';const total=Object.values(c.targets.votes).reduce((n,p)=>n+p,0);\n  card.append(e('h3',c.title),e('p',kindLabel[c.kind]+' · '+moment(c.closesMs)+' 截止 · '+(c.archived?'已撤下':c.locked?'已锁定':'目标可修改')+' · 第 '+c.revision+' 版'));\n  const list=e('ul');for(const item of c.options)list.append(e('li',item.label+' · '+number(c.targets.votes[item.id])+' 票，'+pct(total?c.targets.votes[item.id]/total:null)));card.append(list);\n  if(c.officialId)card.append(e('p','已关联正式公投 · 默认实票模式已为本场单独切换。'));\n  if(!c.archived){\n   if(!c.locked){const b=e('button','修改目标');b.type='button';b.onclick=()=>edit(c);card.append(b);}\n   if(!c.officialId){const x=e('button','撤下未关联配置');x.type='button';x.className='alt';x.onclick=async()=>{if(!confirm('从公开列表撤下这场剧情选举？后台修订记录会保留。'))return;try{await api({action:'archive',id:c.id});if(editing?.id===c.id)reset();await load();q('status').textContent='已撤下。';}catch(err){q('status').textContent=err.message;}};card.append(x);}\n  }\n  q('cards').append(card);\n }\n}\nf.elements.native.addEventListener('change',()=>{\n if(editing)return;const v=available.get(f.elements.native.value);\n for(const k of ['kind','name','opens','closes'])f.elements[k].disabled=!!v;\n q('add').disabled=!!v;\n if(v){f.elements.kind.value='referendum';f.elements.name.value=v.title;f.elements.opens.value=dt(v.opensMs);f.elements.closes.value=dt(v.closesMs);\n q('rows').replaceChildren();for(const x of v.options)createRow(x,false);preview();}\n});\nf.elements.kind.addEventListener('change',()=>{if(!editing){const keep=values();q('rows').replaceChildren();for(const x of keep)createRow(x);preview();}});\nq('add').onclick=()=>{if(rowNodes().length<30){createRow();preview();}};\nq('clear').onclick=()=>reset();\nf.addEventListener('input',preview);\nf.addEventListener('submit',async e1=>{e1.preventDefault();const opts=values();\n const targets={electorate:Number(roll.value),blank:Number(blank.value),invalid:Number(invalid.value),votes:Object.fromEntries(opts.map(x=>[x.id,x.votes]))};\n const payload=editing?{action:'revise',id:editing.id,expectedRevision:editing.revision,targets}:{action:'create',nativeId:f.elements.native.value||null,title:f.elements.name.value,kind:f.elements.kind.value,opensMs:available.get(f.elements.native.value)?.opensMs??parse(f.elements.opens.value),closesMs:available.get(f.elements.native.value)?.closesMs??parse(f.elements.closes.value),options:opts.map(({votes,...row})=>row),targets};\n const key=JSON.stringify(payload);if(!request||request.key!==key)request={key,operation:crypto.randomUUID()};\n q('submit').disabled=true;\n try{await api({...payload,operation:request.operation});const revising=!!editing;reset();await load();q('status').textContent=revising?'目标修订已保存。':'核定设置已保存。只有正式场次结束后才公布票数。';}\n catch(err){q('status').textContent=err.message;}finally{q('submit').disabled=false;}\n});\nload(true).catch(err=>{q('status').textContent=err.message;q('submit').disabled=true;});\n","/election-scenarios/style.css":":root{color-scheme:light;--ink:#14332d;--paper:#fffdf0;--leaf:#225948;--edge:#c9d7ca}*{box-sizing:border-box}body{margin:0;background:#eef3e9;color:var(--ink);font:16px/1.6 system-ui,sans-serif}main{max-width:860px;margin:auto;padding:18px 14px 36px}header{background:var(--leaf);color:#fff8d9;border-radius:16px;padding:17px}h1{margin:0;font-size:clamp(24px,5vw,36px)}h2{font-size:19px;margin:.2em 0}.card{background:var(--paper);border:1px solid var(--edge);padding:14px;border-radius:13px;margin-top:14px}.muted{font-size:14px;color:#47675c}p{margin:.5em 0}a{color:inherit}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:8px 12px}label{display:block;margin:5px 0}input,select,textarea{font:inherit;color:var(--ink);max-width:100%;width:100%;background:#fff;border:1px solid var(--edge);border-radius:6px;padding:5px 7px}button{font:inherit;background:var(--leaf);color:#fff;border:0;border-radius:7px;padding:6px 9px;margin:4px 4px 4px 0}button:disabled{opacity:.5}button.alt{background:#e0eae1;color:var(--ink)}ul{margin:.2em 0;padding-left:21px}.row{display:grid;grid-template-columns:minmax(90px,.8fr) minmax(90px,1.4fr) minmax(65px,.6fr) auto;gap:5px;margin:6px 0}output{display:block;margin:8px 0}.choice{display:grid;grid-template-columns:1fr auto;gap:6px}.choice progress{width:100%;grid-column:1/-1;accent-color:var(--leaf)}.badge{background:#f4df8f;color:#44360b;border-radius:4px;padding:0 5px;font-size:13px}@media(max-width:430px){.row{gap:3px}.row button{padding:4px}.card{padding:11px}}"};
const PAGE_HEADERS={"Cache-Control":"private,no-store","Content-Security-Policy":"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","Vary":"Cookie"};
export default {async fetch(req,env){
 try{
  const u=new URL(req.url);
  if(u.origin!==ORIGIN)return fail('not-found',404);
  if(u.pathname==='/election-scenarios')return Response.redirect(ORIGIN+'/elections',302);
  if(u.pathname==='/election-scenarios/api')return json({ok:true,resultsOn:'/elections'});
  if(u.pathname==='/election-scenarios/admin-api')return await adminApi(req,env);
  if(!Object.hasOwn(HTML_ASSETS,u.pathname))return fail('not-found',404);
  if(!['GET','HEAD'].includes(req.method))return fail('method',405);
  if((u.pathname==='/election-scenarios/admin'||u.pathname==='/election-scenarios/admin.js')&&!await isOwner(req,env)){
   return new Response(req.method==='HEAD'?null:'仅超级管理员可访问。请使用站长账号登录。',{status:403,headers:{...PAGE_HEADERS,'Content-Type':'text/plain; charset=utf-8'}});
  }
  const type=u.pathname.endsWith('.css')?'text/css':u.pathname.endsWith('.js')?'text/javascript':'text/html';
  return new Response(req.method==='HEAD'?null:HTML_ASSETS[u.pathname],{headers:{...PAGE_HEADERS,'Content-Type':type+'; charset=utf-8'}});
 }catch{return fail('unavailable',503);}
}};

const NATIVE_ID=/^c38-ref-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PINS=/^[0-9a-f]{64}$/;
const NATIVE_FROM=" FROM civic_elections e JOIN xile_ref_station_v3_online_release m ON m.election_id=e.id JOIN xile_ref_publication_seal s ON s.election_id=e.id AND s.plan_digest=m.plan_digest JOIN xile_c38_v3_owner_form_intent i ON i.election_id=e.id JOIN xile_new_referendum p ON p.id=e.id WHERE e.kind='referendum' AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id IN(e.id,i.roster_id)) AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked v WHERE v.contest_id=i.roster_id)";
const NATIVE_FIELDS="SELECT e.id,e.title,e.opens_at,e.closes_at,m.plan_digest,CAST(unixepoch(e.opens_at,'subsec')*1000 AS INTEGER) opens_ms,CAST(unixepoch(e.closes_at,'subsec')*1000 AS INTEGER) closes_ms";
async function nativeOptions(db,id){
 const a=await db.prepare("SELECT id,label FROM civic_options WHERE election_id=? ORDER BY position").bind(id).all();
 if(!a.success||a.results.length<2||a.results.length>20||a.results.some(x=>!/^option-(?:[1-9]|1[0-9]|20)$/.test(x.id)||!safe(x.label,100)))return null;
 return a.results.map((v,i)=>({id:"q"+(i+1),nativeOption:v.id,label:v.label,group:"option"}));
}
async function upcomingNative(env){
 const db=env.NATIVE_READ.withSession?.("first-primary")??env.NATIVE_READ;
 const now=await db.prepare(nowStmt).first();
 const a=await db.prepare(NATIVE_FIELDS+NATIVE_FROM+" AND e.opens_at>strftime('%Y-%m-%dT%H:%M:%fZ','now') ORDER BY e.opens_at LIMIT 12").all();
 if(!a.success||!int(now?.now,1,Number.MAX_SAFE_INTEGER))return [];
 const w=dbOf(env);
 return (await Promise.all(a.results.map(async r=>{
  const done=await w.prepare("SELECT 1 AS ok FROM xile_game_official_result_link WHERE game_election_id=?").bind(r.id).first();
  const opts=done?null:await nativeOptions(db,r.id);
  return opts?{id:r.id,title:r.title,opensMs:r.opens_ms,closesMs:r.closes_ms,options:opts}:null;
 }))).filter(Boolean);
}
async function readNative(env,id){
 if(typeof id!=="string"||!NATIVE_ID.test(id))return null;
 const db=env.NATIVE_READ.withSession?.("first-primary")??env.NATIVE_READ;
 const r=await db.prepare(NATIVE_FIELDS+NATIVE_FROM+" AND e.id=?").bind(id).first();
 if(!r||!PINS.test(r.plan_digest)||!int(r.opens_ms,1,Number.MAX_SAFE_INTEGER)||!int(r.closes_ms,r.opens_ms+1,Number.MAX_SAFE_INTEGER))return null;
 const opts=await nativeOptions(db,id);
 if(!opts)return null;
 return {db,row:r,opts};
}
function sameOptions(ours,official){
 return ours.length===official.length&&ours.every((x,i)=>x.id===official[i].id&&x.label===official[i].label.normalize('NFC')&&x.group==='option');
}
export class XileOfficialResultRead extends WorkerEntrypoint{
 async fetch(){return new Response(null,{status:404});}
 async readDecision(proof){
  if(arguments.length!==1||!exact(proof,['id','planDigest','closesMs','includeResult'])||typeof proof.id!=='string'||!NATIVE_ID.test(proof.id)||
     typeof proof.planDigest!=='string'||!PINS.test(proof.planDigest)||!int(proof.closesMs,1,Number.MAX_SAFE_INTEGER)||typeof proof.includeResult!=='boolean')return null;
  const env=this.env,world=dbOf(env),link=await world.prepare('SELECT setting_id,plan_digest,closes_ms FROM xile_game_official_result_link WHERE game_election_id=?').bind(proof.id).first();
  if(!link||link.plan_digest!==proof.planDigest||link.closes_ms!==proof.closesMs)return null;
  if(!proof.includeResult)return {mode:'owner',ready:false};
  const source=await readNative(env,proof.id);
  if(!source||source.row.plan_digest!==link.plan_digest||source.row.closes_ms!==link.closes_ms)return {mode:'owner',ready:false};
  const k=await source.db.prepare("SELECT cutoff.body,(SELECT count(*) FROM xile_c38_v3_public_station p WHERE p.election_id=cutoff.election_id AND p.plan_digest=cutoff.plan_digest AND p.npc_manifest=cutoff.npc_manifest) station_count FROM xile_c38_v3_cutoff cutoff WHERE cutoff.election_id=? AND cutoff.plan_digest=?").bind(proof.id,proof.planDigest).first();
  if(k?.station_count!==2081)return {mode:'owner',ready:false};
  const row=await readContest(world,link.setting_id);
  if(!row?.is_closed||row.archived||row.closes_ms!==proof.closesMs)return {mode:'owner',ready:false};
  const opts=JSON.parse(row.options_json);
  if(!sameOptions(opts,source.opts))return {mode:'owner',ready:false};
  const targets=parseTargets({electorate:row.electorate,blank:row.blank,invalid:row.invalid,votes:JSON.parse(row.targets_json)},opts);
  if(!targets)return {mode:'owner',ready:false};
  return {mode:'owner',ready:true,registered:targets.electorate,cast:targets.participants,valid:targets.valid,totals:Object.fromEntries(source.opts.map(x=>[x.nativeOption,targets.votes[x.id]]))};
 }
}
