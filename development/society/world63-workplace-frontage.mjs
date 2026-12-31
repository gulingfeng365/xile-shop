// Map-owner hookup. Call only when creating an otherwise complete tile,
// before registration. Keep the two old markers until a workplace opens.
// The live map is not queried recursively while its block is being built.
import {sites,builds} from '../../site/city2d-development.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {streetEntry} from './world63-workplace-door.mjs';

export function repairWorkplaceFrontage(tile,development,world){
  const pair=sites.get(tile.key);
  if(!pair || tile.water || tile.terminal || tile.roadWorks || !tile.lots || pair.length!==2) return 0;
  const records=pair.map(q=>development?.[q.id]);
  const open=records.map(r=>r?.phase==='open');
  if(open[0]===open[1])return 0;
  const index=open[0]?0:1,q=pair[index],kind=records[index].kind;
  if(kind!==1 && kind!==2)return 0;
  const lots=tile.lots.filter(l=>l.plotId===q.id);
  const lot=lots[0],door=tile.stops?.[q.id],side=q.slot===2?'E':'W';
  if(lots.length!==1 || !Array.isArray(door) || !lot || lot.site || lot.closed || lot.rebuilt ||
     lot.tower || lot.terminal || lot.officeCode || lot.firm!=null || lot.levels!==2 ||
     lot.use!==builds[kind].use || lot.name!==builds[kind].name || door[2]!==lot.name ||
     lot.facing!==side || lot.city!==q.city || lot.id!==q.key*4+q.slot ||
     (tile.place?.area?.city??tile.place?.city??tile.urbanCity)!==q.city)return 0;
  const {u,v,w,footprint}=lot;
  if(![u,v,w,footprint].every(Number.isFinite))return 0;
  const center=tile.x+u,base=tile.y+v,direction=side==='E'?1:-1;
  const edge=center+direction*w/2;
  if(door[0]!==edge+direction*30 || door[1]!==base-footprint/2 ||
     pedestrianRoadPlace(tile,door[0],door[1])!=='road')return 0;
  // Limit all collision checks to the tile being assembled. Existing
  // side doors with a usable street approach retain their original pose.
  const view={w:world.w,h:world.h,top:world.top,at:(x,y)=>
    x>=tile.x&&x<tile.x+840&&y>=tile.y&&y<tile.y+560+tile.dy?tile:null};
  if(streetEntry(view,{tile,door,facing:side},[edge+direction*12,door[1]]))return 0;
  const point=[center,base+30];
  if(Object.entries(tile.stops).some(([id,p])=>id!==q.id&&Math.hypot(p[0]-point[0],p[1]-point[1])<58))return 0;
  const access=streetEntry(view,{tile,door:point,facing:'S'});
  if(!access || Math.hypot(access.approach[0]-point[0],access.approach[1]-point[1])<18)return 0;
  // The painter and interaction owner both derive the entrance from this
  // stop. Do not change the plot, survey rectangle, structure or road.
  lot.facing='S';
  [door[0],door[1]]=point;
  return 1;
}
