// Only the public rescue branch is missing from the national finder.
// Use the same catalog as the map generator. Resolving a search label must
// never materialize 63 blocks, produce a resident, or grant access.
export function rescueDestinations({owner,national,cityNames,post,width,originY,
  getMap,destinationTile,publicDoorPoint,walkable}) {
  const rows=new Map();
  if (!owner || !national || cityNames.length!==63) return rows;
  for (const [city,town] of cityNames.entries()) {
    const q=post(city,2);
    if (!town || !q || q.branch!==2 || q.city!==city || q.id!=='post-'+city+'-2' ||
        ![q.i,q.j].every(Number.isSafeInteger) || !q.name) continue;
    const {i,j,id}=q,key='door:'+id,name=town+q.name;
    const left=i*width,top=originY(j);
    if (![left,top].every(Number.isFinite)) continue;
    rows.set(key,{key,name,city,detail:town+' · 消防救援',
      aliases:[town+'消防站','消防站',q.name],near:[left+420,top+360],
      point(){
        // A works refresh can replace the entire world while the search
        // dialog is open. Re-read the venue, stop and walkability together.
        const tile=destinationTile(i,j),map=getMap();
        const lots=tile?.lots?.filter(l=>l.plotId===id),door=tile?.stops?.[id];
        if (tile?.x!==left || tile?.y!==top || tile.place?.area?.city!==city ||
            lots?.length!==1 || !Array.isArray(door) || door[2]!==name ||
            ![door[0],door[1]].every(Number.isFinite)) return null;
        const lot=lots[0];
        if (map?.venues?.get(id)!==lot || lot.use!=='civic' || lot.branch!==2 ||
            lot.city!==city || lot.name!==name || lot.closed || lot.site || lot.rebuilt ||
            lot.tower || lot.terminal || lot.facing!=='S' ||
            door[0]!==left+lot.u || door[1]!==top+lot.v+30) return null;
        const p=publicDoorPoint(tile,id);
        if (!p || p[0]!==door[0] || p[1]!==door[1] || map.at(p[0],p[1])!==tile ||
            !walkable(p[0],p[1],0)) return null;
        return p.slice(0,2);
      }});
  }
  return rows;
}
