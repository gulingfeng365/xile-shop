import {createHash} from 'node:crypto';
const hash=s=>createHash('sha256').update(s).digest('hex');
export const originalEnterpriseSHA='bed607b1173b1abb42f73ea2569a0e7e1506fd3009cb0168cfe050e7fc5ff223';
const changes=[
 ["service:'短租一晚'","service:'住宿休息（即时恢复体力）'"],
 ["本址公开招募经营者。登记后个人存款转入独立经营账户，已建成的公共楼仍可进入。","本址为现有服务经营登记。登记后个人存款转入独立经营账户；不是店面租约或产权。已建成的公共楼仍可进入。"],
 ["  if(!shop){\n   text.push(","  if(viewGuard&&(data.development?.[id]?.phase!=='open'||data.development[id].kind!==kind||shop&&shop.kind!==kind)){\n   body.textContent='当前建筑用途与已登记服务类型尚未核实。本次仅可刷新账目，未提交业务。';add('刷新账目');return;\n  }\n  if(!shop){\n   text.push("],
 ["    if(op==='buy'){\n     const latest=society.tradeSnapshot();\n     if((!viewGuard||viewGuard.accepts(latest))&&latest?.enterprises?.[id]?.kind===kind&&licensedServiceAvailability(latest,kind).blocked){",
 "    if(op&&viewGuard){\n     const latest=society.tradeSnapshot(),unit=latest?.enterprises?.[id],site=latest?.development?.[id];\n     if(!viewGuard.accepts(latest)){hide('wait');return;}\n     if(site?.phase!=='open'||site.kind!==kind||(op==='register'?!!unit:!unit||unit.kind!==kind)){show(latest);return;}\n     if(op==='buy'&&(unit.open!==true||!Number.isSafeInteger(unit.stock)||unit.stock<=0||!Number.isSafeInteger(unit.price)||unit.price<1||unit.price>200||unit.price!==price)){show(latest,'库存或报价已变化，请核对当前柜台。');return;}\n    }\n    if(op==='buy'){\n     const latest=society.tradeSnapshot();\n     if((!viewGuard||viewGuard.accepts(latest))&&latest?.enterprises?.[id]?.kind===kind&&licensedServiceAvailability(latest,kind).blocked){"],
 ["(foodShop&&!knownStock?'待核实':shop.stock+' 份')","(!knownStock?'待核实':shop.stock+' 份')"],
 ["if(foodShop)text.push(retailStockNotice(shop));","text.push(retailStockNotice(shop));"],
 ["if(foodShop&&shop.open&&knownStock&&shop.stock>0&&!foodQuoteKnown)","if(shop.open&&knownStock&&shop.stock>0&&!foodQuoteKnown)"],
 ["if(shop.open&&(foodShop?knownStock&&shop.stock>0&&foodQuoteKnown:shop.stock)){","if(shop.open===true&&knownStock&&shop.stock>0&&foodQuoteKnown){"],
 ["const service=shop.kind===kind?licensedServiceAvailability(data,kind):{blocked:false,note:''};","const service=shop.kind===kind?licensedServiceAvailability(data,kind):{blocked:true,note:'已登记服务类型待核实，未提交购买。'};"],
 ["else if((!foodShop||knownStock)&&shop.stock<=restockStockLimit){","else if(knownStock&&shop.stock<=restockStockLimit){"],
 ["if(foodShop&&(!Number.isSafeInteger(shop.cash)||shop.cash<0))","if(!Number.isSafeInteger(shop.cash)||shop.cash<0)"],
 ["else if(foodShop&&shop.cash<orderCost)","else if(shop.cash<orderCost)"]
];
export function stageR1260LicensedCounterSource(raw){
 if(typeof raw!=='string'||hash(raw)!==originalEnterpriseSHA)throw Error('wrong modern enterprise leaf');
 const edits=changes.map(([old,replacement])=>{const start=raw.indexOf(old);if(start<0||raw.lastIndexOf(old)!==start)throw Error('nonunique '+old);return {start,end:start+old.length,old,replacement,originalSHA256:hash(old),replacementSHA256:hash(replacement)}}).sort((a,b)=>a.start-b.start);
 if(edits.some((e,i)=>i&&edits[i-1].end>e.start))throw Error('overlap');
 let candidate=raw;for(const e of [...edits].reverse())candidate=candidate.slice(0,e.start)+e.replacement+candidate.slice(e.end);
 let inverse=candidate;for(const e of edits){if(inverse.slice(e.start,e.start+e.replacement.length)!==e.replacement)throw Error('inverse span');inverse=inverse.slice(0,e.start)+e.old+inverse.slice(e.start+e.replacement.length)}
 if(inverse!==raw)throw Error('inverse mismatch');
 return {candidate,originalSHA256:hash(raw),candidateSHA256:hash(candidate),inverseSHA256:hash(inverse),edits};
}
