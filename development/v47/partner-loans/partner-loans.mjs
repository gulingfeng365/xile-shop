const path='/api/world/partner-loans';
const banks=new Set(['wangxian','xueyang']);
const isUUID=v=>typeof v==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(v);
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const out=(obj,status=200)=>Response.json(obj,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});
const JS="(()=>{const node=document.getElementById('xile-partner-loans');if(!node)return;\nconst api='/api/world/partner-loans',names={wangxian:'忘羡银行',xueyang:'薛洋银行'},pending=new Map();\nconst el=(t,s)=>{const n=document.createElement(t);if(s!==undefined)n.textContent=s;return n};\nconst tip=el('p');tip.setAttribute('role','status');\nconst listing=el('div');node.append(tip,listing);\nasync function load(){try{\n const res=await fetch(api,{cache:'no-store'}),data=await res.json();\n if(!res.ok){tip.textContent=data.error;return}\n listing.replaceChildren();\n for(const b of data.banks){const group=el('section');group.append(el('h3',names[b.bank_id]));\n group.append(el('p',!b.opened?'请先在银行目录开通该行账户。':!b.available?'已开户；条款或放贷资金尚未启用。':'本期总利率 '+(b.total_rate_bp/100).toFixed(2)+'%，最高本金 '+b.max_principal+' 联邦币。'));\n if(b.opened&&b.available&&!data.loans.some(l=>l.bank_id===b.bank_id&&l.outstanding>0)){control(group,'申请贷款',b.max_principal,a=>{const due=a+Math.ceil(a*b.total_rate_bp/10000);if(!confirm('向'+names[b.bank_id]+'借入 '+a+' 联邦币，合计应还 '+due+' 联邦币。确认？'))return null;\n return {action:'borrow',bankId:b.bank_id,amount:a,revision:b.revision,acceptTotal:due}})}\n for(const l of data.loans.filter(l=>l.bank_id===b.bank_id)){group.append(el('p','贷款本金 '+l.principal+'，剩余应还 '+l.outstanding+' 联邦币。'));\n if(l.outstanding>0)control(group,'还款',l.outstanding,a=>confirm('向'+names[b.bank_id]+'归还 '+a+' 联邦币？')?{action:'repay',bankId:b.bank_id,amount:a,loanId:l.id}:null);}\n listing.append(group);}\n}catch{tip.textContent='暂时无法读取贷款状态，请稍后重试。'}}\nfunction control(root,label,max,make){const f=el('form'),input=el('input');input.type='number';input.min=1;input.step=1;input.max=max;input.required=true;input.setAttribute('aria-label',label+'金额');const btn=el('button',label);btn.type='submit';f.append(input,btn);root.append(f);\nf.addEventListener('submit',async e=>{e.preventDefault();const a=input.valueAsNumber;if(!Number.isSafeInteger(a)||a<1||a>max)return;const body=make(a);if(!body)return;\nconst key=JSON.stringify(body);body.requestId=pending.get(key)||crypto.randomUUID();pending.set(key,body.requestId);btn.disabled=true;\ntry{const r=await fetch(api,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});const v=await r.json();tip.textContent=v.ok?'已完成。':v.error;if(v.ok){pending.delete(key);await load()}}\ncatch{tip.textContent='状态未确认，可保留原金额重试。'}finally{btn.disabled=false}})}\nload();\n})();";
const PAGE_INSERT='<section id="xile-partner-loans"><h2>忘羡银行与薛洋银行贷款</h2><p>本服务仅使用游戏内联邦币。未启用资金或条款时不能申请。</p><script defer src="/loan/partner-loans-v1.js"></script></section>';
export default {async fetch(req,env){
 const u=new URL(req.url),db=env.ACCOUNTS;
 if(u.hostname==='xn--fjqs1p.shop'&&['GET','HEAD'].includes(req.method)){
  if(u.pathname==='/loan/partner-loans-v1.js')return new Response(req.method==='HEAD'?null:JS,{headers:{'content-type':'text/javascript; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
  if(u.pathname==='/loan'){const upstream=await fetch(req);if(!upstream.ok||req.method==='HEAD'||!upstream.headers.get('content-type')?.includes('text/html'))return upstream;return new HTMLRewriter().on('main',{element(e){e.append(PAGE_INSERT,{html:true})}}).transform(upstream);}
 }
 if(u.hostname!=='xn--fjqs1p.shop'||u.pathname!==path)return out({error:'找不到此服务。'},404);
 if(!['GET','POST'].includes(req.method))return new Response(null,{status:405,headers:{Allow:'GET, POST'}});
 if(req.method==='POST'&&req.headers.get('origin')!==u.origin)return out({error:'请求来源无效。'},403);
 const cookie=(req.headers.get('cookie')||'').split(/;\s*/).find(s=>s.startsWith('__Host-xile_session='))?.slice('__Host-xile_session='.length);
 if(!cookie||cookie.length>512)return out({error:'请先登录。'},401);
 try{
  const now=new Date().toISOString();
  const user=await db.prepare('SELECT user_id FROM sessions WHERE token_hash=? AND expires_at>?').bind(await hash(cookie),now).first();
  if(!user)return out({error:'请先登录。'},401);
  const uid=user.user_id;
  const query=await db.prepare(`SELECT x.bank_id, a.user_id IS NOT NULL AS opened,p.revision,p.rate_bp AS total_rate_bp,p.max_principal,
    p.enabled=1 AND p.liquidity>0 AS available
    FROM (SELECT 'wangxian' AS bank_id UNION ALL SELECT 'xueyang') x
    LEFT JOIN xile_partner_loan_products_v1 p USING(bank_id)
    LEFT JOIN xile_partner_game_bank_opening_v1 a ON a.user_id=? AND a.bank_id=x.bank_id`).bind(uid).all();
  const loans=async()=>(await db.prepare('SELECT id,bank_id,principal,rate_bp,total_due,outstanding,created_at FROM xile_partner_loan_contracts_v1 WHERE owner=? ORDER BY created_at DESC LIMIT 30').bind(uid).all()).results;
  if(req.method==='GET')return out({banks:query.results.map(x=>({...x,opened:!!x.opened,available:!!x.available})),loans:await loans()});
  if(Number(req.headers.get('content-length'))>4096)return out({error:'请求过大。'},413);
  const text=await req.text();if(text.length>4096)return out({error:'请求过大。'},413);
  let x;try{x=JSON.parse(text)}catch{return out({error:'请求无效。'},400)}
  if(!banks.has(x?.bankId)||!isUUID(x?.requestId)||!['borrow','repay'].includes(x?.action)||!Number.isSafeInteger(x?.amount)||x.amount<1||x.amount>200000000)return out({error:'银行、金额或请求编号无效。'},400);
  const id=await hash(JSON.stringify([uid,x.action,x.requestId.toLowerCase()]));
  if(x.action==='borrow'){
   const get=()=>db.prepare('SELECT bank_id,principal,product_revision FROM xile_partner_loan_contracts_v1 WHERE id=? AND owner=?').bind(id,uid).first();
   let saved=await get();
   if(!saved){
    if(!Number.isSafeInteger(x.revision)||!Number.isSafeInteger(x.acceptTotal))return out({error:'请先确认本期全部应还金额。'},400);
    const p=query.results.find(v=>v.bank_id===x.bankId);if(!p.opened||!p.available)return out({error:'该银行账户未开通，或贷款资金、条款尚未启用。'},409);
    const cents=x.amount+Number((BigInt(x.amount)*BigInt(p.total_rate_bp)+9999n)/10000n);
    if(p.revision!==x.revision||x.acceptTotal!==cents||x.amount>p.max_principal)return out({error:'额度或条款已变动，请重新确认。'},409);
    try{await db.prepare(`INSERT INTO xile_partner_loan_contracts_v1 VALUES(?,?,?,?,?,?,?,?,?)`).bind(id,uid,x.bankId,p.revision,x.amount,p.total_rate_bp,cents,cents,now).run()}catch{}
    saved=await get();if(!saved)return out({error:'未发放贷款：额度、资金或现有合同不满足要求。'},409);
   }
   if(saved.bank_id!==x.bankId||saved.principal!==x.amount||saved.product_revision!==x.revision)return out({error:'该请求编号已用于其他贷款。'},409);
  }else{
   const get=()=>db.prepare('SELECT r.loan_id,r.amount,c.bank_id FROM xile_partner_loan_receipts_v1 r JOIN xile_partner_loan_contracts_v1 c ON c.id=r.loan_id WHERE r.id=? AND r.owner=?').bind(id,uid).first();
   let saved=await get();
   if(!saved){
    if(typeof x.loanId!=='string'||!/^[a-f0-9]{64}$/.test(x.loanId))return out({error:'请选择该银行的贷款。'},400);
    try{await db.prepare(`INSERT INTO xile_partner_loan_receipts_v1
      SELECT ?,c.owner,c.id,?,? FROM xile_partner_loan_contracts_v1 c WHERE c.id=? AND c.owner=? AND c.bank_id=?`).bind(id,x.amount,now,x.loanId,uid,x.bankId).run()}catch{}
    saved=await get();if(!saved)return out({error:'未扣款：合同、余额或应还金额不满足要求。'},409);
   }
   if(saved.loan_id!==x.loanId||saved.bank_id!==x.bankId||saved.amount!==x.amount)return out({error:'该请求编号已用于另一笔还款。'},409);
  }
  return out({ok:true,bankId:x.bankId,loans:await loans()});
 }catch{return out({error:'服务未确认，请勿换用新的请求编号重试。'},503);}
}};
