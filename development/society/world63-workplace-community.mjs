// Existing public community buildings only. This directory has no input
// for accounts, hire records, balances or prices. Never materialize lots
// when filtering names. A click always observes the current map again.
export function communityDirectory({active,getMap,getRecords,byDoor,builds,cityNames,
  width,originY,walkable,pedestrianRoadPlace,workplaceDoorApproach}){
  const planFor=(id,records)=>{
    const p=records?.[id];
    if(!byDoor.has(id) || p?.phase!=='open' || ![1,2,3].includes(p.kind))return;
    return builds[p.kind];
  };
  const read=()=>{
    if(!active())return [];
    const records=getRecords();
    return Object.keys(records||{}).filter(id=>planFor(id,records))
      .map(id=>[id,records[id].kind]);
  };
  function point(id,kind,previous){
    if(!active())return;
    const records=getRecords(),plan=planFor(id,records),q=byDoor.get(id);
    if(!plan || (kind!=null&&records[id].kind!==kind))return;
    const map=getMap(),access=workplaceDoorApproach(map,id);
    if(!access || access.city!==q.city)return;
    const t=map.at(q.i*width,originY(q.j)),lot=map.venues.get(id);
    if(!lot || !t?.lots?.includes(lot) || lot.use!==plan.use || lot.name!==plan.name ||
       lot.id!==q.key*4+q.slot || lot.firm!=null || lot.sector!=null || lot.branch!=null ||
       lot.schoolIndex!=null || lot.terminal || lot.tower)return;
    const valid=(x,y)=>[x,y].every(Number.isFinite) &&
      Math.hypot(x-access.door[0],y-access.door[1])<29 && map.at(x,y)===t &&
      pedestrianRoadPlace(t,x,y)!=='road' && walkable(x,y,0);
    // Keep the actual entry foot for a normal exit, if still valid and
    // still closest to the very same door. Never reuse an adjacent shop.
    if(previous && valid(previous.x,previous.y)){
      const gap=p=>Math.hypot(p[0]-previous.x,p[1]-previous.y);
      if(Object.entries(t.stops).every(([key,p])=>key===id||gap(p)>gap(access.door)))
        return [previous.x,previous.y];
    }
    return valid(...access.point)?access.point.slice():undefined;
  }
  return {
    stamp:()=>JSON.stringify(read()),
    rows:()=>read().map(([id,kind])=>{
      const q=byDoor.get(id),{name}=builds[kind],city=q.city,town=cityNames[city];
      const zone=q.name.slice(0,2),side=q.slot===2?'西侧':'东侧';
      return {key:'door:'+id,city,name,aliases:[town+name,town+zone+name],
        detail:town+' · '+zone+side+' · 已建成',near:[q.i*width+420,originY(q.j)+360],
        point:()=>point(id,kind)??null};
    }),
    covers:key=>typeof key==='string' && key.startsWith('door:') && active() && !!planFor(key.slice(5),getRecords()),
    exit:(id,previous)=>byDoor.has(id)?point(id,undefined,previous):undefined
  };
}
