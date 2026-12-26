// A cold render cache can lack a known public venue. Resolve the saved
// street foot from the original city map; never synthesize a door or pose.
// undefined means "use the existing owner". null rejects a recognized venue.
export function resumeWorkplace(saved,{map,national,owner,schools,post,width,originY,blocker,walkable,
  byDoor,builds,development,pedestrianRoadPlace,workplaceDoorApproach}) {
  if(!owner || !national || saved?.scene!=='indoor' || typeof saved.locationId!=='string') return;
  const {locationId:id,floor,streetX,streetY,x,y}=saved;
  const fire=/^post-(0|[1-9]\d?)-2$/.exec(id);
  const school=!fire && /^road-\d+$/.test(id) && schools.find(s=>s.id===id);
  const parcel=!fire && !school && byDoor?.get(id);
  if (!fire&&!school&&!parcel) return;
  const record=parcel && development?.[id];
  // Apartments belong to the housing resolver. A surveyed board alone
  // cannot restore a workplace or grant entry before actual completion.
  if (parcel && record?.phase==='open' && record.kind===0) return;
  if (parcel && (record?.phase!=='open' || ![1,2,3].includes(record.kind) ||
      !builds?.[record.kind] || typeof pedestrianRoadPlace!=='function')) return null;
  if (!Number.isSafeInteger(floor) || floor<1 || floor>(fire||parcel?2:3) ||
      ![x,y,streetX,streetY].every(Number.isFinite) || streetX<0 || streetY<0 ||
      (fire && +fire[1]>=63)) return null;
  const ref=school || parcel || post(+fire[1],2);
  if (!ref || ref.id!==id) return null;
  const tile=map.at(ref.i*width,originY(ref.j));
  const lots=tile?.lots?.filter(lot=>lot.plotId===id);
  const door=tile?.stops?.[id];
  if (lots?.length!==1 || !Array.isArray(door) || !door.slice(0,2).every(Number.isFinite) ||
      !(Math.hypot(streetX-door[0],streetY-door[1])<29)) return null;
  const lot=lots[0],room=id+':'+floor;
  if (map.venues?.get(id)!==lot || lot.closed || lot.tower || lot.terminal || lot.site || lot.rebuilt ||
      lot.city!==ref.city || (tile.place?.area?.city??tile.place?.city??tile.urbanCity)!==ref.city ||
      lot.name!==door[2] || !Number.isSafeInteger(lot.levels??(fire?2:1)) || floor>(lot.levels??(fire?2:1)) ||
      (fire && (lot.branch!==2 || lot.use!=='civic')) ||
      (school && (lot.schoolIndex!==ref.index || lot.name!==ref.name || lot.use!=='education'))) return null;
  if (parcel) {
    const plan=builds[record.kind];
    const access=workplaceDoorApproach?.(map,id);
    if (!access || access.city!==parcel.city || tile.key!==parcel.key || lot.id!==tile.key*4+parcel.slot ||
        lot.levels!==2 || lot.name!==plan.name || lot.use!==plan.use || lot.sector!=null ||
        lot.branch!=null || lot.firm!=null || lot.schoolIndex!=null ||
        pedestrianRoadPlace(tile,...access.point)==='road') return null;
    // Some older stops straddle a lane. The stored foot must be connected
    // to the verified pavement. No new street location is written here.
    const [u,v]=access.point;
    const steps=Math.ceil(Math.hypot(u-streetX,v-streetY));
    if(steps>58)return null;
    for(let i=1;i<=steps;i++){
      const a=streetX+(u-streetX)*i/steps,b=streetY+(v-streetY)*i/steps;
      if(map.at(a,b)!==tile||!walkable(a,b,0))return null;
    }
  }
  const sameBlock=map.at(streetX,streetY);
  if (sameBlock?.key!==tile.key || !walkable(streetX,streetY,0) ||
      blocker(room,x,y,map,true)) return null;
  // The same nearest-door rule as the street interaction owner. A saved
  // radius must not select a farther entrance or a different unit.
  let closest=null,best=29;
  for (const [key,p] of Object.entries(tile.stops)) {
    const d=Math.hypot(streetX-p[0],streetY-p[1]);
    if(d<best){best=d;closest=key}
  }
  return closest===id ? lot : null;
}
