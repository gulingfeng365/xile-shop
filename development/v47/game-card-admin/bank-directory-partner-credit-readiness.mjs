// Bank directory presentation only. Deposit, credit and repayment are kept on their established API.
const ORIGIN='https://xile-shop.pages.dev';
const PUBLIC='https://xn--fjqs1p.shop';
const names={yuandan:'原耽银行',wangxian:'忘羡银行',xueyang:'薛洋银行'};
const products={
 wangxian:{deposit:'拟定年化 1.2%，满 7 个游戏日后结息',minimum:'拟定最低 50 联邦币',early:'提前取回只退本金，不罚本金',credit:'拟定按无逾期时存款额度的 15% 授信；每期游戏月度账单；申请和还款尚未开通'},
 xueyang:{deposit:'拟定年化 3.6%，满 30 个游戏日后结息',minimum:'拟定最低 200 联邦币',early:'提前取回只退本金；同一存款不得部分解约',credit:'拟定按无逾期时存款额度的 25% 授信；拟定首 7 个游戏日内还清免息；申请和还款尚未开通'}
};
const JS=`
(()=>{'use strict';
 const area=document.querySelector('[data-partner-opening]');if(!area)return;
 const bank=area.dataset.partnerOpening, status=area.querySelector('[role=status]'),button=area.querySelector('button'), account=area.querySelector('[data-account-login]'), card=area.querySelector('[data-partner-debit-card]');
 let pending=false;
 const say=t=>{status.textContent=t;};
 async function load(action=null){
 if(pending)return;
 pending=true;button.disabled=true;
 try{
  const url='/bank/'+bank+'/account';const res=await fetch(url,{method:action?'POST':'GET',credentials:'same-origin',cache:'no-store',...(action?{headers:{'Content-Type':'application/json'},body:JSON.stringify({action})}:{})});
  if(res.status===401){say('登录后可以开立账户并领取合作银行的银行卡。');account.hidden=false;button.hidden=true;card.dataset.mode='preview';return;}
  const data=await res.json();if((!res.ok&&res.status!==409)||data.bank!==bank)throw Error();
  account.hidden=true;button.hidden=data.debitCard==='issued'||data.debitCard==='revoked';
  card.dataset.mode=data.debitCardRef?'owned':'preview';
  if(!data.debitCardRef){card.querySelector('[data-card-ref]').textContent='领取后显示凭证编号';card.querySelector('[data-card-status]').textContent=data.debitCard==='revoked'?'领取已被停用':'未领取 · 样式预览';}
  if(data.debitCardRef){card.querySelector('[data-card-ref]').textContent='凭证编号 · •••• '+data.debitCardRef;card.querySelector('[data-card-status]').textContent=data.debitCard==='revoked'?'已撤销':'已领取';}
  button.dataset.action=data.opened?'claim-debit-card':'open-zero-account';
  button.textContent=data.opened?'领取银行卡':'开立账户';
  if(data.opened){say(data.debitCard==='issued'?'银行卡已领取。本卡仅在游戏内登记，支付尚未开通。':data.debitCard==='revoked'?'银行卡已由站长撤销，不能自行重新领取。':'账户已开立，可领取一张本行银行卡。存款和支付未开通。');}
  else say('尚未开户。开户不会转移联邦币，不会签署存款或信用卡合同。');
 }catch{say('暂时无法核对合作银行账户，请稍后刷新。');}
 finally{pending=false;button.disabled=false;}
 }
 button.addEventListener('click',()=>load(button.dataset.action));void load();
})();
`;
const PARTNER_LOAN_JS="(()=>{const node=document.getElementById('xile-partner-loans');if(!node)return;\nconst api='/api/world/partner-loans',names={wangxian:'忘羡银行',xueyang:'薛洋银行'},pending=new Map();\nconst el=(t,s)=>{const n=document.createElement(t);if(s!==undefined)n.textContent=s;return n};\nconst tip=el('p');tip.setAttribute('role','status');\nconst listing=el('div');node.append(tip,listing);\nasync function load(){try{\n const res=await fetch(api,{cache:'no-store'}),data=await res.json();\n if(!res.ok){tip.textContent=data.error;return}\n listing.replaceChildren();\n for(const b of data.banks.filter(b=>b.bank_id===node.dataset.loanBank)){const group=el('section');group.append(el('h3',names[b.bank_id]));\n group.append(el('p',!b.opened?'请先在银行目录开通该行账户。':!b.available?'已开户；条款或放贷资金尚未启用。':'本期总利率 '+(b.total_rate_bp/100).toFixed(2)+'%，最高本金 '+b.max_principal+' 联邦币。'));\n if(b.opened&&b.available&&!data.loans.some(l=>l.bank_id===b.bank_id&&l.outstanding>0)){control(group,'申请贷款',b.max_principal,a=>{const due=a+Math.ceil(a*b.total_rate_bp/10000);if(!confirm('向'+names[b.bank_id]+'借入 '+a+' 联邦币，合计应还 '+due+' 联邦币。确认？'))return null;\n return {action:'borrow',bankId:b.bank_id,amount:a,revision:b.revision,acceptTotal:due}})}\n for(const l of data.loans.filter(l=>l.bank_id===b.bank_id)){group.append(el('p','贷款本金 '+l.principal+'，剩余应还 '+l.outstanding+' 联邦币。'));\n if(l.outstanding>0)control(group,'还款',l.outstanding,a=>confirm('向'+names[b.bank_id]+'归还 '+a+' 联邦币？')?{action:'repay',bankId:b.bank_id,amount:a,loanId:l.id}:null);}\n listing.append(group);}\n}catch{tip.textContent='暂时无法读取贷款状态，请稍后重试。'}}\nfunction control(root,label,max,make){const f=el('form'),input=el('input');input.type='number';input.min=1;input.step=1;input.max=max;input.required=true;input.setAttribute('aria-label',label+'金额');const btn=el('button',label);btn.type='submit';f.append(input,btn);root.append(f);\nf.addEventListener('submit',async e=>{e.preventDefault();const a=input.valueAsNumber;if(!Number.isSafeInteger(a)||a<1||a>max)return;const body=make(a);if(!body)return;\nconst key=JSON.stringify(body);body.requestId=pending.get(key)||crypto.randomUUID();pending.set(key,body.requestId);btn.disabled=true;\ntry{const r=await fetch(api,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});const v=await r.json();tip.textContent=v.ok?'已完成。':v.error;if(v.ok){pending.delete(key);await load()}}\ncatch{tip.textContent='状态未确认，可保留原金额重试。'}finally{btn.disabled=false}})}\nload();\n})();";
const CREDIT_JS=`
(()=>{const area=document.querySelector('[data-partner-credit]');if(!area)return;
const bank=area.dataset.partnerCredit,status=area.querySelector('[role=status]'),card=area.querySelector('[data-partner-debit-card]'),button=area.querySelector('button'),account=area.querySelector('[data-credit-login]');
async function load(claim=false){button.disabled=true;try{
 const r=await fetch('/bank/'+bank+'/account',claim?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'claim-credit-card'}),cache:'no-store'}:{cache:'no-store'});
 if(r.status===401){account.hidden=false;status.textContent='登录并开立本行账户后，可以登记游戏信用凭证。';return;}
 const d=await r.json();if(d.bank!==bank)throw Error();
 const st=d.creditCard;card.dataset.mode=d.creditCardRef?'owned':'preview';
 card.querySelector('[data-card-status]').textContent=st==='issued'?'已领取 · 未开通授信':st==='revoked'?'已撤销':'未领取 · 样式预览';
 card.querySelector('[data-card-ref]').textContent=d.creditCardRef?'凭证编号 · •••• '+d.creditCardRef:'领取后显示凭证编号';
 button.hidden=!d.opened||st!=='unclaimed';
 status.textContent=!d.opened?'请先在本行账户页开户。':st==='revoked'?'凭证已由站长撤销，不能自行重新领取。':'可用额度：0 联邦币。未启用消费、授信或还款合同。';
 }catch{status.textContent='暂时无法核对凭证，请稍后刷新。';}finally{button.disabled=false;}}
 button.addEventListener('click',()=>load(true));load();
})();
`;
const SESSION_SQL="SELECT u.id FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?";
const openSQL="INSERT INTO xile_partner_game_bank_opening_v1 (user_id,bank_id,opened_at) SELECT u.id,?,? FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>? ON CONFLICT(user_id,bank_id) DO NOTHING";
const claimSQL="INSERT INTO xile_partner_self_debit_v1(user_id,bank_id,issued_at) SELECT s.user_id,a.bank_id,? FROM sessions s JOIN xile_partner_game_bank_opening_v1 a ON a.user_id=s.user_id AND a.bank_id=? WHERE s.token_hash=? AND s.expires_at>? AND NOT EXISTS(SELECT 1 FROM xile_active_game_debit_card_by_bank_v2 v WHERE v.user_id=s.user_id AND v.bank_id=a.bank_id) ON CONFLICT(user_id,bank_id) DO NOTHING";
const debitSQL="SELECT CASE WHEN (SELECT action FROM xile_partner_game_card_admin_v1 n WHERE n.target_uid=a.user_id AND n.bank_id=a.bank_id AND n.kind='bank' ORDER BY seq DESC LIMIT 1)='revoke' THEN 'revoked' WHEN EXISTS(SELECT 1 FROM xile_active_game_debit_card_by_bank_v2 v WHERE v.user_id=a.user_id AND v.bank_id=a.bank_id) THEN 'issued' ELSE 'unclaimed' END AS state FROM xile_partner_game_bank_opening_v1 a WHERE a.user_id=? AND a.bank_id=?";
const claimCreditSQL="INSERT INTO xile_partner_self_credit_v1(user_id,bank_id,issued_at) SELECT s.user_id,a.bank_id,? FROM sessions s JOIN xile_partner_game_bank_opening_v1 a ON a.user_id=s.user_id AND a.bank_id=? WHERE s.token_hash=? AND s.expires_at>? AND NOT EXISTS(SELECT 1 FROM xile_partner_game_card_admin_v1 x WHERE x.target_uid=s.user_id AND x.bank_id=a.bank_id AND x.kind='credit' AND x.action='issue') ON CONFLICT(user_id,bank_id) DO NOTHING";
const creditStateSQL="SELECT (SELECT action FROM xile_partner_game_card_admin_v1 x WHERE x.target_uid=?1 AND x.bank_id=?2 AND x.kind='credit' ORDER BY seq DESC LIMIT 1) AS admin, EXISTS(SELECT 1 FROM xile_partner_self_credit_v1 WHERE user_id=?1 AND bank_id=?2) AS self, EXISTS(SELECT 1 FROM xile_partner_game_card_admin_v1 WHERE target_uid=?1 AND bank_id=?2 AND kind='credit' AND action='issue') AS prior";
const openRowSQL="SELECT p.opened_at FROM xile_partner_game_bank_opening_v1 p JOIN sessions s ON s.user_id=p.user_id WHERE s.token_hash=? AND s.expires_at>? AND p.bank_id=?";
const json=(o,status=200)=>Response.json(o,{status,headers:{'cache-control':'private, no-store','x-content-type-options':'nosniff'}});
const deny=(n='UNAUTHENTICATED',s=401)=>json({code:n},s);
const pastDebitSQL="SELECT EXISTS(SELECT 1 FROM xile_partner_self_debit_v1 WHERE user_id=?1 AND bank_id=?2) OR EXISTS(SELECT 1 FROM xile_partner_game_card_admin_v1 WHERE target_uid=?1 AND bank_id=?2 AND kind='bank' AND action='issue') AS ever_issued";
function sessionToken(req){
 const all=(req.headers.get('Cookie')??'').split(';').map(x=>x.trim()).filter(x=>x.startsWith('__Host-xile_session='));
 if(all.length!==1)return null;
 const v=all[0].slice('__Host-xile_session='.length);return /^[a-zA-Z0-9_-]{43}$/.test(v)?v:null;
}
async function sha256Token(token){
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),n=>n.toString(16).padStart(2,'0')).join('');
}
export async function partnerAccount(req,db,bank){
 if(!db?.prepare)return deny('UNAVAILABLE',503);
 if(!['wangxian','xueyang'].includes(bank)||!['GET','POST'].includes(req.method))return deny('NOT_FOUND',404);
 if(req.method==='POST'){
  if(req.headers.get('Origin')!==PUBLIC||['cross-site','same-site'].includes(req.headers.get('Sec-Fetch-Site')))return deny('ORIGIN',403);
  if((req.headers.get('Content-Type')??'').split(';')[0].trim().toLowerCase()!=='application/json')return deny('INPUT',415);
 }
 const token=sessionToken(req);if(!token)return deny();
 const hash=await sha256Token(token);
 try{
  const stamp=()=>new Date().toISOString();
  const primary=typeof db.withSession==='function'?db.withSession('first-primary'):db;
  let intent=null;
  const session=await primary.prepare(SESSION_SQL).bind(hash,stamp()).first();
  if(!session)return deny();
  if(req.method==='POST'){
   const text=await req.text();if(text.length>100)return deny('INPUT',400);
   let body;try{body=JSON.parse(text)}catch{return deny('INPUT',400);}
   if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).length!==1||!['open-zero-account','claim-debit-card','claim-credit-card'].includes(body.action))return deny('INPUT',400);
   const t=stamp();intent=body.action;
   if(intent==='open-zero-account')await primary.prepare(openSQL).bind(bank,t,hash,t).run();
   else await primary.prepare(intent==='claim-credit-card'?claimCreditSQL:claimSQL).bind(t,bank,hash,t).run();
  }
  const row=await primary.prepare(openRowSQL).bind(hash,stamp(),bank).first();
  const debitCard=row?(await primary.prepare(debitSQL).bind(session.id,bank).first())?.state??'unclaimed':'unclaimed';
  if(intent==='open-zero-account'&&!row)return deny();
  const showCard=debitCard==='issued'||(debitCard==='revoked'&&!!(await primary.prepare(pastDebitSQL).bind(session.id,bank).first())?.ever_issued);
  const debitCardRef=showCard?(await sha256Token(JSON.stringify(['xile-partner-debit-display/1',bank,session.id]))).slice(-6).toUpperCase():null;
  const credit=row?await primary.prepare(creditStateSQL).bind(session.id,bank).first():null;
  const creditCard=credit?.admin==='revoke'?'revoked':credit?.admin==='issue'||credit?.self?'issued':'unclaimed';
  const creditCardRef=creditCard==='issued'||creditCard==='revoked'&&(credit?.self||credit?.prior)?
   (await sha256Token(JSON.stringify(['xile-partner-credit-display/1',bank,session.id]))).slice(-6).toUpperCase():null;
  const status=(intent==='claim-debit-card'&&debitCard!=='issued'||intent==='claim-credit-card'&&creditCard!=='issued')?409:200;
  return json({bank,opened:!!row,...(row?{balance:0}:{}),depositsEnabled:false,creditEnabled:false,debitCard,debitCardRef,cardPaymentsEnabled:false,creditCard,creditCardRef,creditLimit:0,creditSpendingAvailable:false},status);
 }catch{return deny('UNAVAILABLE',503);}
}
const HARD_CSS=`
#xd-bank-directory .xd-card-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr));gap:1rem}
#xd-bank-directory .xd-directory-previews{margin:1.15rem 0}#xd-bank-directory .xd-directory-previews h3{margin-bottom:.15rem}
#xd-bank-directory .xd-virtual-card{--x:#ffeed0;--bg:#123e34;--end:#256e58;display:grid;grid-template-rows:auto .9fr auto auto;gap:.42rem;isolation:isolate;position:relative;overflow:hidden;box-sizing:border-box;width:min(100%,28rem);min-height:10rem;aspect-ratio:1.63;margin:.65rem 0 .5rem;padding:clamp(.85rem,4vw,1.25rem);color:#fff;background:radial-gradient(circle at 96% 0%,#ffffff44,transparent 55%),linear-gradient(135deg,var(--bg),var(--end));border:1px solid var(--end);border-radius:1.15rem;box-shadow:0 12px 28px #0f22132b;font-variant-numeric:tabular-nums}
#xd-bank-directory .xd-card-grid .xd-virtual-card{width:100%}
#xd-bank-directory .xd-virtual-card:before{content:"";position:absolute;z-index:-1;right:-13%;bottom:-42%;width:80%;aspect-ratio:1;border:1px solid #fff5;border-radius:50%;box-shadow:0 0 0 12px #fff1,0 0 0 25px #fff2,0 0 0 38px #fff1}
#xd-bank-directory .xd-virtual-card[data-bank=wangxian]{--bg:#172957;--end:#366482;--x:#ccf3ff}
#xd-bank-directory .xd-virtual-card[data-bank=xueyang]{--bg:#362036;--end:#75465e;--x:#ffdcde}
#xd-bank-directory .xd-virtual-card header,#xd-bank-directory .xd-virtual-card footer{display:flex;align-items:center;justify-content:space-between;gap:.55rem;flex-wrap:wrap;background:none;border:none;padding:0;color:inherit}
#xd-bank-directory .xd-virtual-card header strong{font-size:1.13rem}#xd-bank-directory .xd-card-mark{display:inline-grid;place-items:center;inline-size:2.1rem;block-size:2.1rem;border:1px solid #fff5;border-radius:.65rem;background:#fff2;color:var(--x);font-weight:800}
#xd-bank-directory .xd-virtual-card .xd-card-type{letter-spacing:.13em;color:var(--x)}#xd-bank-directory .xd-virtual-card p{margin:0}
#xd-bank-directory .xd-virtual-card [data-card-ref]{font-size:.9rem}#xd-bank-directory .xd-virtual-card [data-card-status]{border:1px solid #fff6;border-radius:999px;padding:.12rem .45rem;font-size:.75rem}
#xd-bank-directory .xd-virtual-card small{font-size:.73rem;color:var(--x)}
#xd-bank-directory .xd-card-link{display:flex;justify-content:space-between;align-items:center;min-height:2.65rem;padding:.35rem .63rem;border-radius:.6rem;text-decoration:none;border:1px solid #b4c7bc;color:#173d30;background:white}
#xd-bank-directory,#xd-credit-panel{margin:1.15rem 0}#xd-bank-directory h2,#xd-credit-panel h2{margin-block:.3rem .7rem}
.xd-bank-grid{display:flex;gap:.55rem;flex-wrap:wrap;margin:.65rem 0}
.xd-bank-grid a,.xd-bank-links a{color:#173d30;border:1px solid #8caa9c;border-radius:.65rem;display:inline-flex;align-items:center;min-height:2.65rem;padding:.25rem .75rem;text-decoration:none;background:#fff}
.xd-bank-grid a[aria-current=current],.xd-bank-links a[aria-current=true]{color:#fff;background:#214438;border-color:#214438}
.xd-bank-links{display:flex;gap:.55rem;flex-wrap:wrap}
.xd-bank-panel{background:#fff;color:#1b3027;border:1px solid #b4c7bc;border-radius:1rem;padding:clamp(.8rem,3vw,1.35rem);margin-top:1rem}
.xd-bank-panel dt{font-weight:700;margin-top:.75rem}.xd-bank-panel dd{margin:.15rem 0 .55rem;overflow-wrap:anywhere}
.xd-bank-panel a{color:#163f30}.xd-bank-state{display:inline-block;padding:.15em .55em;background:#e7eee9;color:#244839;border-radius:.4rem;font-weight:700}
#xd-credit-panel section{padding:.8rem 0;border-block-start:1px solid #b4c7bc;margin-top:.75rem}
#xd-credit-panel [hidden]{display:none}#xd-credit-panel input{display:block;margin-block:.3rem;width:min(100%,20rem)}
#xd-credit-panel button{min-height:2.65rem;font:inherit}#xd-credit-panel ul{padding-left:1.25rem;overflow-wrap:anywhere}
`;
const link=(id,service='deposit')=>'/bank/'+id+'/'+service+(service==='credit'?'#xd-credit-panel':service==='loan'?'#xd-bank-loans':'#xd-bank-directory');
function creditMain(s){
 const m=/<main(?:\s[^>]*)?>([\s\S]*?)<\/main>/i.exec(s??'');
 if(!m||!['credit-status','refresh-credit','apply-credit','repay-credit','credit-history'].every(id=>m[1].includes('id="'+id+'"'))||/<script\b/i.test(m[1]))return null;
 return m[1].replace(/<h1>[^<]*<\/h1>/i,'<h2>原耽银行信用卡</h2>');
}
const mark={yuandan:'原',wangxian:'羡',xueyang:'洋'};
function cardArt(bank, managed=false){
 return '<article class="xd-virtual-card" '+(managed?'data-partner-debit-card ':'')+'data-bank="'+bank+'" data-mode="preview" aria-label="'+names[bank]+'游戏银行卡">'+
  '<header><strong>'+names[bank]+'</strong><span aria-hidden="true" class="xd-card-mark">'+mark[bank]+'</span></header>'+
  '<p class="xd-card-type">游戏银行卡</p><p data-card-ref>'+(managed?'领取后显示凭证编号':'凭证编号仅对持卡人显示')+'</p>'+
  '<footer><span data-card-status>'+(managed?'未领取 · 样式预览':'样式预览')+'</span><small>喜乐世界 · 非支付卡</small></footer></article>';
}
function nativeLoanContents(s){
 const main=/<main(?:\s[^>]*)?>([\s\S]*?)<\/main>/i.exec(s??'');
 const dialog=/<dialog\b[^>]*id="loan-dialog"[^>]*>[\s\S]*?<\/dialog>/i.exec(s??'');
 if(!main||!dialog||!['loan-quote-form','loan-payment-form','loan-dashboard'].every(id=>main[1].includes('id="'+id+'"')))return null;
 const core=main[1].split('<section id="xile-partner-loans"')[0];
 if(/<script\b/i.test(core+dialog[0]))return null;
 return core.replace(/<h1([^>]*)>([^<]*)<\/h1>/i,'<h2$1>$2</h2>')+dialog[0];
}
export function directoryHtml(bank,service,legacyCredit=null,isDirectory=false,nativeLoan=null){
 const tabs=Object.entries(names).map(([id,label])=>'<a href="'+link(id,service)+'"'+(bank===id?' aria-current="current"':'')+'>'+label+'</a>').join('');
 const actions=['deposit','credit','loan'].map((s,i)=>'<a href="'+link(bank,s)+'"'+(service===s?' aria-current="true"':'')+'>'+['账户与存款','信用卡','贷款'][i]+'</a>').join('');
 const previews=isDirectory?'<section class="xd-directory-previews" aria-labelledby="xd-preview-title"><h3 id="xd-preview-title">银行地图册</h3><div class="xd-card-grid">'+Object.entries(names).map(([id,label])=>'<div>'+cardArt(id)+'<a class="xd-card-link" href="'+(id==='yuandan'?'/bank/yuandan/deposit#bank-dashboard':link(id))+'">'+(id==='yuandan'?'查看原耽账户':'开户或领取银行卡')+'<span class="xd-card-arrow" aria-hidden="true">↗</span></a><a class="xd-card-link" href="'+link(id,'loan')+'">贷款<span class="xd-card-arrow" aria-hidden="true">↗</span></a></div>').join('')+'</div></section>':'';
 let body;
 if(service==='loan'){
  body='<section id="xd-bank-loans" class="xd-bank-panel">'+(bank==='yuandan'?(nativeLoan??'<h2>原耽银行分期贷款</h2><a href="/loan">打开原贷款页</a>'):'<div id="xile-partner-loans" data-loan-bank="'+bank+'"><h2>'+names[bank]+' · 游戏贷款</h2><p>仅在游戏内使用联邦币。</p><a href="'+link(bank,'deposit')+'">查看本行账户</a></div>')+'</section>';
 }else if(bank==='yuandan'){
  body=service==='credit'?
   '<section id="xd-credit-panel" class="xd-bank-panel" aria-label="原耽银行信用卡">'+(legacyCredit??'<h2>信用卡服务暂时加载失败</h2><p>请重试，或打开兼容的<a href="/credit">原耽银行信用卡页面</a>。</p>')+'</section>':
   '<div class="xd-bank-panel"><strong>原耽银行 · 现行服务</strong><dl><dt>存款</dt><dd>活期存款目前不计息，可存入或取回钱包。</dd><dt>信用卡</dt><dd>虚拟信用卡现行规则和旧合同保持不变。</dd></dl><a href="/bank/yuandan/loan#xd-bank-loans">查看原耽银行分期贷款</a></div>';
 }else{
  const p=products[bank];
  body='<section id="'+(service==='credit'?'xd-credit-panel':'xd-bank-products')+'" class="xd-bank-panel"><h2>'+names[bank]+(service==='credit'?'信用卡':'账户与存款')+'</h2><span class="xd-bank-state">筹备中 · 非生效合同</span><p>存款条件和信用卡尚未生效。开户不迁移原耽银行的账户或余额。</p>'+
    (service==='credit'?'<div data-partner-credit="'+bank+'">'+cardArt(bank,true).replaceAll('游戏银行卡','游戏信用凭证')+'<p role="status" aria-live="polite">核对信用凭证状态中…</p><button type="button" hidden>领取游戏信用凭证</button><a href="/account#desk" data-credit-login hidden>去登录</a> <a href="'+link(bank,'deposit')+'">本行账户</a></div><dl><dt>拟定授信及还款条件</dt><dd>'+p.credit+'</dd></dl>':'<dl><dt>拟定存款利率及期限</dt><dd>'+p.deposit+'</dd><dt>拟定起存</dt><dd>'+p.minimum+'</dd><dt>拟定提前支取</dt><dd>'+p.early+'</dd></dl><div data-partner-opening="'+bank+'"><h3>账户与银行卡</h3>'+cardArt(bank,true)+'<p role="status" aria-live="polite">正在核对登录状态…</p><button type="button" hidden>仅开立空账户</button><a href="/account#desk" data-account-login hidden>去登录</a></div>')+'</section>';
 }
 return '<section id="xd-bank-directory" aria-labelledby="xd-bank-directory-title"><h2 id="xd-bank-directory-title">选择银行</h2><p>仅服务喜乐站内虚拟联邦币，不涉及真实货币。</p><nav class="xd-bank-grid" aria-label="可选银行">'+tabs+'</nav>'+previews+'<nav class="xd-bank-links" aria-label="'+names[bank]+'业务">'+actions+'</nav>'+body+'</section>';
}
const tag=(url,path)=>new URL(path,ORIGIN).href;
export function createBankDirectory({fetchOrigin=fetch,Rewriter=HTMLRewriter}={}){
 return async function handler(req,env={}){
  const u=new URL(req.url);
  if(u.origin!==PUBLIC)return new Response(null,{status:404});
  const accountPath=Object.keys(products).find(id=>u.pathname==='/bank/'+id+'/account');
  if(accountPath)return partnerAccount(req,env.ACCOUNTS,accountPath);
  if(!['GET','HEAD'].includes(req.method))return new Response(null,{status:404});
  if(u.pathname==='/bank/partner-credit-v1.js')return new Response(req.method==='HEAD'?null:CREDIT_JS,{headers:{'content-type':'text/javascript; charset=UTF-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
  if(u.pathname==='/bank/partner-opening-v1.js')return new Response(req.method==='HEAD'?null:JS,{headers:{'content-type':'text/javascript; charset=UTF-8','cache-control':'public,max-age=120','x-content-type-options':'nosniff'}});
  if(u.pathname==='/bank/partner-loan-tab-v1.js')return new Response(req.method==='HEAD'?null:PARTNER_LOAN_JS,{headers:{'content-type':'text/javascript; charset=UTF-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
  if(u.pathname==='/bank/directory-v5.css'||u.pathname==='/bank-directory-v1.css')return new Response(req.method==='HEAD'?null:HARD_CSS,{headers:{'content-type':'text/css; charset=UTF-8','cache-control':'public,max-age=120'}});
  const parts=u.pathname.split('/');
  const valid=parts.length===4&&parts[0]===''&&parts[1]==='bank'&&Object.hasOwn(names,parts[2])&&['deposit','credit','loan'].includes(parts[3]);
  if(!valid&&!['/bank','/bank.html','/bank/'].includes(u.pathname))return new Response(null,{status:404});
  const bank=valid?parts[2]:'yuandan',service=valid?parts[3]:'deposit';
  const bin=await fetchOrigin(tag(u,'/bank'),{method:req.method,headers:{accept:'text/html'},redirect:'follow'});
  if(req.method==='HEAD'||!bin.ok||!bin.headers.get('content-type')?.includes('text/html'))return bin;
  let legacyCredit=null,nativeLoan=null;
  if(bank==='yuandan'&&service==='loan'){
   const page=await fetchOrigin(tag(u,'/loan'),{headers:{accept:'text/html'},redirect:'follow'}).catch(()=>null);
   if(page?.ok&&page.headers.get('content-type')?.includes('text/html'))nativeLoan=nativeLoanContents(await page.text());
  }
  if(bank==='yuandan'&&service==='credit'){
   const cr=await fetchOrigin(tag(u,'/credit'),{headers:{accept:'text/html'},redirect:'follow'}).catch(()=>null);
   if(cr?.ok&&cr.headers.get('content-type')?.includes('text/html'))legacyCredit=creditMain(await cr.text());
  }
  const headers=new Headers(bin.headers);
  headers.set('cache-control','private, no-store');headers.delete('content-length');headers.delete('etag');headers.delete('set-cookie');
  const rewrite=new Rewriter()
   .on('title',{element(e){e.setInnerContent('银行｜喜乐便利店');}})
   .on('link[href^="bank.css"]',{element(e){const href=e.getAttribute('href');if(href)e.setAttribute('href','/'+href);}})
   .on('a[href="account.html#desk"]',{element(e){e.setAttribute('href','/account#desk');}})
   .on('meta[name="description"]',{element(e){e.setAttribute('content','喜乐站内银行目录、虚拟联邦币存款、信用卡和贷款服务。');}})
   .on('head',{element(e){e.append('<link rel="stylesheet" href="/bank/directory-v5.css">'+(legacyCredit?'<script defer src="/credit.js?v=2"></script>':'')+(nativeLoan?'<link rel="stylesheet" href="/loan.css?v=1"><script defer src="/loan.js?v=1"></script>':'')+(service==='loan'&&bank!=='yuandan'?'<script defer src="/bank/partner-loan-tab-v1.js"></script>':'')+(bank!=='yuandan'&&service==='credit'?'<script defer src="/bank/partner-credit-v1.js"></script>':'')+(bank!=='yuandan'&&service==='deposit'?'<script defer src="/bank/partner-opening-v1.js?v=4"></script>':''),{html:true});}})
   .on('#bank-title',{element(e){e.setInnerContent('银行');}})
   .on('.bank-hero p',{element(e){if(e.getAttribute('class')!=='bank-kicker')e.setInnerContent('选择一家银行，办理存款、信用卡与贷款。');}})
   .on('.bank-services',{element(e){e.remove();}})
   .on('header a[href="/credit"]',{element(e){e.remove();}})
   .on('.bank-footer .bank-shell span',{element(e){e.setInnerContent('银行 · 喜乐便利店');}})
   .on('.bank-hero',{element(e){e.after(directoryHtml(bank,service,legacyCredit,!valid,nativeLoan),{html:true});}});
  if(bank!=='yuandan'||service!=='deposit')
   for(const selector of ['script[src^="bank.js"]','script[src^="/bank.js"]','#bank-status','#bank-unauth','#bank-retry','#bank-dashboard','noscript'])
    rewrite.on(selector,{element(e){e.remove();}});
  if(bank==='yuandan'&&service==='deposit')rewrite.on('script[src^="bank.js"]',{element(e){const src=e.getAttribute('src');if(src)e.setAttribute('src','/'+src);}});
  return rewrite.transform(new Response(bin.body,{status:bin.status,headers}));
 };
}
export default {fetch(req,env){return createBankDirectory()(req,env);}};
