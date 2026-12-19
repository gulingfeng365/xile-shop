// Isolated composition only. A trusted reader from a separate persistence domain
// resolves the current world, never a query-selected old epoch. This adapter
// cannot make or advance a watermark and never falls back to cached evidence.
const policy='isolated-independent-npc-closure-watermark-v1';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/.test(x);
const n=x=>Number.isSafeInteger(x)&&x>=0;
const key=['worldId','epochId','worldVersion','through','commitReceipt'];
const same=(a,b)=>!!a&&!!b&&key.every(k=>a[k]===b[k]);
const countFence=(raw,worldId)=>raw?.authority===policy&&raw?.committed===true&&raw.worldId===worldId&&
 [raw.worldId,raw.epochId,raw.commitReceipt].every(id)&&n(raw.through)&&n(raw.worldVersion)&&raw.worldVersion>0?
 Object.freeze(Object.fromEntries(key.map(k=>[k,raw[k]]))):null;

export function withIndependentClosedBirthWatermark({mode,local,readCurrentHighWatermark}={}){
 if(mode!==policy||typeof local?.readClosedBirthWindow!=='function'||
    typeof local?.verifyCommittedWindow!=='function'||typeof readCurrentHighWatermark!=='function')
  throw Error('isolated committed closure readers required');
 // The existing isolated lifecycle boundary verifies this step synchronously.
 const watermark=worldId=>countFence(readCurrentHighWatermark(worldId),worldId);
 return {
  readClosedBirthWindow(args){
   try{
    if(!id(args?.worldId)||!id(args.epochId))return null;
    const fence=watermark(args.worldId);
    if(fence?.epochId!==args.epochId)return null;
    const page=local.readClosedBirthWindow(args);
    if(!same(fence,page)||!same(fence,watermark(args.worldId)))return null;
    return page;
   }catch{return null}
  },
  verifyCommittedWindow(page){
   try{
    if(!id(page?.worldId))return false;
    const fence=watermark(page.worldId);
    return same(fence,page)&&local.verifyCommittedWindow(page)===true&&
     same(fence,watermark(page.worldId));
   }catch{return false}
  }
 };
}
