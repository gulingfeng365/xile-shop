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
  if(!data.debitCardRef){card.querySelector('[data-card-ref]').textContent='尚未开卡';card.querySelector('[data-card-status]').textContent=data.debitCard==='revoked'?'领取已被停用':'未领取 · 样式预览';}
  if(data.debitCardRef){card.querySelector('[data-card-ref]').textContent='•••• '+data.debitCardRef;card.querySelector('[data-card-status]').textContent=data.debitCard==='revoked'?'已撤销':'已领取';}
  button.dataset.action=data.opened?'claim-debit-card':'open-zero-account';
  button.textContent=data.opened?'领取银行卡':'开立账户';
  if(data.opened){say(data.debitCard==='issued'?'银行卡已领取。':data.debitCard==='revoked'?'银行卡已由站长撤销，不能自行重新领取。':'账户已开立，可领取一张本行银行卡。');}
  else say('尚未开户。开户不会转移联邦币，不会签署存款或信用卡合同。');
 if(action&&data.opened)document.dispatchEvent(new Event('xile-partner-bank-account-ready'));
 }catch{say('暂时无法核对合作银行账户，请稍后刷新。');}
 finally{pending=false;button.disabled=false;}
 }
 button.addEventListener('click',()=>load(button.dataset.action));void load();
})();
`;
const PARTNER_LOAN_JS="(()=>{const node=document.getElementById('xile-partner-loans');if(!node)return;\nconst api='/api/world/partner-loans',names={wangxian:'忘羡银行',xueyang:'薛洋银行'},pending=new Map();\nconst el=(t,s)=>{const n=document.createElement(t);if(s!==undefined)n.textContent=s;return n};\nconst tip=el('p');tip.setAttribute('role','status');\nconst listing=el('div');node.append(tip,listing);\nasync function load(){try{\n const res=await fetch(api,{cache:'no-store'}),data=await res.json();\n if(!res.ok){tip.textContent=data.error;return}\n listing.replaceChildren();\n for(const b of data.banks.filter(b=>b.bank_id===node.dataset.loanBank)){const group=el('section');group.append(el('h3',names[b.bank_id]));\n group.append(el('p',!b.opened?'请先在银行目录开通该行账户。':!b.available?'已开户；条款或放贷资金尚未启用。':'本期总利率 '+(b.total_rate_bp/100).toFixed(2)+'%，最高本金 '+b.max_principal+' 联邦币。'));\n if(b.opened&&b.available&&!data.loans.some(l=>l.bank_id===b.bank_id&&l.outstanding>0)){control(group,'申请贷款',b.max_principal,a=>{const due=a+Math.ceil(a*b.total_rate_bp/10000);if(!confirm('向'+names[b.bank_id]+'借入 '+a+' 联邦币，合计应还 '+due+' 联邦币。确认？'))return null;\n return {action:'borrow',bankId:b.bank_id,amount:a,revision:b.revision,acceptTotal:due}})}\n for(const l of data.loans.filter(l=>l.bank_id===b.bank_id)){group.append(el('p','贷款本金 '+l.principal+'，剩余应还 '+l.outstanding+' 联邦币。'));\n if(l.outstanding>0)control(group,'还款',l.outstanding,a=>confirm('向'+names[b.bank_id]+'归还 '+a+' 联邦币？')?{action:'repay',bankId:b.bank_id,amount:a,loanId:l.id}:null);}\n listing.append(group);}\n}catch{tip.textContent='暂时无法读取贷款状态，请稍后重试。'}}\nfunction control(root,label,max,make){const f=el('form'),input=el('input');input.type='number';input.min=1;input.step=1;input.max=max;input.required=true;input.setAttribute('aria-label',label+'金额');const btn=el('button',label);btn.type='submit';f.append(input,btn);root.append(f);\nf.addEventListener('submit',async e=>{e.preventDefault();const a=input.valueAsNumber;if(!Number.isSafeInteger(a)||a<1||a>max)return;const body=make(a);if(!body)return;\nconst key=JSON.stringify(body);body.requestId=pending.get(key)||crypto.randomUUID();pending.set(key,body.requestId);btn.disabled=true;\ntry{const r=await fetch(api,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});const v=await r.json();tip.textContent=v.ok?'已完成。':v.error;if(v.ok){pending.delete(key);await load()}}\ncatch{tip.textContent='状态未确认，可保留原金额重试。'}finally{btn.disabled=false}})}\nload();\n})();";
const CREDIT_JS="(()=>{\nconst area=document.querySelector('[data-partner-credit]');if(!area)return;\nconst bank=area.dataset.partnerCredit,status=area.querySelector('[role=status]'),card=area.querySelector('[data-partner-debit-card]'),button=area.querySelector('[data-credit-claim]'),login=area.querySelector('[data-credit-login]'),terms=area.querySelector('[data-credit-terms]'),form=area.querySelector('form'),amount=form.querySelector('input'),submit=form.querySelector('button'),fmt=new Intl.NumberFormat('zh-CN');\nlet busy=false,pending=null;\nconst path='/bank/'+bank+'/credit-state',money=n=>fmt.format(n)+' 联邦币';\nasync function request(path,payload){\n const r=await fetch(path,{cache:'no-store',credentials:'same-origin',...(payload?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)}:{})});\n return [r,await r.json()];\n}\nfunction showState(x){\n const c=x.card;terms.textContent=!c?.active?'额度为本行存款的 20%，向下取整；每周一 00:00（UTC+8）复核。本期无利息。':\n  '授信额度 '+money(c.limit)+'；可用额度 '+money(c.available)+'；应还 '+money(c.debt)+'。每周一 00:00（UTC+8）复核，本期无利息。';\n form.hidden=!(c?.debt>0);\n if(c?.debt>0)amount.max=String(c.debt);\n if(!x.opened)status.textContent='请先在本行账户页开户。';\n else if(c?.active&&!x.funded)status.textContent='已申领；本行授信资金尚未到位，目前不能刷信用卡。';\n else if(c?.active)status.textContent=c.canPurchase?'信用卡可用。':'当前没有可用额度。';\n else status.textContent='开卡后按本行存款计算初始额度。';\n}\nasync function load(claim=false){\n if(busy)return;busy=true;button.disabled=true;\n try{\n  const [r,d]=await request('/bank/'+bank+'/account',claim?{action:'claim-credit-card'}:null);\n  if(r.status===401){login.hidden=false;status.textContent='登录并开立本行账户后，可申领信用卡。';return;}\n  if(!r.ok||d.bank!==bank)throw Error(d.error||'暂时无法核对卡片。');\n  login.hidden=true;const st=d.creditCard;card.dataset.mode=d.creditCardRef?'owned':'preview';\n  card.querySelector('[data-card-status]').textContent=st==='issued'?'信用卡 · 已申领':st==='revoked'?'信用卡 · 已撤销':'信用卡 · 未申领';\n  card.querySelector('[data-card-ref]').textContent=d.creditCardRef?'•••• '+d.creditCardRef:'尚未开卡';\n  button.hidden=!d.opened||st!=='unclaimed';\n  const [r2,x]=await request(path);if(!r2.ok||!x.ok||x.bank!==bank)throw Error(x.error||'暂时无法核对授信账本。');\n  showState(x);\n  if(st==='revoked')status.textContent='信用卡已撤销；已产生的欠款仍可还。';\n }catch(e){status.textContent=e.message||'暂时无法核对信用卡，请稍后刷新。';}finally{busy=false;button.disabled=false;}\n}\nbutton.addEventListener('click',()=>load(true));\nform.addEventListener('submit',async e=>{\n e.preventDefault();if(busy)return;\n const a=amount.valueAsNumber;if(!Number.isSafeInteger(a)||a<1)return;\n if(pending&&pending.amount!==a){status.textContent='上一笔结果未确认，请按原金额重试。';return;}\n if(!pending&&!window.confirm('用钱包向本行还款 '+money(a)+'？'))return;\n pending??={amount:a,requestId:crypto.randomUUID()};busy=true;submit.disabled=true;\n try{\n  const [r,x]=await request(path,pending);\n  if(!r.ok||!x.ok){if(r.status<500)pending=null;throw Error(x.error||'结果未确认，请按原金额重试。');}\n  showState(x);status.textContent='已还款 '+money(x.receipt.amount)+'。';amount.value='';pending=null;\n }catch(x){status.textContent=x.message+(pending?' 按原金额重试不会重复扣款。':'');}finally{busy=false;submit.disabled=false;}\n});\nload();\n})();";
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

.xd-deposit-tools[hidden]{display:none!important}
.xd-deposit-tools form{display:flex;align-items:end;gap:.55rem;flex-wrap:wrap}
.xd-deposit-tools label{display:grid;gap:.35rem;min-width:0}
.xd-deposit-tools input{max-width:100%;box-sizing:border-box;min-height:2.5rem;inline-size:min(100%,12rem)}
.xd-deposit-tools button{min-height:2.75rem}


#xd-bank-directory .xd-bank-rates{margin:.45rem 0 .75rem;max-width:44rem;border:1px solid #cedbd3;border-radius:.65rem;padding:.25rem .7rem;background:#fff9}
#xd-bank-directory .xd-bank-rates summary{cursor:pointer;line-height:2.35;font-weight:650}
#xd-bank-directory .xd-bank-rates dl{display:grid;gap:.45rem;margin:.25rem 0 .65rem}
#xd-bank-directory .xd-bank-rates dl div{display:grid;grid-template-columns:minmax(4rem,auto) 1fr;gap:.8rem}
#xd-bank-directory .xd-bank-rates dl dd{margin:0}
#xd-bank-directory .bank-plastic.xd-issuer-credit .bank-plastic-chip{filter:saturate(.65) brightness(1.06)}
#xd-bank-directory .bank-plastic.xd-issuer-credit .bank-plastic-mark{border-top:1px solid #f0dcb03b;padding-top:.3rem}

#xd-bank-directory .bank-plastic.xd-partner-card{position:relative;isolation:isolate;box-sizing:border-box;width:min(100%,25rem);max-width:100%;margin:.65rem 0 .5rem}
#xd-bank-directory .bank-plastic.xd-partner-card[data-bank=wangxian]{background:radial-gradient(at 17% 13%,#466965,#274b49 76%);border-color:#40625b}
#xd-bank-directory .bank-plastic.xd-partner-card[data-bank=xueyang]{background:radial-gradient(at 17% 13%,#72505a,#4d303f 76%);border-color:#6e4d56}
#xd-bank-directory .xd-partner-card .xd-card-engraving{position:absolute;inset:0;width:100%;height:100%;color:#f2ddba;pointer-events:none;z-index:-1;opacity:.4}
#xd-bank-directory .xd-partner-card .xd-partner-card-status{margin-left:.5rem;letter-spacing:0;font-size:inherit;white-space:normal}


.bank-hero.xd-bank-home-hero{padding-block:clamp(1.1rem,3vw,2rem);min-height:0;margin-block-end:0}
#xd-bank-directory .xd-bank-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.4rem}
#xd-bank-directory .xd-bank-grid a{min-width:0;min-height:44px;display:grid;place-items:center;text-align:center;overflow-wrap:anywhere;padding:.3rem}
#xd-bank-directory .xd-bank-links{display:flex;gap:.5rem;flex-wrap:wrap;margin:.45rem 0 .75rem}
#xd-bank-directory .xd-bank-links a{min-height:44px;display:inline-flex;align-items:center;padding:0 .65rem}


#xd-bank-directory .xd-card-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr));gap:1rem}
#xd-bank-directory .xd-directory-previews{margin:1.15rem 0}#xd-bank-directory .xd-directory-previews h3{margin-bottom:.15rem}
#xd-bank-directory .xd-virtual-card{--x:#ffeed0;--bg:#123e34;--end:#256e58;display:grid;grid-template-rows:auto .9fr auto auto;gap:.42rem;isolation:isolate;position:relative;overflow:hidden;box-sizing:border-box;width:min(100%,28rem);min-height:10rem;aspect-ratio:1.63;margin:.65rem 0 .5rem;padding:clamp(.85rem,4vw,1.25rem);color:#fff;background:radial-gradient(circle at 96% 0%,#ffffff44,transparent 55%),linear-gradient(135deg,var(--bg),var(--end));border:1px solid var(--end);border-radius:1.15rem;box-shadow:0 12px 28px #0f22132b;font-variant-numeric:tabular-nums}
#xd-bank-directory .xd-card-grid .xd-virtual-card{width:100%}
#xd-bank-directory .xd-virtual-card:before{content:"";position:absolute;z-index:-1;right:-13%;bottom:-42%;width:80%;aspect-ratio:1;border:1px solid #fff5;border-radius:50%;box-shadow:0 0 0 12px #fff1,0 0 0 25px #fff2,0 0 0 38px #fff1}

#xd-bank-directory .xd-virtual-card[data-bank=wangxian]{--bg:#10282a;--end:#527b77;--x:#cedfce;background:radial-gradient(ellipse at 90% 24%,#41888788,transparent 47%),linear-gradient(128deg,#0b211f,#173435 58%,#224b4b);box-shadow:0 9px 24px #1b403330}
#xd-bank-directory .xd-virtual-card[data-bank=xueyang]{--bg:#211823;--end:#9c6a73;--x:#f5cbad;background:radial-gradient(ellipse at 97% 91%,#9d545a65,transparent 53%),linear-gradient(132deg,#17141e,#331c2a 62%,#5b333e);box-shadow:0 9px 24px #401b2f30}
#xd-bank-directory .xd-virtual-card:is([data-bank=wangxian],[data-bank=xueyang]):before{display:none}
#xd-bank-directory .xd-card-engraving{position:absolute;inset:0;width:100%;height:100%;color:var(--x);pointer-events:none;z-index:-1;opacity:.65}
#xd-bank-directory .xd-virtual-card:is([data-bank=wangxian],[data-bank=xueyang]) header strong{font-family:"Songti SC","Noto Serif CJK SC","Source Han Serif SC",serif;letter-spacing:.1em;font-weight:700;text-shadow:0 2px 4px #0006}
#xd-bank-directory .xd-virtual-card[data-bank=wangxian] .xd-card-mark{transform:rotate(-5deg);border-radius:.25rem;border:1px solid #b9ddd3;background:#d5ece014;box-shadow:inset 0 0 0 2px #163732}
#xd-bank-directory .xd-virtual-card[data-bank=xueyang] .xd-card-mark{border-radius:.14rem .7rem .14rem .7rem;border:1px solid #dcad92;background:#e4b39a17;box-shadow:inset 0 0 0 2px #492939}
#xd-bank-directory .xd-virtual-card:is([data-bank=wangxian],[data-bank=xueyang]) [data-card-ref]{letter-spacing:.045em;font-variant-numeric:tabular-nums}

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
const bankArt={
 wangxian:'<svg viewBox="0 0 480 300" aria-hidden="true" class="xd-card-engraving"><g fill="none" stroke="currentColor" stroke-width="1"><path d="M133 249c64-118 117-82 150-150s88-68 220-25M158 265c58-92 94-76 129-149s112-70 226-27M187 270c49-74 83-65 117-139s112-68 196-40M217 274c48-71 73-60 101-122s112-76 186-39M257 281c47-65 73-66 95-116s65-65 156-40M286 293c49-70 74-69 94-117s62-50 123-43M318 298c44-63 62-72 91-105s61-39 95-49" opacity=".58"/><path d="M-24 263c122-18 212 18 321-33 64-30 127-45 211-24M-28 277c136-22 206 19 336-35 53-25 117-40 201-21M-25 292c143-25 211 15 345-38 68-27 117-35 181-18" opacity=".36"/><circle cx="348" cy="94" r="46" opacity=".28"/><circle cx="348" cy="94" r="55" opacity=".14"/></g></svg>',
 xueyang:'<svg viewBox="0 0 480 300" aria-hidden="true" class="xd-card-engraving"><g fill="none" stroke="currentColor" stroke-width="1"><path d="M490 23 250 300H355L490 146zM471 5 226 290M457 0 205 293M442 0 191 297M421 0 174 295M495 50 279 299M497 71 300 300M499 91 319 300M504 110 339 300M548 139 402 300M525 139 383 300" opacity=".5"/><path d="M388 81 481 175 388 269 295 175zM388 99 464 175 388 252 312 175zM388 115 449 175 388 235 328 175z" opacity=".35"/></g></svg>'
};
const PARTNER_DEPOSIT_JS="(()=>{const root=document.querySelector('[data-partner-deposits]');if(!root)return;\nconst bankId=root.dataset.partnerDeposits,api='/api/world/partner-deposits',form=root.querySelector('form'),amount=form.querySelector('input'),msg=root.querySelector('[data-deposit-message]'),funds=root.querySelector('[data-deposit-funds]'),buttons=Array.from(form.querySelectorAll('button')),fmt=new Intl.NumberFormat('zh-CN');\nlet pending=null,busy=false,verified=false;\nconst set=()=>{for(const b of buttons)b.disabled=busy||!verified;};\nasync function load(payload){\n if(busy)return;busy=true;set();\n try{\n  const r=await fetch(api,{cache:'no-store',credentials:'same-origin',...(payload?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)}:{})});\n  if(r.status===401){verified=false;msg.textContent='登录并开户后可存取款。';root.hidden=false;return;}\n  const v=await r.json();if(!r.ok||!v.ok){if(r.status<500)pending=null;throw Error(v.error||'暂未核实存款状态。');}\n  const b=v.banks.find(d=>d.bankId===bankId);if(!b||!Number.isSafeInteger(b.balance)||!Number.isSafeInteger(v.wallet))throw Error('存款状态不完整。');\n  verified=b.available===true&&b.opened===true;root.hidden=false;\n  funds.textContent='本行活期存款 '+fmt.format(b.balance)+'；钱包 '+fmt.format(v.wallet)+' 联邦币。';\n  if(payload){pending=null;amount.value='';msg.textContent=(payload.action==='deposit'?'已存入 ':'已取出 ')+fmt.format(payload.amount)+' 联邦币。';}\n  else msg.textContent=verified?'活期不计息，可随时存取。':'开立本行账户后即可存取款。';\n }catch(e){if(!payload)verified=false;root.hidden=false;msg.textContent=(e.message||'暂未核实存款状态。')+(pending?' 保留原金额重试，不会重复扣款。':'');}\n finally{busy=false;set();}\n}\nform.addEventListener('submit',e=>{e.preventDefault();if(!verified||busy)return;const action=e.submitter?.value,a=amount.valueAsNumber;\n if(!['deposit','withdraw'].includes(action)||!Number.isSafeInteger(a)||a<1||a>100000000){msg.textContent='请输入有效的正整数金额。';return;}\n if(pending&&(pending.action!==action||pending.amount!==a)){msg.textContent='上一笔未确认，请用相同金额和操作重试。';return;}\n if(!pending&&!window.confirm((action==='deposit'?'存入 ':'取出 ')+fmt.format(a)+' 联邦币，确认？'))return;\n pending??={action,bankId,amount:a,requestId:crypto.randomUUID()};load(pending);\n});\ndocument.addEventListener('xile-partner-bank-account-ready',()=>load());load();\n})();";
const depositPanel=bank=>'<div class="xd-deposit-tools" data-partner-deposits="'+bank+'" hidden><p data-deposit-funds></p><p role="status" data-deposit-message></p><form><label>金额（联邦币）<input type="number" min="1" max="100000000" step="1" inputmode="numeric" required></label><button type="submit" value="deposit" disabled>存入</button><button type="submit" value="withdraw" disabled>取出</button></form></div>';
const NATIVE_CREDIT_CARD_JS=`
(()=>{const card=document.querySelector('[data-native-credit-card]'),number=document.getElementById('credit-number'),pane=document.getElementById('credit-card-section');if(!card||!number||!pane)return;
 const label=card.querySelector('[data-card-ref]'),status=card.querySelector('[data-card-status]');
 function sync(){const m=pane.hidden?null:number.textContent.trim().match(/(\\d{4})$/);const value=m?'•••• '+m[1]:'尚未开卡', tag=m?'信用卡 · 已申领':'信用卡 · 卡样';if(label.textContent!==value)label.textContent=value;if(status.textContent!==tag)status.textContent=tag;card.dataset.mode=m?'owned':'preview';}
 const o=new MutationObserver(sync);o.observe(number,{subtree:true,characterData:true,childList:true});o.observe(pane,{attributes:true,attributeFilter:['hidden']});sync();
})();
`;
const RATE_LEDGER_YUANDAN='<details class="xd-bank-rates"><summary>原耽银行利率与费用</summary><dl><div><dt>活期存款</dt><dd>0% · 不计息</dd></div><div><dt>分期贷款</dt><dd>固定年利率 12% · 按剩余本金计息 · 4、8 或 12 周</dd></div><div><dt>信用卡</dt><dd>本期不计息 · 额度为本行银行卡存款的 20%（向下取整），每周一 00:00（UTC+8）复核</dd></div></dl></details>';
function cardArt(bank, managed=false,credit=false){
 const kind=credit?'信用卡':'银行卡';
 if(bank==='yuandan'&&credit)
  return '<article class="bank-plastic xd-partner-card xd-issuer-credit" data-bank="yuandan" data-native-credit-card data-mode="preview" aria-label="原耽银行信用卡"><span class="bank-plastic-decoration" aria-hidden="true"></span><span class="bank-plastic-name">原耽银行</span><span class="bank-plastic-chip" aria-hidden="true"></span><span class="bank-card-number" data-card-ref>尚未开卡</span><span class="bank-plastic-mark">FEDERAL COIN <span aria-hidden="true">✦</span><span class="xd-partner-card-status" data-card-status>信用卡 · 卡样</span></span></article>';
 if(Object.hasOwn(bankArt,bank))
  return '<article class="bank-plastic xd-partner-card'+(credit?' xd-issuer-credit':'')+'" '+(managed?'data-partner-debit-card ':'')+'data-bank="'+bank+'" data-mode="preview" aria-label="'+names[bank]+'游戏'+kind+'">'+
   bankArt[bank]+'<span class="bank-plastic-name">'+names[bank]+'</span>'+
   '<span class="bank-plastic-chip" aria-hidden="true"></span>'+
   '<span class="bank-card-number" data-card-ref>尚未开卡</span>'+
   '<span class="bank-plastic-mark">FEDERAL COIN <span aria-hidden="true">'+(bank==='wangxian'?'✦':'◆')+'</span><span class="xd-partner-card-status" data-card-status>'+ (credit?'信用卡 · 卡样':managed?'未领取 · 样式预览':'样式预览')+'</span></span></article>';
 return '<article class="xd-virtual-card" '+(managed?'data-partner-debit-card ':'')+'data-bank="'+bank+'" data-mode="preview" aria-label="'+names[bank]+'游戏银行卡">'+(bankArt[bank]??'')+
  '<header><strong>'+names[bank]+'</strong><span aria-hidden="true" class="xd-card-mark">'+mark[bank]+'</span></header>'+
  '<p class="xd-card-type">游戏银行卡</p><p data-card-ref>'+(managed?'尚未开卡':'凭证编号仅对持卡人显示')+'</p>'+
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
const hubLink=(bank,service)=>bank==='yuandan'&&service==='deposit'?'/bank':'/bank/'+bank+'/'+service;
export function directoryHtml(bank,service,legacyCredit=null,isDirectory=false,nativeLoan=null){
 const tabs=Object.entries(names).map(([id,label])=>'<a href="'+hubLink(id,service)+'"'+(bank===id?' aria-current="current"':'')+'>'+label+'</a>').join('');
 const actions=['deposit','credit','loan'].map((s,i)=>'<a href="'+hubLink(bank,s)+'"'+(service===s?' aria-current="true"':'')+'>'+['账户与存款','信用卡','贷款'][i]+'</a>').join('');
 let body;
 if(service==='loan'){
  body='<section id="xd-bank-loans" class="xd-bank-panel">'+(bank==='yuandan'?(nativeLoan??'<h2>原耽银行分期贷款</h2><a href="/loan">打开原贷款页</a>'):'<div id="xile-partner-loans" data-loan-bank="'+bank+'"><h2>'+names[bank]+' · 游戏贷款</h2><p>仅在游戏内使用联邦币。</p><a href="'+link(bank,'deposit')+'">查看本行账户</a></div>')+'</section>';
 }else if(bank==='yuandan'){
  body=service==='credit'?
   '<section id="xd-credit-panel" class="xd-bank-panel" aria-label="原耽银行信用卡">'+cardArt('yuandan',false,true)+(legacyCredit??'<h2>信用卡服务暂时加载失败</h2><p>请重试，或打开兼容的<a href="/credit">原耽银行信用卡页面</a>。</p>')+'</section>':
   RATE_LEDGER_YUANDAN;
 }else{
  const p=products[bank];
  body='<section id="'+(service==='credit'?'xd-credit-panel':'xd-bank-products')+'" class="xd-bank-panel"><h2>'+names[bank]+(service==='credit'?'信用卡':'账户与存款')+'</h2>'+(service==='credit'?'':'<details class="xd-bank-rates"><summary>存款利率</summary><p>活期存款不计息。以下定期方案尚未启用。</p></details>')+''+
    (service==='credit'?'<div data-partner-credit="'+bank+'">'+cardArt(bank,true,true)+'<p role="status" aria-live="polite">核对信用凭证状态中…</p><button type="button" data-credit-claim hidden>申领信用卡</button><a href="/account#desk" data-credit-login hidden>去登录</a> <a href="'+link(bank,'deposit')+'">本行账户</a><p data-credit-terms>额度按本行存款的 20% 计算；每周一复核。</p><form hidden><label>钱包还款金额 <input type="number" min="1" step="1" inputmode="numeric" required></label><button type="submit">还款</button></form></div>':'<dl><dt>拟定存款利率及期限</dt><dd>'+p.deposit+'</dd><dt>拟定起存</dt><dd>'+p.minimum+'</dd><dt>拟定提前支取</dt><dd>'+p.early+'</dd></dl><div data-partner-opening="'+bank+'">'+cardArt(bank,true)+'<p role="status" aria-live="polite">正在核对登录状态…</p><button type="button" hidden>开立账户</button><a href="/account#desk" data-account-login hidden>去登录</a></div>'+depositPanel(bank))+'</section>';
 }
 return '<section id="xd-bank-directory" aria-label="银行业务"><nav class="xd-bank-grid" aria-label="可选银行">'+tabs+'</nav>'+'<nav class="xd-bank-links" aria-label="'+names[bank]+'业务">'+actions+'</nav>'+body+'</section>';
}
const tag=(url,path)=>new URL(path,ORIGIN).href;
export function createBankDirectory({fetchOrigin=fetch,Rewriter=HTMLRewriter}={}){
 return async function handler(req,env={}){
  const u=new URL(req.url);
  if(u.origin!==PUBLIC)return new Response(null,{status:404});
  const accountPath=Object.keys(products).find(id=>u.pathname==='/bank/'+id+'/account');
  if(accountPath)return partnerAccount(req,env.ACCOUNTS,accountPath);
  if(!['GET','HEAD'].includes(req.method))return new Response(null,{status:404});
  if(u.pathname==='/bank/partner-deposit-v1.js')return new Response(req.method==='HEAD'?null:PARTNER_DEPOSIT_JS,{headers:{'content-type':'text/javascript; charset=UTF-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
  if(u.pathname==='/bank/yuandan-credit-card-v1.js')return new Response(req.method==='HEAD'?null:NATIVE_CREDIT_CARD_JS,{headers:{'content-type':'text/javascript; charset=UTF-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
  if(u.pathname==='/bank/partner-credit-v1.js')return new Response(req.method==='HEAD'?null:CREDIT_JS,{headers:{'content-type':'text/javascript; charset=UTF-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
  if(u.pathname==='/bank/partner-opening-v1.js')return new Response(req.method==='HEAD'?null:JS,{headers:{'content-type':'text/javascript; charset=UTF-8','cache-control':'public,max-age=120','x-content-type-options':'nosniff'}});
  if(u.pathname==='/bank/partner-loan-tab-v1.js')return new Response(req.method==='HEAD'?null:PARTNER_LOAN_JS,{headers:{'content-type':'text/javascript; charset=UTF-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
  if(u.pathname==='/bank/directory-v11.css'||u.pathname==='/bank/directory-v10.css'||u.pathname==='/bank/directory-v9.css'||u.pathname==='/bank/directory-v8.css'||u.pathname==='/bank/directory-v7.css'||u.pathname==='/bank/directory-v6.css'||u.pathname==='/bank/directory-v5.css'||u.pathname==='/bank-directory-v1.css')return new Response(req.method==='HEAD'?null:HARD_CSS,{headers:{'content-type':'text/css; charset=UTF-8','cache-control':'public,max-age=120'}});
  const parts=u.pathname.split('/');
  const valid=parts.length===4&&parts[0]===''&&parts[1]==='bank'&&Object.hasOwn(names,parts[2])&&['deposit','credit','loan'].includes(parts[3]);
  if(!valid&&!['/bank','/bank.html','/bank/'].includes(u.pathname))return new Response(null,{status:404});
  const qBank=u.searchParams.get('bank'),qService=u.searchParams.get('service');
  const bank=valid?parts[2]:Object.hasOwn(names,qBank)?qBank:'yuandan';
  const service=valid?parts[3]:['deposit','credit','loan'].includes(qService)?qService:'deposit';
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
   .on('head',{element(e){e.append('<link rel="stylesheet" href="/bank/directory-v11.css">'+(legacyCredit?'<script defer src="/credit.js?v=2"></script><script defer src="/bank/yuandan-credit-card-v1.js"></script>':'')+(nativeLoan?'<link rel="stylesheet" href="/loan.css?v=1"><script defer src="/loan.js?v=1"></script>':'')+(service==='loan'&&bank!=='yuandan'?'<script defer src="/bank/partner-loan-tab-v1.js"></script>':'')+(bank!=='yuandan'&&service==='credit'?'<script defer src="/bank/partner-credit-v1.js?v=2"></script>':'')+(bank!=='yuandan'&&service==='deposit'?'<script defer src="/bank/partner-opening-v1.js?v=5"></script><script defer src="/bank/partner-deposit-v1.js"></script>':''),{html:true});}})
   .on('#bank-title',{element(e){e.setInnerContent('银行');}})
   .on('.bank-hero',{element(e){e.setAttribute('class',(e.getAttribute('class')||'bank-hero')+' xd-bank-home-hero');}})
   .on('.bank-hero p',{element(e){e.remove();}})
   .on('.bank-services',{element(e){e.remove();}})
   .on('.bank-disclaimer p',{element(e){e.setInnerContent('联邦币是游戏货币，仅限站内使用，不能充值现金、提现或兑换。');}})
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
