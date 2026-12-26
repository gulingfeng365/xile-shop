// The commercial map cache is populated by visiting its tile. Resolve a
// remembered visit through the current company projection, never by name.
export function resumeFirmVisit(saved,{map,companies,national,owner,width,originY,
  frontage,products,cityNames,blocker,walkable}){
  if(!owner||!national||saved?.scene!=='indoor'||typeof saved.locationId!=='string'||
     !saved.locationId.startsWith('front-'))return;
  const {locationId:id,streetX,streetY,x,y,floor}=saved;
  const m=/^front-(0|[1-9]\d?)-(0|[1-9]\d{0,2})$/.exec(id);
  if(!m||saved.version!==2||saved.mode!=='national-63'||!Array.isArray(companies)||
     !Number.isSafeInteger(floor)||floor<1||floor>3||
     ![x,y,streetX,streetY].every(Number.isFinite))return null;
  const city=+m[1],site=+m[2];
  if(city>=cityNames.length||site>=648)return null;
  let firm=-1;
  for(let i=0;i<companies.length;i++){
    const f=companies[i];
    if(f?.city!==city||!Array.isArray(f.sites)||!f.sites.includes(site))continue;
    if(firm!==-1||!Number.isInteger(f.sector)||!products[f.sector]||f.open!==true||f.sealed||
       typeof f.name!=='string'||!f.name.trim()||f.sites.indexOf(site)!==f.sites.lastIndexOf(site))return null;
    firm=i;
  }
  if(firm<0)return null;
  const f=companies[firm],q=frontage(city,site);
  const tile=map.at(q.i*width,originY(q.j)),door=tile?.stops?.[id];
  const lot=map.venues.get(id);
  const spine=tile?.network?.spine;
  const area=spine?spine.name+(tile.avenue?' × '+tile.avenue.road:''):cityNames[city];
  if(!lot||lot.plotId!==id||q.id!==id||tile?.area!==area||
     (spine&&(spine.city!==city||spine.i!==q.i))||
     (tile.place?.area?.city??tile.place?.city??tile.urbanCity??city)!==city||!tile.lots.includes(lot)||
     tile.lots.filter(l=>l.plotId===id).length!==1||lot.id!==tile.key*4+q.slot||
     lot.city!==city||lot.sector!==f.sector||lot.firm!==firm||lot.use!==products[f.sector].use||
     lot.closed!==false||lot.site||lot.rebuilt||lot.tower||lot.terminal||
     lot.name!==f.name+(site===f.sites[0]?'':'分店')||lot.form!==f.form||
     !Array.isArray(door)||door[2]!==lot.name||floor>(lot.h>=140?3:2))return null;
  // All registered fronts use the south entrance in the current recipe.
  const gap=p=>Math.hypot(streetX-p[0],streetY-p[1]);
  if(lot.facing!=='S'||door[0]!==tile.x+lot.u||door[1]!==tile.y+lot.v+30||
     !(gap(door)<29)||map.at(streetX,streetY)!==tile||!walkable(streetX,streetY,0)||
     Object.entries(tile.stops).some(([k,p])=>k!==id&&gap(p)<=gap(door))||
     blocker(id+':'+floor,x,y,map,true))return null;
  return lot;
}
