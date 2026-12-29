// Keep the street door exactly as surveyed. Stops use legal spaces
// between parking bays, never unused lots or an invented turn-out.
import assert from 'node:assert/strict';
import {ruralBerth,checkedRuralBerth,ruralDirections} from '../../../../../site/city2d-rebuild-rural-stop.js';
import {streetGround} from '../../../../../site/city2d-rebuild-ground.js';
import {openDistrict} from '../../../../../site/city2d-rebuild-district.js';
import {walkLine} from '../../../../../site/city2d-rebuild-block.js';
import {junction,gridPoint,ruralSource,districtAt} from '../rural-roads.mjs';
import {put} from '../../artifact.mjs';

export function berthChoices(g,district,gate,{fleet='v-port',limit=4}={}){
  const anchor=gate.point,origin=junction(gridPoint(anchor)),options=[];
  const used=[];
  for(let shift=0;shift<=840;shift+=6){
    for(const offset of shift?[shift,-shift]:[0])for(const [dir,[u,v]] of ruralDirections.entries()){
      if((u&&anchor[1]!==origin[1]+u*walkLine)||(v&&anchor[0]!==origin[0]-v*walkLine))continue;
      const street=[anchor[0]+u*offset+v*(walkLine-96),anchor[1]+v*offset-u*(walkLine-96)];
      const q=ruralBerth(fleet,dir,street);
      if(!q||used.some(p=>Math.hypot(p[0]-street[0],p[1]-street[1])<84))continue;
      const s={anchorId:gate.id,anchor,...q};
      if(!checkedRuralBerth(g,s,fleet)||![s.anchor,s.approach,s.street,s.axisPoint,s.door].every(
        p=>districtAt(p)===district))continue;
      options.push(s);used.push(street);
      if(options.length===limit)return options;
    }
  }
  return options;
}
if(import.meta.main){
  const [od,out,n]=process.argv.slice(2);
  assert(out);
  const {a,rows}=ruralSource(od),data=[];
  for(const [district,list] of Map.groupBy(n?rows.slice(0,+n):rows,q=>q.district)){
    const g=streetGround(openDistrict(a.district(district)));
    for(const r of list)data.push({district,line:r.line,stops:r.stops.map(t=>berthChoices(g,district,t,{limit:1})[0]??null)});
  }
  const summary={lines:data.length,both:data.filter(t=>t.stops.every(Boolean)).length,
    from:data.filter(t=>t.stops[0]).length,to:data.filter(t=>t.stops[1]).length};
  console.log(put(out,{summary,data}),summary);
}
