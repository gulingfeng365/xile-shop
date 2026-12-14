// Bank directory presentation only. Deposit, credit and repayment are kept on their established API.
const ORIGIN='https://xile-shop.pages.dev';
const PUBLIC='https://xn--fjqs1p.shop';
const names={yuandan:'原耽银行',wangxian:'忘羡银行',xueyang:'薛洋银行'};
const products={
 wangxian:{deposit:'拟定年化 1.2%，满 7 个游戏日后结息',minimum:'拟定最低 50 联邦币',early:'提前取回只退本金，不罚本金',credit:'拟定按无逾期时存款额度的 15% 授信；每期游戏月度账单；申请和还款尚未开通'},
 xueyang:{deposit:'拟定年化 3.6%，满 30 个游戏日后结息',minimum:'拟定最低 200 联邦币',early:'提前取回只退本金；同一存款不得部分解约',credit:'拟定按无逾期时存款额度的 25% 授信；拟定首 7 个游戏日内还清免息；申请和还款尚未开通'}
};
const HARD_CSS=`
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
const link=(id,service='deposit')=>'/bank/'+id+'/'+service+(service==='credit'?'#xd-credit-panel':'#xd-bank-directory');
function creditMain(s){
 const m=/<main(?:\s[^>]*)?>([\s\S]*?)<\/main>/i.exec(s??'');
 if(!m||!['credit-status','refresh-credit','apply-credit','repay-credit','credit-history'].every(id=>m[1].includes('id="'+id+'"'))||/<script\b/i.test(m[1]))return null;
 return m[1].replace(/<h1>[^<]*<\/h1>/i,'<h2>原耽银行信用卡</h2>');
}
export function directoryHtml(bank,service,legacyCredit=null){
 const tabs=Object.entries(names).map(([id,label])=>'<a href="'+link(id,service)+'"'+(bank===id?' aria-current="current"':'')+'>'+label+'</a>').join('');
 const actions=['deposit','credit'].map((s,i)=>'<a href="'+link(bank,s)+'"'+(service===s?' aria-current="true"':'')+'>'+['账户与存款','信用卡'][i]+'</a>').join('');
 let body;
 if(bank==='yuandan'){
  body=service==='credit'?
   '<section id="xd-credit-panel" class="xd-bank-panel" aria-label="原耽银行信用卡">'+(legacyCredit??'<h2>信用卡服务暂时加载失败</h2><p>请重试，或打开兼容的<a href="/credit">原耽银行信用卡页面</a>。</p>')+'</section>':
   '<div class="xd-bank-panel"><strong>原耽银行 · 现行服务</strong><dl><dt>存款</dt><dd>活期存款目前不计息，可存入或取回钱包。</dd><dt>信用卡</dt><dd>虚拟信用卡现行规则和旧合同保持不变。</dd></dl><a href="/loan">查看原耽银行分期贷款</a></div>';
 }else{
  const p=products[bank];
  body='<section id="'+(service==='credit'?'xd-credit-panel':'xd-bank-products')+'" class="xd-bank-panel"><h2>'+names[bank]+(service==='credit'?'信用卡':'账户与存款')+'</h2><span class="xd-bank-state">筹备中 · 非生效合同</span><p>这里仅展示方案，不能开户、存取款、申领信用卡或还款。原耽银行的账户和余额不迁移。</p>'+
    (service==='credit'?'<dl><dt>拟定授信及还款条件</dt><dd>'+p.credit+'</dd></dl>':'<dl><dt>拟定存款利率及期限</dt><dd>'+p.deposit+'</dd><dt>拟定起存</dt><dd>'+p.minimum+'</dd><dt>拟定提前支取</dt><dd>'+p.early+'</dd></dl>')+'</section>';
 }
 return '<section id="xd-bank-directory" aria-labelledby="xd-bank-directory-title"><h2 id="xd-bank-directory-title">选择银行</h2><p>仅服务喜乐站内虚拟联邦币，不涉及真实货币。</p><nav class="xd-bank-grid" aria-label="可选银行">'+tabs+'</nav><nav class="xd-bank-links" aria-label="'+names[bank]+'业务">'+actions+'</nav>'+body+'</section>';
}
const tag=(url,path)=>new URL(path,ORIGIN).href;
export function createBankDirectory({fetchOrigin=fetch,Rewriter=HTMLRewriter}={}){
 return async function handler(req){
  const u=new URL(req.url);
  if(u.origin!==PUBLIC||!['GET','HEAD'].includes(req.method))return new Response(null,{status:404});
  if(u.pathname==='/bank-directory-v1.css')return new Response(req.method==='HEAD'?null:HARD_CSS,{headers:{'content-type':'text/css; charset=UTF-8','cache-control':'public,max-age=120'}});
  const parts=u.pathname.split('/');
  const valid=parts.length===4&&parts[0]===''&&parts[1]==='bank'&&Object.hasOwn(names,parts[2])&&['deposit','credit'].includes(parts[3]);
  if(!valid&&!['/bank','/bank.html','/bank/'].includes(u.pathname))return new Response(null,{status:404});
  const bank=valid?parts[2]:'yuandan',service=valid?parts[3]:'deposit';
  const bin=await fetchOrigin(tag(u,'/bank'),{method:req.method,headers:{accept:'text/html'},redirect:'follow'});
  if(req.method==='HEAD'||!bin.ok||!bin.headers.get('content-type')?.includes('text/html'))return bin;
  let legacyCredit=null;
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
   .on('meta[name="description"]',{element(e){e.setAttribute('content','喜乐站内银行目录、虚拟联邦币存款和信用卡服务。');}})
   .on('head',{element(e){e.append('<link rel="stylesheet" href="/bank-directory-v1.css">'+(legacyCredit?'<script defer src="/credit.js?v=2"></script>':''),{html:true});}})
   .on('#bank-title',{element(e){e.setInnerContent('银行');}})
   .on('.bank-hero p',{element(e){if(e.getAttribute('class')!=='bank-kicker')e.setInnerContent('选择一家银行，查看该机构的存款与信用卡业务。');}})
   .on('.bank-services',{element(e){e.remove();}})
   .on('header a[href="/credit"]',{element(e){e.remove();}})
   .on('.bank-footer .bank-shell span',{element(e){e.setInnerContent('银行 · 喜乐便利店');}})
   .on('.bank-hero',{element(e){e.after(directoryHtml(bank,service,legacyCredit),{html:true});}});
  if(bank!=='yuandan'||service==='credit')
   for(const selector of ['script[src^="bank.js"]','script[src^="/bank.js"]','#bank-status','#bank-unauth','#bank-retry','#bank-dashboard','noscript'])
    rewrite.on(selector,{element(e){e.remove();}});
  if(bank==='yuandan'&&service==='deposit')rewrite.on('script[src^="bank.js"]',{element(e){const src=e.getAttribute('src');if(src)e.setAttribute('src','/'+src);}});
  return rewrite.transform(new Response(bin.body,{status:bin.status,headers}));
 };
}
export default {fetch(req){return createBankDirectory()(req);}};
