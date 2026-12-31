// Public local station readout; no synthetic passengers, seat authority,
// movement decisions, fares, occupancy writes, or new polling/API.
export function stationRunReadout({clockReady,route,from,to,sampled,observed,waitText}){
 if(clockReady!==true)return ' · 行车时钟待核对';
 const run=sampled,seen=observed;
 const stop=v=>v?.route===route&&v.atStop===from&&v.nextStop===to&&v.stopped===true&&
  v.layover!==true&&Number.isSafeInteger(v.cycle)&&[v.x,v.y].every(Number.isFinite);
 const compatible=(a,b,key)=>a[key]===b[key];
 if(stop(run)&&stop(seen)&&run.cycle===seen.cycle&&
   compatible(run,seen,'vehicleId')&&compatible(run,seen,'groundRevision')&&
   run.alightOnly===seen.alightOnly&&Math.hypot(run.x-seen.x,run.y-seen.y)<=2){
  return run.alightOnly===true?' · 已见同班到站，仅下客':' · 已见同班实车停靠';
 }
 return waitText===' · 已到站'?' · 班表到站，实车待核对':
  typeof waitText==='string'&&/^ · 预计等候 [0-9]+(?: 分 [0-9]+)? 秒（现实时间）$/.test(waitText)?waitText:
  ' · 到站时间待核对';
}
const verify=(v,m)=>{if(!v)throw Error(m)};
const unique=(s,from,to)=>{verify(s.split(from).length===2,'anchor drift '+from.slice(0,95));const out=s.replace(from,()=>to);verify(out.split(to).length===2&&out.replace(to,()=>from)===s,'inverse drift');return out};
const start='function openManualBusMenu(){';
export function stationReadoutPatchPlan(){
 return [
  {id:'pure-verified-display',before:start,after:stationRunReadout.toString()+'\n'+start},
  {id:'unavailable-occupancy-is-not-zero',before:"$('body').textContent='选一条线路候车。实车停稳开门后，点「上车」。到所选站点会自动下车。';",after:"$('body').textContent='选一条线路候车。实车停稳开门后，点「上车」。到所选站点会自动下车。\n本站正式客流、余座和满载数据尚未接通，当前未知；到站提示不代表可上车。';".replace('\n','\\n')},
  {id:'exact-direction',before:'return {row,label,route:leg.line.route,from:leg.from}',after:'return {row,label,route:leg.line.route,from:leg.from,to:leg.to}'},
  {id:'scope-and-existing-sampler-only',before:` const refreshTimes=()=>{
  const now=society.trafficTime();
  for(const item of rows){
   const text=item.label+stationWaitText(item,now);
   if(item.row.textContent!==text)item.row.textContent=text;
  }
 };`,after:` const stationScope=society.visualReturnScope();
 const refreshTimes=()=>{
  const now=society.trafficTime();
  const clockReady=!!stationScope&&stationScope===society.visualReturnScope()&&
   society.live()===true&&!society.sessionRejected()&&!society.boardingIssue()&&!document.hidden&&Number.isFinite(now)&&now>=0;
  const runs=new Map(),waits=new Map();
  for(const item of rows){
   if(clockReady&&!runs.has(item.route))runs.set(item.route,silverTraffic(item.route,now));
   const key=JSON.stringify([item.route,item.from]);
   if(clockReady&&!waits.has(key))waits.set(key,stationWaitText(item,now));
   const text=item.label+stationRunReadout({clockReady,route:item.route,from:item.from,to:item.to,
    sampled:runs.get(item.route),observed:clockReady?renderedBuses.get(item.route):null,waitText:waits.get(key)});
   if(item.row.textContent!==text)item.row.textContent=text;
  }
 };`}
 ]
}
export function patchBusPlatformReadout(city,shell){
 verify(typeof city==='string'&&typeof shell==='string'&&city.includes('function formalFinderMode')&&city.includes('function stationWaitText')&&city.includes('function silverTraffic'),'existing mode/station drift');
 const plan=stationReadoutPatchPlan();let next=city;for(const p of plan)next=unique(next,p.before,p.after);
 let inverse=next;for(const p of [...plan].reverse())inverse=unique(inverse,p.after,p.before);verify(inverse===city,'city inverse failed');
 const refs=[...shell.matchAll(/\/world63-assets\/city2d\.js\?v=[^"']+/g)];verify(refs.length===1&&!refs[0][0].includes('g10-station-readout-v1'),'shell cache drift');
 const before=refs[0][0],after=before+'-g10-station-readout-v1';return {city:next,shell:unique(shell,before,after),changes:plan,shellChange:{before,after}};
}
const pat=/"(\/[A-Za-z0-9._/-]+)":"(H4sI[A-Za-z0-9+/=]+)"/g;
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),v=>v.toString(16).padStart(2,'0')).join('');
const dec=async s=>await new Response(new Blob([Uint8Array.from(atob(s),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
const enc=async t=>{const b=new Uint8Array(await new Response(new Blob([t]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s)};
export async function composeBusPlatformReadout(parts,pin){
 verify(parts instanceof Map&&parts.size===pin.moduleCount,'module count drift');const main0=parts.get('worker.js');verify(await sha(main0)===pin.mainSha,'main drift');
 const assets=new Map();for(const m of main0.matchAll(pat)){verify(!assets.has(m[1]),'duplicate asset');assets.set(m[1],{slot:m[0],gzip:m[2]})}verify(assets.size===pin.assetCount,'assets drift');
 const city=await dec(assets.get('/city2d.js').gzip),shell=await dec(assets.get('/open-world.html').gzip);verify(await sha(city)===pin.citySha&&await sha(shell)===pin.shellSha,'asset parent drift');
 const patch=patchBusPlatformReadout(city,shell),changed=[],rollback=[];let main=main0;
 for(const [name,oldBody,newBody]of [['/city2d.js',city,patch.city],['/open-world.html',shell,patch.shell]]){
  const old=assets.get(name),gzip=await enc(newBody),after='"'+name+'":"'+gzip+'"';verify(await dec(gzip)===newBody,'gzip roundtrip');
  main=unique(main,old.slot,after);rollback.push({before:old.slot,after});changed.push({name,before:await sha(oldBody),after:await sha(newBody)})
 }
 const next=new Map(parts);next.set('worker.js',main);const restored=undoBusPlatformReadout(next,rollback);verify([...parts].every(([n,v])=>restored.get(n)===v),'full inverse');
 const nassets=new Map([...main.matchAll(pat)].map(m=>[m[1],m[2]]));verify(nassets.size===assets.size,'asset count changed');
 for(const [name,v]of assets)if(name!=='/city2d.js'&&name!=='/open-world.html')verify(nassets.get(name)===v.gzip,'unrelated asset '+name);
 return {next,rollback,proof:{before:pin.mainSha,after:await sha(main),inverse:await sha(restored.get('worker.js')),changed,unchangedModules:parts.size-1,unchangedAssets:assets.size-2,scope:"station-display-only",formalWrites:0}};
}
export function undoBusPlatformReadout(next,rollback){const restored=new Map(next);let main=restored.get('worker.js');for(const c of [...rollback].reverse())main=unique(main,c.after,c.before);restored.set('worker.js',main);return restored;}
