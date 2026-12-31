import {plotEntry,size,row,col} from './city2d-build-plot-model.js';

export function bounds(lot,x=0,y=0){
 return {id:lot.plotId,x:x+lot.u-lot.w/2,y:y+lot.v-lot.footprint,w:lot.w,h:lot.footprint}
}

// Reuse the street walker's 8-unit clearance and 10-unit grid. Test the
// actual parcel, keeping adjacent buildings, tree trunks and water intact.
function shellBoxes(lot,shell){
 const local=bounds(lot),w=local.w/size,h=local.h/size;
 return shell.floors[0].cells.map(i=>[local.x+w*col(i),local.y+h*row(i),w,h])
}
function priorBoxes(tile,lot){
 if(lot.shellBoxes)return lot.shellBoxes;
 const local=bounds(lot);
 return tile.boxes.filter(([x,y,w,h])=>x===local.x-9&&y===local.y&&w===lot.w+18&&h===lot.footprint+7)
}
export function accessibleEntry(tile,lot,shell){
 const sign=tile.stops[lot.plotId],prior=new Set(priorBoxes(tile,lot));
 if(!sign||!prior.size)return null;
 const boxes=tile.boxes.filter(b=>!prior.has(b)).concat(shellBoxes(lot,shell));
 const entry=plotEntry(bounds(lot,tile.x,tile.y),shell);
 const clear=(x,y)=>{
  const u=x-tile.x,v=y-tile.y;
  if(u<0||u>=840||v<0||v>=tile.dy+560)return false;
  if(tile.water){
   const [cx,cy,rx,ry]=tile.water;
   if(((u-cx)/rx)**2+((v-cy)/ry)**2<1)return false
  }
  return !boxes.some(([a,b,w,h])=>u>=a-8&&u<=a+w+8&&v>=b-8&&v<=b+h+8)
 };
 if(!clear(entry.x,entry.y)||!clear(sign[0],sign[1]))return null;
 const start=sign.slice(0,2).map(n=>Math.round(n/10)*10);
 if(!clear(...start))return null;
 const visited=new Set([start.join()]),queue=[start];
 for(const [x,y] of queue){
  if(Math.hypot(entry.x-x,entry.y-y)<8&&clear((entry.x+x)/2,(entry.y+y)/2))return entry;
  for(const [i,j] of [[x-10,y],[x+10,y],[x,y-10],[x,y+10]]){
   const key=i+','+j;
   if(visited.has(key)||!clear(i,j)||!clear((i+x)/2,(j+y)/2))continue;
   visited.add(key);queue.push([i,j])
  }
 }
 return null
}

export function fitSite(tile,lot,record){
 const shell=record.exterior,prior=new Set(priorBoxes(tile,lot));
 if(!prior.size||!tile.stops[lot.plotId])return;
 const entry=accessibleEntry(tile,lot,shell);
 lot.custom=shell;lot.levels=shell.floors.length;
 lot.shellBoxes=shellBoxes(lot,shell);
 tile.boxes=tile.boxes.filter(b=>!prior.has(b)).concat(lot.shellBoxes);
 const sign=tile.stops[lot.plotId];
 sign[2]='试建告示牌';sign[3]='管理试建';sign[4]=[sign[0]-14,sign[1]-10,28,20];
 delete tile.stops['door-'+lot.plotId];
 if(!entry)return;
 const {x,y}=entry;
 tile.stops['door-'+lot.plotId]=[x,y,'住宅入口','推门进入',[x-13,y-30,26,36]]
}

export async function siteRequest(id,body){
 const response=await fetch('/api/world/build?site='+encodeURIComponent(id),body?{signal:AbortSignal.timeout(12000),
  method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,id,eventId:crypto.randomUUID()})
 }:{cache:'no-store',signal:AbortSignal.timeout(12000)});
 const result=await response.json();
 if(!response.ok)throw Error(result.error||'地块未同步');
 return result
}
