// Anonymous server positions only. Never extrapolate or persist identifiers.
// Charge transit time against the short TTL, independently for each walker.
function sample(w,viewport,stamp){
 if(!w||!Number.isSafeInteger(w.x)||!Number.isSafeInteger(w.y)||![1,-1].includes(w.dir)||
   !Number.isSafeInteger(w.ttl)||w.ttl<=0||w.ttl>2500||
   !(Math.hypot(w.x-viewport.x,w.y-viewport.y)<=1500))return null;
 return {x:w.x,y:w.y,dir:w.dir,until:stamp+w.ttl};
}

export function workdaySnapshot(packet,stamp){
 if(!Number.isFinite(stamp)||packet.modelPlans.length>=12)return null;
 const pilot=sample(packet.workdayWalk,packet.viewport,stamp);
 if(packet.workdayWalks===undefined)return pilot;
 const list=packet.workdayWalks;
 if(packet.workdayStreetSource!=='verified-materialized-street-v1'||!Array.isArray(list)||
    packet.sceneLayer!=null||packet.sceneDensityMode!=null||packet.committedLayerAvailable!=null||
    list.length+packet.modelPlans.length+Number(!!pilot)>12)return pilot;
 const walks=pilot?[pilot]:[];
 for(const raw of list){
  if(!raw||Object.keys(raw).some(k=>!['x','y','dir','ttl'].includes(k)))continue;
  const w=sample(raw,packet.viewport,stamp);
  if(w&&!walks.some(a=>Math.hypot(w.x-a.x,w.y-a.y)<32))walks.push({...w,verifiedStreet:true});
 }
 return walks.length?{walks,until:Math.max(...walks.map(w=>w.until))}:null;
}

export function addWorkdayWalker(result,snapshot,stamp,viewer,scope){
 if(!snapshot||!Number.isFinite(stamp)||viewer.worldVersion!==scope.worldVersion)return;
 for(const w of snapshot.walks??[snapshot]){
  const d=Math.hypot(w.x-viewer.x,w.y-viewer.y);
  if(stamp>=w.until||!(d<=1500)||w.verifiedStreet&&d<32||result.length>=12||
     result.some(a=>Math.hypot(w.x-a.x,w.y-a.y)<32))continue;
  const activity=w.verifiedStreet?'街面步行':'前往上班';
  result.push({id:'workday-street',x:w.x,y:w.y,dir:w.dir,step:0,room:'street',
   name:w.verifiedStreet?'居民':'通勤居民',color:'#37695f',phase:activity,activity,
   intent:w.verifiedStreet?'walk':'commute',formalPresence:false,
   positionAuthority:'visual-only',solid:false,interactable:false});
 }
}
