import {plotEntry,size,row,col} from './city2d-build-plot-model.js';

export function bounds(lot,x=0,y=0){
 return {id:lot.plotId,x:x+lot.u-lot.w/2,y:y+lot.v-lot.footprint,w:lot.w,h:lot.footprint}
}

// Replace only the reserved construction box. Neighbouring features, tree
// trunks and the original CITY signpost remain in the same block.
export function fitSite(tile,lot,record){
 const local=bounds(lot),shape=bounds(lot,tile.x,tile.y);
 const idx=tile.boxes.findIndex(([x,y,w])=>x===local.x-9&&y===local.y&&w===lot.w+18);
 if(idx<0)return;
 const shell=record.exterior;
 lot.custom=shell;lot.levels=shell.floors.length;
 const w=lot.w/size,h=lot.footprint/size;
 tile.boxes.splice(idx,1,...shell.floors[0].cells.map(i=>[local.x+w*col(i),local.y+h*row(i),w,h]));
 const {x,y}=plotEntry(shape,shell);
 const sign=tile.stops[lot.plotId];
 sign[2]='试建告示牌';sign[3]='管理试建';sign[4]=[sign[0]-14,sign[1]-10,28,20];
 tile.stops['door-'+lot.plotId]=[x,y,'住宅入口','推门进入',[x-13,y-30,26,36]]
}

export async function siteRequest(id,body){
 const response=await fetch('/api/world/build?site='+encodeURIComponent(id),body?{
  method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,id,eventId:crypto.randomUUID()})
 }:{cache:'no-store'});
 const result=await response.json();
 if(!response.ok)throw Error(result.error||'地块未同步');
 return result
}
