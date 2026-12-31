// Existing personal dealer flow, not the new #1413 household rights owner.
// The account, current dealer and original action server are authoritative.
// This helper creates no account, title, licence, parking right or balance.
const dealerMoney=n=>Number.isSafeInteger(n)&&n>=0;
export function dealerTransactionReadiness(data,city,price=null){
 const account=data?.account,me=data?.me,validCity=Number.isSafeInteger(city)&&city>=0&&city<63;
 const dealer=validCity&&Array.isArray(data?.firms)?data.firms[city*12+8]:null;
 const exactDealer=dealer?.city===city&&dealer?.sector===8;
 const bank=!account?'missing':account.frozen===true||account.frozen===1?'frozen':
  (account.frozen===false||account.frozen===0)&&dealerMoney(account.deposit)?'ready':'unverified';
 const available=exactDealer&&dealer.open===true&&!dealer.sealed;
 const funds=bank==='ready'?account.deposit:null;
 let reason=!data||!me||!validCity?'scope-unavailable':data.paused!==false?'paused':
  me.caravan?'already-titled':bank!=='ready'?'bank-'+bank:!available?'dealer-unavailable':
  price!==null&&(!dealerMoney(price)||price<=0)?'price-unverified':price!==null&&funds<price?'insufficient':'ready';
 return Object.freeze({bank,available:!!available,funds,reason,ready:reason==='ready',shortfall:reason==='insufficient'?price-funds:null});
}
export function mountOriginalDealerReadiness({data,city,card,el,button,visit,refresh,active,current}){
 if(typeof card!=='function'||typeof el!=='function'||typeof button!=='function'||
  typeof visit!=='function'||typeof refresh!=='function'||typeof active!=='function'||typeof current!=='function')return null;
 const view=dealerTransactionReadiness(data,city),box=card('实际车行办理条件','使用现有原耽银行、原车行报价和原登记车位。不会自动开户、扣款或召唤汽车。');
 const status=el(box,'p');status.setAttribute('role','status');
 const text=v=>v.bank==='missing'?'你尚未开户。请先通过原耽银行自愿开户，并存入足够联邦币。':
  v.bank==='frozen'?'你的银行账户已冻结，不能办理租购；请到原耽银行核实。':
  v.bank==='unverified'?'当前账户尚未核验，暂不办理租购。':
  '银行存款 '+v.funds+' 联邦币。';
 status.textContent=text(view)+(view.available?' 本城车行正在营业。':' 本城车行暂未确认营业。')+
  (view.reason==='paused'?' 世界未处于可交易状态。':'');
 const bank=el(box,'a','进入原耽银行 ↗');bank.href='/bank';bank.target='_blank';bank.rel='noopener noreferrer';
 bank.addEventListener('click',event=>{if(!active()||!current())event.preventDefault()});
 const nav=button(box,'导航至本城实际车行',()=>{if(active()&&current()&&Number.isSafeInteger(city)&&city>=0&&city<63)visit(city,8)});
 nav.type='button';
 const reload=button(box,'刷新账户及实际报价',()=>{if(active()&&current())void refresh()});
 reload.type='button';
 el(box,'p','日租仅取得使用权；全款购车走原本人车辆登记。交车、实际到场、提车和停车仍由原服务端核验。家庭成员共享、驾照和自动购车是另行验证的权限。');
 return Object.freeze({view,canPay(price){return dealerTransactionReadiness(data,city,price).ready}});
}
