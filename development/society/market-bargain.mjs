import {shiftMs} from '../../site/city2d-jobs.js';
import {validMarketPrice} from './stalls.mjs';

export const findListing=(s,sale)=>Number.isSafeInteger(sale)&&sale>0?Object.entries(s.people).find(([,p])=>p.offer?.id===sale):undefined;
const bids=(o,now)=>(o.bids??[]).filter(q=>q.until>now&&q.base===o.price);
const showBid=(q,o)=>({id:q.id,price:q.price,accepted:o.acceptedBid===q.id});

export function privateListingView(offer,mine,actor,now){
 const {id,item,price}=offer,list=bids(offer,now);
 const view={id,item,price,mine};
 if(mine)view.bids=list.map(q=>showBid(q,offer));
 else{
  const q=list.find(q=>q.buyer===actor);
  if(q)view.myBid=showBid(q,offer)
 }
 return view
}
export function offerBargain(s,actor,a,check){
 const entry=findListing(s,a.sale);
 check(entry&&entry[0]!==actor,'挂单已结束');
 const q=entry[1].offer;
 check(q.price===a.previousPrice,'挂单或报价已变更，请刷新后再试');
 check(validMarketPrice(a.price)&&a.price<q.price,'请输入低于挂牌价的正整数');
 const bidId=(q.bidSequence??0)+1,until=s.now+2*shiftMs;
 check(Number.isSafeInteger(bidId)&&Number.isSafeInteger(until),'暂时无法登记新还价');
 const current=bids(q,s.now);
 const old=current.find(b=>b.buyer===actor),rest=current.filter(b=>b.buyer!==actor);
 check(rest.length<8,'此挂单已有多份还价，等卖家处理后可再试');
 if(old?.id===q.acceptedBid)delete q.acceptedBid;
 q.bidSequence=bidId;
 q.bids=[...rest,{id:bidId,buyer:actor,price:a.price,base:q.price,until}];
 return '已提交还价，未扣款'
}
export function acceptBargain(s,owner,a,check){
 const o=owner.offer;
 check(o&&o.id===a.sale&&o.price===a.previousPrice,'挂单或报价已变更，请刷新后再试');
 const q=bids(o,s.now).find(b=>b.id===a.bid);
 check(q&&q.price===a.price,'还价已撤回、过期或变化');
 o.acceptedBid=q.id;
 return '已同意这个还价，等买家确认；目前没有扣款'
}
export function resolveListingPrice(o,actor,a,now,check){
 if(a.bid===undefined){
  check(validMarketPrice(o.price)&&a.price===o.price,'报价不匹配');
  return o.price
 }
 const q=bids(o,now).find(b=>b.buyer===actor&&b.id===a.bid&&o.acceptedBid===a.bid);
 check(q&&q.price===a.price&&validMarketPrice(q.price),'这份议价已失效或不属于你');
 return q.price
}
