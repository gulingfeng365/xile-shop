// Standalone authoring entry. No browser-side authority: the private D1 worker
// verifies the signed-in owner again before recording a draft.
export function officialOwnerDraftLanding(request){
 if(request.method!=='GET')return new Response(null,{status:405,headers:{'Cache-Control':'private,no-store',Allow:'GET'}});
 const nonce=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
 const page=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
 <title>全国公投草案｜喜乐.shop</title>
 <style nonce="${nonce}">body{font-family:system-ui,sans-serif;margin:2rem auto;padding:0 1.15rem;max-width:35rem;color:#202528;line-height:1.55}label{display:block;margin-top:1rem}input{font:inherit;width:100%;box-sizing:border-box;padding:.55rem}button{margin-top:1rem;padding:.6rem 1rem;font:inherit}a{color:#055965}</style>
 <h1>保存全国公投草案</h1><p>只保存草案，不发布、不开放投票。时间填北京时间（UTC+8）。</p>
 <p><a href="/account#desk">登录站主账号</a> · <a href="/elections">返回选举与公投</a></p>
 <p id="status" role="status" aria-live="polite">正在核对站主登录状态…</p>
 <form id="draft" hidden><label>议题<input name="title" maxlength="150" required></label>
 <label>拟开始时间<input name="opens" type="datetime-local" required></label>
 <label>拟截止时间<input name="closes" type="datetime-local" required></label>
 <button type="submit">保存草案</button></form>
 <script nonce="${nonce}">
 const form=document.getElementById('draft'),status=document.getElementById('status'),btn=form.querySelector('button');
 let tag='',draftAttempt=null;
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
 }tag=s.voterTag;form.hidden=false;status.textContent='已核对站主登录状态。';})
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
   status.textContent='已保存草案，未发布。草案编号：'+x.id;
   draftAttempt=null;form.reset();
  }catch(e){status.textContent=e?.message||'暂未确认保存。';}
  finally{btn.disabled=false;}
 });
 </script></html>`;
 return new Response(page,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private,no-store',
 'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; base-uri 'none'; frame-ancestors 'none'; connect-src 'self'; script-src 'nonce-"+nonce+"'; style-src 'nonce-"+nonce+"'"}});
}
