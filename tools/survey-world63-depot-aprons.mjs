import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {address} from '../site/city2d-jobs.js';
import {surveyFreightApron} from '../site/city2d-depot-bays.js';
const w=region(simulate(0));expand(w,0,()=>{});
const list=[];
for(let city=0;city<63;city++){
 const a=address(city,8),t=w.at(a.i*width,originY(a.j)),p=surveyFreightApron(w,city);
 list.push(p?[p.x-t.x,p.y-t.y,Math.round(p.heading/(Math.PI/2)),p.access.x-t.x,p.access.y-t.y]:null);
}
console.log('// Sector-8 marked aprons surveyed against r9 ground. Revalidate live props before painting or boarding.\nexport const depotAprons='+JSON.stringify(list,null,0)+';');
console.error(list.filter(Boolean).length+'/63');
