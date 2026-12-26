// Restore only an existing public indoor visit after the *other* lot on
// the block opens. No outside/vehicle pose, account or lease is writable.
// The historic survey is used for validation only, never for navigation.
export function communityContinuity({directory,resume,survey,byDoor,builds,
  getMap,getRecords,active,width,originY,workplaceDoorApproach}) {
  const neighbour=(q,records)=>{
    if(!q || ![2,3].includes(q.slot) || records?.[q.id]?.phase!=='open' ||
        ![1,2,3].includes(records[q.id].kind))return;
    const adjacent=byDoor.get('road-'+(q.key*4+5-q.slot));
    if(adjacent?.key!==q.key||adjacent.city!==q.city)return;
    const other=records[adjacent.id];
    if(other?.phase==='open'&&[0,1,2,3].includes(other.kind))return adjacent;
  };
  const paired=(q,adjacent,records,map)=>{
    const t=map.at(q.i*width,originY(q.j));
    if(!t?.fourLane || t.key!==q.key)return;
    for(const p of [q,adjacent]){
      const lot=map.venues?.get(p.id),kind=records[p.id].kind,plan=builds[kind];
      if(!lot || !plan || lot.plotId!==p.id || lot.city!==p.city || lot.id!==p.key*4+p.slot ||
         !t.lots.includes(lot) || t.lots.filter(l=>l.plotId===p.id).length!==1 ||
         lot.site || lot.rebuilt || lot.closed || lot.terminal || lot.tower ||
         lot.use!==plan.use || lot.name!==plan.name || lot.levels!==(kind===0?5:2) ||
         t.stops?.[p.id]?.[2]!==lot.name)return;
    }
    return t;
  };
  function restore(saved,options) {
    const regular=resume(saved,options);
    if(regular!==null || saved?.scene!=='indoor' || saved.version!==2 ||
       saved.mode!=='national-63' || !active())return regular;
    const id=saved.locationId,q=byDoor.get(id),records=getRecords(),other=neighbour(q,records);
    if(!other || records!==options.development || options.map!==getMap())return null;
    const tile=paired(q,other,records,options.map);
    const prior=survey.profiles[survey.lots[id]?.[records[id].kind-1]];
    if(!tile || !prior)return null;
    const [u,v,lo,hi]=prior;
    const dx=saved.streetX-tile.x-u,dy=saved.streetY-tile.y-v;
    // A certified old foot must have been in the same door's unique
    // interaction disk and connected to its actual collision-free apron.
    if(!(Math.hypot(dx,dy)<29 && dy>lo && dy<hi))return null;
    const current=workplaceDoorApproach(options.map,id);
    if(!current || Math.hypot(current.door[0]-saved.streetX,current.door[1]-saved.streetY)<29)return null;
    // Reuse all normal lot, room, current pavement and nearest-door checks.
    // The temporary arguments are never stored. Only a lot can be returned.
    return resume({...saved,streetX:current.point[0],streetY:current.point[1]},options);
  }
  function exit(id,previous) {
    const q=byDoor.get(id);
    if(!q||!active())return directory.exit(id,previous);
    const records=getRecords(),other=neighbour(q,records);
    if(!other)return directory.exit(id,previous);
    // While indoors the street renderer defers syncSites. Apply the
    // authoritative snapshot through its normal API *before* choosing a foot.
    const map=getMap();
    map.syncSites(records);
    if(!paired(q,other,records,map))return null;
    return directory.exit(id,previous)??null;
  }
  return {restore,exit};
}
