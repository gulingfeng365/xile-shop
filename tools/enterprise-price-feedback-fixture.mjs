// Isolated checkout feedback. Use authoritative observations wired by a test
// controller, never request claims, production events or financial commands.
const positive=n=>Number.isSafeInteger(n)&&n>0;
const key=(...v)=>JSON.stringify(v);
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9:_-]{0,71}$/.test(v);
export function createIsolatedPriceFeedback(){
 const recorded=new Map();
 function observe({receipt,before,after,attempt}={}){
  if(!receipt||!before||!after||!attempt||!id(receipt.id)||!id(receipt.site)||!id(attempt.cohort)||
     receipt.kind!=='price' || receipt.delta!==0||receipt.site!==before.site||receipt.site!==after.site||
     receipt.site!==attempt.site||!before.licence||before.licence!==after.licence||
     !positive(before.price)||!positive(receipt.price)||receipt.price<=before.price||
     receipt.price!==after.price||attempt.price!==before.price||
     !positive(receipt.version)||!positive(before.version)||!positive(after.version)||
     !(before.version<receipt.version&&receipt.version<=after.version)||
     after.open!==true||!positive(after.stock)||attempt.status!==409||
     attempt.reason!=='库存或报价已变化'||attempt.hasReceipt!==false)return {ok:false,reason:'unverified-price-dispute'};
  const k=key(receipt.site,receipt.version,receipt.id,attempt.cohort),prior=recorded.get(k);
  if(prior)return {ok:true,replay:true,event:prior};
  const event=Object.freeze({kind:'isolated.quote-dispute',site:receipt.site,priceVersion:receipt.version,
   oldPrice:before.price,newPrice:after.price,message:'报价已变，请核对。'});
  recorded.set(k,event);
  return {ok:true,replay:false,event};
 }
 return Object.freeze({observe,snapshot:()=>[...recorded.values()]});
}
