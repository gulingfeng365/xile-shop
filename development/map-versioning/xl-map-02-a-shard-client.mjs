// Browser/Node-compatible isolated read client; no runtime navigation, writes,
// player data, storage or automatic serving-version discovery.
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const encoder=new TextEncoder();
const sha=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(text))),b=>b.toString(16).padStart(2,'0')).join('');
const fail=m=>{throw Error(m)};
const queryFor=p=>({world:p.world,revision:p.sourceRevision,manifestDigest:p.manifestDigest});
const key=p=>JSON.stringify(p);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function checkedPin(p){
 if(p?.world!=='YD'||typeof p.sourceRevision!=='string'||!p.sourceRevision||!hex(p.manifestDigest))fail('Exact source pin required');
 return {world:p.world,sourceRevision:p.sourceRevision,sourceGeometryVersion:p.sourceGeometryVersion??null,manifestDigest:p.manifestDigest};
}
function validateIndex(value,pin){
 if(value?.schema!=='xl-map-02-shadow-index-v1'||value.scope!=='candidate-admin-index-only'||value.world!==pin.world||
    !same(value.pin,{sourceRevision:pin.sourceRevision,sourceGeometryVersion:pin.sourceGeometryVersion,manifestDigest:pin.manifestDigest})||
    value.stateCount!==12||value.cityCount!==63||value.districtCount!==296||value.districtId!==null||
    value.selectedCount!==296||value.shards?.length!==296||value.activationEligible!==false)fail('Invalid national shard index');
 const byId=new Map(),tiles=new Map(),seams=new Map();
 for(const row of value.shards){
   if(!row||typeof row.shardId!=='string'||row.districtId!==row.shardId||byId.has(row.shardId)||!hex(row.digest)||!hex(row.geometryRevision)||
      row.navRevision!==null||!Array.isArray(row.tileDependencies)||!row.tileDependencies.length||
      new Set(row.tileDependencies).size!==row.tileDependencies.length||!Array.isArray(row.seamDependencies))fail('Invalid source shard reference');
   byId.set(row.shardId,row);
   for(const t of row.tileDependencies){if(typeof t!=='string'||!t)fail('Invalid tile reference');const set=tiles.get(t)??new Set();set.add(row.shardId);tiles.set(t,set)}
   for(const s of row.seamDependencies){
     if(!hex(s.revision)||typeof s.seamId!=='string')fail('Invalid seam reference');
     const ids=JSON.parse(s.seamId);if(!Array.isArray(ids)||ids.length!==2||ids[0]===ids[1]||!ids.includes(row.shardId))fail('Invalid seam membership');
     const prev=seams.get(s.seamId)??{ids,revision:s.revision,holders:new Set()};if(prev.holders.has(row.shardId)||prev.revision!==s.revision)fail('Inconsistent seam reference');prev.holders.add(row.shardId);seams.set(s.seamId,prev);
   }
 }
 if(new Set(value.shards.map(s=>s.stateId)).size!==12||new Set(value.shards.map(s=>s.cityId)).size!==63)fail('Invalid national hierarchy');
 for(const s of seams.values())if(s.holders.size!==2||!s.ids.every(id=>byId.has(id)&&s.holders.has(id)))fail('Missing seam dependency');
 return {byId,tiles,seams};
}
// The console server and read client share the same original-index scope
// calculation; the client additionally checks each fetched source payload.
export async function resolvePinnedShardDependencies(index,pin,{districtId,destinationDistrictId=null}={}){
 pin=checkedPin(pin);
 const refs=validateIndex(index,pin);
 if(await sha(JSON.stringify(index.shards.map(s=>[s.shardId,s.digest])))!==pin.manifestDigest)fail('Wrong national index digest');
 const roots=[...new Set([districtId,destinationDistrictId].filter(x=>x!==null))];
 if(typeof districtId!=='string'||!districtId||roots.some(id=>!refs.byId.has(id)))fail('Unknown source district or destination');
 const exact=new Set(roots);
 for(const id of roots){const row=refs.byId.get(id);
  for(const t of row.tileDependencies)for(const h of refs.tiles.get(t))exact.add(h);
  for(const s of row.seamDependencies)for(const h of refs.seams.get(s.seamId).ids)exact.add(h);
 }
 return {refs,dependencyDistrictIds:[...exact].sort()};
}
export function createPinnedShardClient({fetcher=fetch,readCurrentPin,readAccessEpoch=()=>null,readHeaders=()=>({}),onChange=()=>{},maxEntries=24,maxBytes=4*1024*1024}={}){
 if(typeof fetcher!=='function'||typeof readCurrentPin!=='function'||typeof readAccessEpoch!=='function'||typeof readHeaders!=='function'||typeof onChange!=='function'||
 !Number.isSafeInteger(maxEntries)||maxEntries<1||!Number.isSafeInteger(maxBytes)||maxBytes<1)fail('Invalid candidate client options');
 let generation=0,cache=new Map(),bytes=0,activePin=null,accessEpoch=null,current=null,controller=null;
 const clearCache=()=>{cache.clear();bytes=0};
 const drop=k=>{const old=cache.get(k);if(old){bytes-=old.bytes;cache.delete(k)}};
 const add=(k,entry)=>{drop(k);if(entry.bytes>maxBytes)return;cache.set(k,entry);bytes+=entry.bytes;
  while(cache.size>maxEntries||bytes>maxBytes)drop(cache.keys().next().value)};
 const publish=value=>{current=value;onChange(structuredClone(value))};
 const clear=()=>{
  generation++;controller?.abort();controller=null;activePin=null;accessEpoch=null;clearCache();publish(null)
 };
 const checkGeneration=g=>{if(g!==generation)fail('Superseded source selection')};
 const readEpoch=async()=>{const e=await readAccessEpoch();if(e!==null&&typeof e!=='string'&&!Number.isSafeInteger(e))fail('Invalid owner access epoch');return e};
 const check=async(g,pin,epoch)=>{
  checkGeneration(g);
  const live=checkedPin(await readCurrentPin());
  if(g!==generation||!same(live,pin))fail('Source version changed during selection');
  const currentEpoch=await readEpoch();checkGeneration(g);if(currentEpoch!==epoch)fail('Owner access changed during selection');
 };
 async function checkedGet(path,params,pin,epoch,g,signal){
  checkGeneration(g);
  const url=path+'?'+new URLSearchParams(params),k=key(pin)+'|'+url,old=cache.get(k);
  const headers=new Headers(await readHeaders());checkGeneration(g);
  // Client-owned exact strong tag; never accept externally supplied tags.
  headers.delete('if-none-match');if(old)headers.set('if-none-match',old.etag);
  const r=await fetcher(url,{method:'GET',headers,cache:'no-store',signal});
  await check(g,pin,epoch);
  if(r.status!==200&&r.status!==304)fail('Source read denied or unavailable: '+r.status);
  if(r.headers.get('x-xl-map-source-revision')!==pin.sourceRevision||r.headers.get('x-xl-map-manifest-digest')!==pin.manifestDigest)fail('Wrong source response pin');
  const etag=r.headers.get('etag');if(!/^"[a-f0-9]{64}"$/.test(etag??''))fail('Missing exact source ETag');
  if(r.status===304){
    if(!old||old.etag!==etag)fail('Unbound conditional source response');
    add(k,old);return {value:JSON.parse(old.body),body:old.body};
  }
  const body=await r.text();checkGeneration(g);
  const value=JSON.parse(body),size=encoder.encode(body).length;
  // Do not admit unverified body to cache until its caller validates it.
  return {value,body,admit:()=>add(k,{etag,body,bytes:size})};
 }
 return Object.freeze({
  clear,
  readSelection:()=>structuredClone(current),
  stats:()=>({entries:cache.size,bytes,maxEntries,maxBytes}),
  async select({districtId,destinationDistrictId=null}={}){
   const g=++generation;controller?.abort();controller=new AbortController();const signal=controller.signal;publish(null);
   try{
    const pin=checkedPin(await readCurrentPin()),epoch=await readEpoch();checkGeneration(g);
    if(!same(pin,activePin)||epoch!==accessEpoch){clearCache();activePin=pin;accessEpoch=epoch}
    const q=queryFor(pin);
    const index=await checkedGet('/shadow-map/manifest',q,pin,epoch,g,signal);
    const {refs,dependencyDistrictIds}=await resolvePinnedShardDependencies(index.value,pin,{districtId,destinationDistrictId});
    checkGeneration(g);index.admit?.();
    const shards=[];
    // Sequential bounded reads retain exact authorization and avoid flooding
    // a service. All dependencies must succeed before any geometry is shown.
    for(const id of dependencyDistrictIds){
      const row=refs.byId.get(id);
      const result=await checkedGet('/shadow-map/shard',{...q,shardId:id,digest:row.digest},pin,epoch,g,signal);
      const p=result.value;
      if(await sha(result.body)!==row.digest||p?.shardId!==id||p.districtId!==id||p.cityId!==row.cityId||p.stateId!==row.stateId||
         !same(p.tileIds,row.tileDependencies)||!same(p.boundarySeams?.map(s=>({seamId:s.seamId,revision:s.revision})),row.seamDependencies)||
         await sha(JSON.stringify(p.boundary))!==row.geometryRevision)fail('Invalid exact source shard');
      // The lightweight index's digest commits shard hashes, not redundant
      // tile/seam references. Verified shard bytes independently cross-check
      // the index: a forged omitted neighbour cannot become a false success.
      if(!Array.isArray(p.tiles)||p.tiles.length!==p.tileIds.length||
         !same(p.tiles.map(t=>t.tile),p.tileIds))fail('Incomplete source tile rows');
      for(const tile of p.tiles){
        if(!Array.isArray(tile.areas)||!tile.areas.includes(id)||
           !same([...new Set(tile.areas.filter(h=>refs.byId.has(h)))].sort(),[...refs.tiles.get(tile.tile)].sort()))fail('Incomplete source tile dependency');
      }
      for(const seam of p.boundarySeams)if(await sha(JSON.stringify(seam.segments))!==seam.revision||
        !same(seam.districtIds,refs.seams.get(seam.seamId).ids))fail('Invalid source seam dependency');
      checkGeneration(g);result.admit?.();shards.push({districtId:id,digest:row.digest,payload:p});
    }
    await check(g,pin,epoch);
    const selected={scope:'candidate-admin-index-only',pin,districtId,destinationDistrictId,dependencyDistrictIds,shards,navRevision:null,
      navigationCompatibility:null,formalTopologyVerified:false,activationEligible:false};
    publish(selected);return structuredClone(selected);
   }catch(error){
    if(g===generation){clearCache();activePin=null;accessEpoch=null;publish(null)}
    throw error;
   }
  }
 });
}

// Optional browser binding for an existing candidate page's controls.
// The caller owns DOM structure, current source pin and authorization; this
// helper never discovers official endpoints or mounts into the serving game.
export function bindPinnedShardSelection({district,destination,load,clearButton,status,rows,...options}={}){
 if(![district,destination,load,clearButton,status,rows].every(x=>x?.ownerDocument))fail('Explicit candidate page controls required');
 const doc=rows.ownerDocument;
 let operation=0;
 const client=createPinnedShardClient({...options,onChange:value=>{
  rows.replaceChildren(...(value?.shards??[]).map(s=>{
    const node=doc.createElement('li');node.textContent=s.districtId;node.dataset.digest=s.digest;return node;
  }));
  status.textContent=value?'已读取：'+value.pin.sourceRevision+' / 导航未知':'';
  options.onChange?.(value);
 }});
 const start=async()=>{
  const g=++operation;
  try{await client.select({districtId:district.value,destinationDistrictId:destination.value||null})}
  catch(e){if(g===operation)status.textContent='拒绝：'+e.message}
 };
 const reset=()=>{operation++;client.clear()};
 load.addEventListener('click',start);clearButton.addEventListener('click',reset);
 // Selection changes are not a grant and must clear old displayed geometry.
 district.addEventListener('change',reset);destination.addEventListener('change',reset);
 return Object.freeze({client,dispose(){reset();load.removeEventListener('click',start);clearButton.removeEventListener('click',reset);district.removeEventListener('change',reset);destination.removeEventListener('change',reset)}});
}
