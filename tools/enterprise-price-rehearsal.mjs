// Isolated rehearsal only. Original enterprise routes retain the only price
// authority. This helper receives authenticated, in-memory Worker adapters.
export function createEnterprisePriceRehearsal(readShop,applyPrice){
 const queue=new Map();
 const fail=code=>({ok:false,code});
 async function propose(actor,door,request,price){
  if(typeof request!=='string'||!request||!Number.isSafeInteger(price)||price<=0||queue.has(request))return fail('proposal-invalid');
  const shop=await readShop(actor,door);
  if(shop?.mine!==true||typeof shop.number!=='string'||!Number.isSafeInteger(shop.price))return fail('no-verified-operator');
  if(shop.price===price||queue.has(request))return fail('proposal-invalid');
  queue.set(request,{actor,door,instance:shop.number,basePrice:shop.price,price,status:'pending'});
  return {ok:true,phase:'proposed',price};
 }
 async function review(actor,request){
  const proposal=queue.get(request);
  if(!proposal||proposal.actor!==actor)return fail('no-verified-operator');
  if(proposal.status==='applied')return {ok:true,phase:'applied',replay:true,price:proposal.price};
  if(proposal.status!=='pending')return fail('review-not-available');
  proposal.status='reviewing';
  try{
   const shop=await readShop(actor,proposal.door);
   if(shop?.mine!==true||shop.number!==proposal.instance){proposal.status='rejected';return fail('operator-changed')}
   if(shop.price!==proposal.basePrice){proposal.status='rejected';return fail('proposal-stale')}
   const reply=await applyPrice(actor,proposal.door,request,proposal.price);
   if(reply.status!==200){proposal.status='pending';return {...fail('original-gate-rejected'),status:reply.status}}
   if(reply.body?.enterprises?.[proposal.door]?.price!==proposal.price){
    proposal.status='rejected';return fail('changed-during-review');
   }
   proposal.status='applied';return {ok:true,phase:'applied',replay:false,price:proposal.price};
  }catch(e){
   proposal.status='pending';throw e;
  }
 }
 return Object.freeze({propose,review});
}
