import {industries,isMarketStock} from '../../site/city2d-jobs.js';
import {second as lifeSecond} from '../../site/city2d-routine.js';

const live=(row,now)=>row&&row.until>now;
const positive=n=>Number.isSafeInteger(n)&&n>0;
const project=q=>q?{key:q.key,alias:q.alias,item:q.item,...(q.until===undefined?{}:{until:q.until})}:null;
export const loanOps=['loanOffer','loanAccept','loanDecline','loanWithdraw','loanReturn'];
export function itemLoanView(p,now){
 return {
  incoming:project(live(p.loanOfferIn,now)?p.loanOfferIn:null),outgoing:project(live(p.loanOfferOut,now)?p.loanOfferOut:null),
  borrowed:project(p.loanCustody),lent:project(p.loanEscrow),
  available:Object.keys(p.bag??{}).map(Number).filter(n=>isMarketStock(n)&&positive(p.bag[n]))
 };
}

// Quantity-based inventories cannot prove prior ownership of a particular physical unit.
// An accepted loan therefore moves one item into durable lender escrow. Only the borrower
// gets a matching custody reference; it never appears in their spendable inventory.
export function exchangeItemLoan(s,self,peer,actor,other,alias,a,check){
 const {op,key}=a,now=s.now;
 const paired=(left,right,lender,borrower)=>left&&right&&left.key===key&&right.key===key&&
  left.peer===borrower&&right.peer===lender&&left.item===right.item;
 if(op==='loanOffer'){
  check(typeof a.request==='string'&&/^[-a-zA-Z0-9]{8,64}$/.test(a.request),'请求编号无效');
  check(isMarketStock(a.item)&&positive(self.bag[a.item]),'没有可出借的实体商品');
  check(!self.loanEscrow&&!live(self.loanOfferOut,now)&&!peer.loanCustody&&!live(peer.loanOfferIn,now),'已有借物或待确认的邀请');
  const row={key:a.request,item:a.item,until:now+45*lifeSecond};
  self.loanOfferOut={...row,peer:other.actor,alias:other.alias};
  peer.loanOfferIn={...row,peer:actor,alias};
  return '已提出暂借'+industries[row.item].product+'，等待对方确认'
 }
 if(op==='loanReturn'){
  const held=self.loanCustody,escrow=peer.loanEscrow;
  check(paired(escrow,held,other.actor,actor),'没有这笔待归还的借物');
  const stock=peer.bag[escrow.item]??0;
  check(Number.isSafeInteger(stock)&&stock>=0&&stock<Number.MAX_SAFE_INTEGER,'出借者背包暂无法接收');
  peer.bag[escrow.item]=stock+1;
  delete peer.loanEscrow;delete self.loanCustody;
  return '已归还'+industries[escrow.item].product
 }
 const withdrawing=op==='loanWithdraw',lender=withdrawing?self:peer,borrower=withdrawing?peer:self;
 const from=withdrawing?actor:other.actor,to=withdrawing?other.actor:actor;
 const out=lender.loanOfferOut,inbox=borrower.loanOfferIn;
 check(live(out,now)&&paired(out,inbox,from,to)&&inbox.until===out.until,'借物邀请已失效或已处理');
 if(op==='loanAccept'){
  const stock=lender.bag[out.item];
  check(isMarketStock(out.item)&&positive(stock)&&!lender.loanEscrow&&!borrower.loanCustody,'物品已不在原背包，或借物尚未归还');
  lender.bag[out.item]=stock-1;
  lender.loanEscrow={key,item:out.item,peer:to,alias:out.alias};
  borrower.loanCustody={key,item:out.item,peer:from,alias:inbox.alias};
 }
 delete lender.loanOfferOut;delete borrower.loanOfferIn;
 return op==='loanAccept'?'已暂借保管'+industries[out.item].product:withdrawing?'已撤回借物邀请':'已婉拒借物';
}
