import {createHash} from 'node:crypto';
// Browser-visible player offer state only. No private bidder IDs or storage.
export function capturePlayerOffer(o){
 const nat=v=>Number.isSafeInteger(v)&&v>=0,positive=v=>nat(v)&&v>0;
 const bid=q=>q&&positive(q.id)&&positive(q.price)&&typeof q.accepted==='boolean'?[q.id,q.price,q.accepted]:null;
 if(!o||!positive(o.id)||!nat(o.item)||!positive(o.price)||typeof o.mine!=='boolean')return null;
 let bids=[],mine=null;
 if(o.mine){
  if(!Array.isArray(o.bids)||o.bids.length>8)return null;
  bids=o.bids.map(bid);if(bids.some(x=>!x)||new Set(bids.map(x=>x[0])).size!==bids.length)return null;
 }else if(o.myBid!==undefined){mine=bid(o.myBid);if(!mine)return null}
 return {id:o.id,price:o.price,key:JSON.stringify([o.id,o.item,o.price,o.mine,bids,mine])};
}
export function createPlayerMarketGate({current,busy,send,feedback}){
 return (row,command,proof)=>{
  if(!row?.isConnected||!current()||!proof())return false;
  if(busy()){feedback('正在同步挂单，请在当前报价核对后重新选择。');return false}
  return send(command);
 };
}
export const hostHash='327b7efcaea9aa3908762cf1ff907a797f10d2454317fbd8c2a84366f27e0101';
const sha=s=>createHash('sha256').update(s).digest('hex');
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('nonunique player market anchor');return s.replace(a,()=>b)};
export function composePlayerMarketScope(host,expected=hostHash){
 if(sha(host)!==expected)throw Error('wrong verified player market host');
 const bag='   for(const [item,count] of Object.entries(me.bag||{}))if(count){';
 let s=once(host,bag,`   const marketRole=volunteerScope(),marketSnapshot=data,marketCity=city;
   const marketFrame=${capturePlayerOffer.toString()};
   const playerMarketGate=(${createPlayerMarketGate.toString()})({
    current:()=>world63OwnerPlay&&!world63ReadOnly&&volunteerCurrent(marketRole)&&marketSnapshot===data&&marketCity===city&&tab===5&&
      !data.paused&&!visualReturnPending&&!sceneWakePending&&!sceneAsleep,
    busy:()=>busy,send:command=>sync(command),feedback:text=>{notice.textContent=text}
   });
`+bag);
 const sell="     button(box,'上架一份',()=>{if(price.reportValidity())return sync({type:'sell',item:Number(item),price:price.valueAsNumber})},data.paused)";
 s=once(s,sell,`     button(box,'上架一份',()=>{
      if(!price.reportValidity())return false;
      const command={type:'sell',item:Number(item),price:price.valueAsNumber};
      return world63OwnerPlay?playerMarketGate(box,command,()=>!data.me.offer&&data.me.bag?.[item]===count&&
       Number.isSafeInteger(command.price)&&command.price>0):sync(command)
     },data.paused)`);
 const offer='   for(const o of data.offers){';
 s=once(s,offer,`   for(const o of data.offers){
    const quoted=world63OwnerPlay?marketFrame(o):null;
    const sameQuote=()=>{
     if(!quoted||!Array.isArray(data.offers))return false;
     const matches=data.offers.filter(x=>x?.id===quoted.id);
     return matches.length===1&&marketFrame(matches[0])?.key===quoted.key;
    };
    const quoteAction=(root,label,type,args)=>world63OwnerPlay?
     button(root,label,()=>playerMarketGate(root,{type,...args},sameQuote),data.paused):
     action(root,label,type,args);
`);
 const price=`     button(box,'保存新价格',()=>{if(price.reportValidity()&&price.valueAsNumber!==o.price)
      return sync({type:'repriceOffer',sale:o.id,previousPrice:o.price,price:price.valueAsNumber})},data.paused);`;
 s=once(s,price,`     button(box,'保存新价格',()=>{
      if(!price.reportValidity())return false;
      if(world63OwnerPlay){
       if(!quoted||!Number.isSafeInteger(price.valueAsNumber)||price.valueAsNumber<=0||price.valueAsNumber===quoted.price)return false;
       return playerMarketGate(box,{type:'repriceOffer',sale:quoted.id,previousPrice:quoted.price,price:price.valueAsNumber},sameQuote);
      }
      if(price.valueAsNumber!==o.price)return sync({type:'repriceOffer',sale:o.id,previousPrice:o.price,price:price.valueAsNumber})
     },data.paused);`);
 s=once(s,"if(!q.accepted)action(box,'同意 '+q.price+' 联邦币还价','acceptBargain',{sale:o.id,previousPrice:o.price,price:q.price,bid:q.id});",
 "if(!q.accepted)quoteAction(box,'同意 '+q.price+' 联邦币还价','acceptBargain',{sale:o.id,previousPrice:o.price,price:q.price,bid:q.id});");
 s=once(s,"if(mine?.accepted)action(box,'按议价 '+mine.price+' 联邦币买下','purchase',{sale:o.id,price:mine.price,bid:mine.id});",
 "if(mine?.accepted)quoteAction(box,'按议价 '+mine.price+' 联邦币买下','purchase',{sale:o.id,price:mine.price,bid:mine.id});");
 const bargain=`      button(box,'提交还价',()=>{if(price.reportValidity()&&price.value)return sync({
       type:'offerBargain',sale:o.id,previousPrice:o.price,price:price.valueAsNumber
      });},data.paused);`;
 s=once(s,bargain,`      button(box,'提交还价',()=>{
       if(!price.reportValidity()||!price.value)return false;
       if(world63OwnerPlay){
        if(!quoted||!Number.isSafeInteger(price.valueAsNumber)||price.valueAsNumber<=0||price.valueAsNumber>=quoted.price)return false;
        return playerMarketGate(box,{type:'offerBargain',sale:quoted.id,previousPrice:quoted.price,price:price.valueAsNumber},sameQuote)
       }
       return sync({type:'offerBargain',sale:o.id,previousPrice:o.price,price:price.valueAsNumber})
      },data.paused);`);
 s=once(s,"    action(box,o.mine?'撤单':'买下',o.mine?'withdrawOffer':'purchase',{sale:o.id,price:o.price})",
 "    quoteAction(box,o.mine?'撤单':'买下',o.mine?'withdrawOffer':'purchase',{sale:o.id,price:o.price})");
 return {output:s,before:expected,after:sha(s)};
}
