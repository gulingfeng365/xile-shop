// Standalone authoring entry. No browser-side authority: the private D1 worker
// verifies the signed-in owner again before recording a draft.
export function officialOwnerDraftLanding(request,publicationEnabled=false){
 if(request.method!=='GET')return new Response(null,{status:405,headers:{'Cache-Control':'private,no-store',Allow:'GET'}});
 const nonce=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
 const page=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
 <title>全国公投草案｜喜乐.shop</title>
 <style nonce="${nonce}">body{font-family:system-ui,sans-serif;margin:2rem auto;padding:0 1.15rem;max-width:35rem;color:#202528;line-height:1.55}label{display:block;margin-top:1rem}input{font:inherit;width:100%;box-sizing:border-box;padding:.55rem}button{margin-top:1rem;padding:.6rem 1rem;font:inherit}a{color:#055965}</style>
 <h1>保存全国公投草案</h1><p>只保存草案，不发布、不开放投票。时间填北京时间（UTC+8）。</p>
 <p><a href="/account#desk">登录站主账号</a> · <a href="/referendums">正式公投入口</a> · <a href="/elections">返回旧版选举列表</a></p>
 <p id="status" role="status" aria-live="polite">正在核对站主登录状态…</p>
 <form id="draft" hidden><label>议题<input name="title" maxlength="150" required></label>
 <label>拟开始时间<input name="opens" type="datetime-local" required></label>
 <label>拟截止时间<input name="closes" type="datetime-local" required></label>
 <button type="submit">保存草案</button></form>
 ${publicationEnabled?`<section id="reuse" hidden aria-labelledby="reuse-title"><h2 id="reuse-title">沿用已保存的议题</h2>
 <p id="reuse-note"></p><label>如通过，由谁承担餐费？<select id="payer"><option value="">请选择</option><option value="federal">联邦预算</option><option value="restaurants">全体餐厅</option></select></label>
 <button type="button" id="fill-reuse">套用原草案与时长</button></section>`:''}
 ${publicationEnabled?`<section id="release" hidden aria-labelledby="review-title"><h2 id="review-title">审核与发布</h2>
 <p>名册签发并验签后才能发布；保存草案不会开票。</p>
 <label>选择正式名册<select id="official-roster-picker"><option value="">正在读取……</option></select></label><p id="official-roster-hint" aria-live="polite"></p><label>草案编号<input id="release-id" maxlength="44" spellcheck="false" autocomplete="off"></label>
 <button type="button" id="review">读取验签结果</button>
 <p id="release-data" aria-live="polite"></p><button type="button" id="publish" hidden>批准并正式发布</button></section>`:''}
 <script nonce="${nonce}">
 const form=document.getElementById('draft'),status=document.getElementById('status'),btn=form.querySelector('button');
 let tag='',draftAttempt=null;
 const box=document.getElementById('release'),incoming=location.hash.slice(1),rid=box?.querySelector('#release-id'),read=box?.querySelector('#review'),publish=box?.querySelector('#publish'),details=box?.querySelector('#release-data');
 const goodId=s=>/^c38-ref-[0-9a-f-]{36}$/.test(s||'');let decision=null,releaseBusy=false;
 const announce=s=>{if(details)details.textContent=s;};
 async function readCatalogue(){
  if(!box||!tag)return;
  const picker=box.querySelector('#official-roster-picker'),hint=box.querySelector('#official-roster-hint');
  try{
   const res=await fetch('/api/admin/governance/formal-rosters',{credentials:'same-origin',cache:'no-store',headers:{'X-Xile-Civic-Session':tag}});
   if(!res.ok)throw Error();const {rosters}=await res.json();if(!Array.isArray(rosters))throw Error();
   const rows=rosters.filter(x=>goodId(x?.id)),first=document.createElement('option');
   first.value='';first.textContent=rows.length?'从已登记的名册选择':'暂无已登记名册';picker.replaceChildren(first);
   for(const x of rows){const o=document.createElement('option');o.value=x.id;o.textContent=x.title+' · '+fmtDate(x.opensAt)+' · '+({elapsed:'原窗口已过',preparing:'准备中',prepared:'已准备，待发布'}[x.phase]||'状态待核对');o.disabled=x.phase==='elapsed';picker.append(o);}
   if(rows.some(x=>x.id===rid.value&&x.phase!=='elapsed'))picker.value=rid.value;
   picker.onchange=()=>{const x=rows.find(y=>y.id===picker.value);if(!x||x.phase==='elapsed')return;rid.value=x.id;rid.dispatchEvent(new Event('input'));hint.textContent=x.phase==='prepared'?'选中名册：'+x.players.toLocaleString('zh-CN')+' 名玩家，'+x.npc.toLocaleString('zh-CN')+' 名 NPC。':'名册正在准备。';if(x.phase==='prepared')read.click();};
  }catch{hint.textContent='暂时无法读取正式名册列表，仍可用已有草案编号。';}
 }
 function readyUI(){
  if(!box)return;box.hidden=false;
  if(goodId(incoming))rid.value=incoming;
  else try{const saved=sessionStorage.getItem('xile-last-owner-draft');if(goodId(saved))rid.value=saved;}catch{}
  const reuse=document.getElementById('reuse');
  if(!reuse||!incoming.startsWith('reuse='))return;
  try{
   const q=new URLSearchParams(incoming),prior=q.get('reuse'),person=q.get('person'),minutes=Number(q.get('minutes'));
   if(!goodId(prior)||typeof person!=='string'||!/^[\\p{L}\\p{N}·]{1,20}$/u.test(person)||!Number.isSafeInteger(minutes)||minutes<5||minutes>2400)return;
   reuse.hidden=false;
   reuse.querySelector('#reuse-note').textContent='沿用「'+person+'吃饭免费嘛」的议题与 '+minutes+' 分钟投票时长。只补费用承担方；原草案不变。';
   reuse.querySelector('#fill-reuse').addEventListener('click',()=>{
    const payer=reuse.querySelector('#payer').value;
    if(payer!=='federal'&&payer!=='restaurants'){status.textContent='请选择费用承担方。';return;}
    form.elements.namedItem('title').value=payer==='federal'?'是否同意由联邦预算为'+person+'支付餐费？':'是否同意由全体餐厅为'+person+'承担餐费？';
    const start=Math.ceil((Date.now()+2*3600000)/60000)*60000, format=v=>new Date(v+28800000).toISOString().slice(0,16);
    form.elements.namedItem('opens').value=format(start);form.elements.namedItem('closes').value=format(start+minutes*60000);
    status.textContent='已带入议题和原投票时长，预填了留有准备时间的新窗口。核对后点「保存草案」，不会自动发布。';
    form.scrollIntoView({block:'center',behavior:'smooth'});
   });
  }catch{}
 }
 async function change(op,id,reviewDigest){
  const headers={'Accept':'application/json','X-Xile-Civic-Session':tag};
  if(reviewDigest)headers['X-Xile-Civic-Review']=reviewDigest;
  const r=await fetch('/api/admin/governance/referendums/'+id+'/'+op,{method:'POST',credentials:'same-origin',redirect:'error',cache:'no-store',headers,...(typeof AbortSignal!=='undefined'&&typeof AbortSignal.timeout==='function'?{signal:AbortSignal.timeout(25000)}:{})});
  if(r.status===401||r.status===403)throw Error(op==='review'?'官网拒绝提供验签结果，草案未发布。':'官网没有记录本次审批，草案未发布。');
  if(r.status>=500)throw Error('官网审批服务暂不可用，未确认发布。');
  if(!r.ok)throw Error(op==='review'?'草案尚未具备发布条件，或已过拟开票时间。':op==='approve'?'官网没有记录本次批准。':'正式发布尚未确认。');
  return r.json();
 }
 let serverOffset=0;const serverNow=()=>Date.now()+serverOffset;
 const fmtDate=value=>new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',dateStyle:'short',timeStyle:'short'}).format(new Date(value));
 if(box){
  rid.addEventListener('input',()=>{decision=null;publish.hidden=true;announce('');});
  read.addEventListener('click',async()=>{
   if(!tag||releaseBusy)return;
   const id=rid.value.trim();
   if(!goodId(id)){announce('请输入有效的草案编号。');return;}
   decision=null;publish.hidden=true;releaseBusy=true;read.disabled=true;rid.disabled=true;announce('正在核验正式选民名单…');
   try{const x=await change('review',id);
    if(x.id!==id||!validTag(x.reviewDigest)||typeof x.title!=='string'||!Number.isSafeInteger(x.player)||x.player<0||
       !Number.isSafeInteger(x.politicalNpc)||x.politicalNpc<0||!Number.isFinite(Date.parse(x.opensAt))||Date.parse(x.opensAt)<=serverNow()||
       !Number.isFinite(Date.parse(x.closesAt))||Date.parse(x.closesAt)<=Date.parse(x.opensAt))throw Error('未能核对正式审核资料。');
    decision=x;announce('「'+x.title+'」：真人 '+x.player.toLocaleString('zh-CN')+' 人，NPC '+x.politicalNpc.toLocaleString('zh-CN')+
     ' 人。北京时间 '+fmtDate(x.opensAt)+' 开票，'+fmtDate(x.closesAt)+' 截止。');
    publish.hidden=false;
   }catch(e){announce(e.message||'审核尚未完成。');}
   finally{releaseBusy=false;rid.disabled=false;read.disabled=false;}
  });
  publish.addEventListener('click',async()=>{
   if(!tag||releaseBusy)return;
   if(!decision||rid.value.trim()!==decision.id||Date.parse(decision.opensAt)<=serverNow()){announce('草案已变更或已到开票时间，未发布。');return;}
   releaseBusy=true;rid.disabled=true;read.disabled=true;publish.disabled=true;
   try{const a=await change('approve',decision.id,decision.reviewDigest);
    if(a.id!==decision.id||a.approved!==true||a.reviewDigest!==decision.reviewDigest)throw Error('批准尚未确认。');
    const x=await change('publish',decision.id);
    if(x.id!==decision.id||!Number.isSafeInteger(x.opensAt)||!Number.isSafeInteger(x.closesAt)||x.opensAt>=x.closesAt)throw Error('发布尚未确认。');
    announce('已正式发布。开票时间：北京时间 '+fmtDate(decision.opensAt)+'。');publish.hidden=true;decision=null;
   }catch(e){announce(e.message||'发布尚未确认。');}
   finally{releaseBusy=false;rid.disabled=false;read.disabled=false;publish.disabled=false;}
  });
 }
 const validTag=v=>/^[a-f0-9]{64}$/.test(v);
 const toIso=v=>{
  if(!/^\\d{4}-\\d\\d-\\d\\dT\\d\\d:\\d\\d$/.test(v))throw Error('请填完整的开始和截止时间。');
  const d=new Date(v+':00+08:00');
  if(!Number.isFinite(+d)||new Date(+d+28800000).toISOString().slice(0,16)!==v)throw Error('请核对时间。');
  return d.toISOString();
 };
 fetch('/api/elections',{cache:'no-store',credentials:'same-origin',redirect:'error'}).then(r=>{if(!r.ok)throw Error();return r.json();})
 .then(s=>{if(s?.authenticated!==true||s.canPublish!==true||!validTag(s.voterTag)){
  status.textContent='请登录有公投权限的站主账号。';return;
 }const parsedNow=typeof s.serverNow==='number'?s.serverNow:Date.parse(s.serverNow);if(Number.isFinite(parsedNow))serverOffset=parsedNow-Date.now();tag=s.voterTag;form.hidden=false;readyUI();readCatalogue();status.textContent='已核对站主登录状态。';if(box&&goodId(incoming))read.click();})
 .catch(()=>{status.textContent='登录状态无法核实，请刷新页面。';});
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(!tag||btn.disabled)return;
  try{
   const f=new FormData(form),title=String(f.get('title')).normalize('NFC').trim();
   const opensAt=toIso(f.get('opens')),closesAt=toIso(f.get('closes'));
   if(!title||Date.parse(opensAt)<=Date.now()||closesAt<=opensAt)throw Error('开始时间需在未来，截止时间需晚于开始时间。');
   const payload={title,opensAt,closesAt},key=JSON.stringify(payload);
   if(draftAttempt?.uncertain&&draftAttempt.key!==key)throw Error('上次保存尚未确认。请还原原内容后重试。');
   if(draftAttempt?.key!==key)draftAttempt={key,id:crypto.randomUUID(),uncertain:false};
   btn.disabled=true;status.textContent='正在保存…';draftAttempt.uncertain=true;
   const r=await fetch('/api/admin/governance/referendums/drafts',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',
    cache:'no-store',redirect:'error',body:JSON.stringify({...payload,requestId:draftAttempt.id,sessionTag:tag})});
   if(!r.ok){draftAttempt.uncertain=r.status>=500;throw Error(draftAttempt.uncertain?'是否保存成功尚未确认，请用原内容重试。':'未能保存。请核对权限和开始时间。');}
   const x=await r.json();
   if(x.status!=='draft'||x.published!==false||x.id!=='c38-ref-'+draftAttempt.id)throw Error('是否保存成功尚未确认，请用原内容重试。');
   status.textContent='已保存草案，未发布。'+(x.preparation==='queued'?'名册已自动进入签发队列。':x.preparation==='policy-terms-needed'?'请在议题中明确由谁承担费用、给谁免单；现有草案仍保留。':x.preparation==='not-enough-lead-time'?'离拟开票时间太近，未启动签发。':'尚未确认启动签发。')+' 草案编号：'+x.id;
   if(box){rid.dispatchEvent(new Event('input'));rid.value=x.id;try{sessionStorage.setItem('xile-last-owner-draft',x.id);}catch{}}
   draftAttempt=null;form.reset();
  }catch(e){status.textContent=e?.message||'暂未确认保存。';}
  finally{btn.disabled=false;}
 });
 </script></html>`;
 return new Response(page,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private,no-store',
 'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; base-uri 'none'; frame-ancestors 'none'; connect-src 'self'; script-src 'nonce-"+nonce+"'; style-src 'nonce-"+nonce+"'"}});
}
