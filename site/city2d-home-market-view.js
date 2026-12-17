// Pure candidate presenter: no route, fee, store, account or authority is
// synthesized here. Call only on a private official response. A real write
// handler must resolve the opaque references again inside its transaction.
const integer=(n)=>Number.isSafeInteger(n)&&n>=0;
const term=s=>typeof s==='string'&&s.length>0&&s.length<=100;
const ref=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{16,128}$/.test(s);
const room=s=>typeof s==='string'&&/^road-\d+:1$/.test(s);
const title=(x)=>term(x?.title);
const current=(quote,now)=>integer(quote?.validUntil)&&now<quote.validUntil;
const quantity=n=>integer(n)&&n>0;
const opaqueQuote=(q,now)=>ref(q?.quoteId)&&current(q,now)&&integer(q.priceMinor)&&term(q.currency);

export function homeMarketView(data,context){
 const unavailable={state:'unavailable',stores:[],moves:[],inventory:[]};
 if(!context||!ref(context.actorScope)||!integer(context.worldTick)||!integer(context.city)||
    !data||data.actorScope!==context.actorScope)return unavailable;
 const active=ref(context.layoutScope)&&room(context.unit)&&data.layoutScope===context.layoutScope&&data.unit===context.unit;
 if(!active)return unavailable;
 const now=context.worldTick,
  currentPlace=term(context.placeId)?context.placeId:null;
 const stores=Array.isArray(data.storeOffers)?data.storeOffers.flatMap(q=>{
  if(!q||q.city!==context.city||!term(q.storeId)||!term(q.sku)||!title(q)||
     !opaqueQuote(q,now)||!integer(q.available)||!term(q.inventoryRevision))return [];
  const canBuy=q.allowed===true&&quantity(q.available)&&currentPlace===q.storeId;
  return [{title:q.title,sku:q.sku,storeId:q.storeId,available:q.available,priceMinor:q.priceMinor,
   currency:q.currency,canBuy,selection:canBuy?{quoteId:q.quoteId,layoutScope:data.layoutScope}:null}]
 }):[];
 const inventory=Array.isArray(data.ownedFurniture)?data.ownedFurniture.flatMap(o=>{
  if(!o||!ref(o.assetId)||!title(o)||!['stored','placed','in-transit'].includes(o.state))return [];
  return [{title:o.title,assetId:o.assetId,state:o.state,canSelect:o.allowed===true&&o.state==='stored'}]
 }):[];
 const moves=Array.isArray(data.moveOffers)?data.moveOffers.flatMap(q=>{
  if(!q||!room(q.destinationUnit)||q.destinationUnit===data.unit||!title(q)||
     !term(q.serviceId)||!opaqueQuote(q,now)||!integer(q.capacity))return [];
  const canMove=q.allowed===true&&q.leaseRightVerified===true&&quantity(q.capacity)&&currentPlace===q.serviceId;
  return [{title:q.title,destinationUnit:q.destinationUnit,priceMinor:q.priceMinor,currency:q.currency,canMove,
   selection:canMove?{quoteId:q.quoteId,layoutScope:data.layoutScope}:null}]
 }):[];
 return {state:'ready',stores,moves,inventory}
}
