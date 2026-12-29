// Price an optional second surface entrance against the real entrance at
// the same station, never against another platform. A shorter walk must
// compensate for the extra corridor and the second elevator stop.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {openDistrict,sideLift} from '../../../site/city2d-rebuild-district.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {metre as m} from '../../../site/city2d-grid.js';
import {walkBoth} from './regional.mjs';
import {cityRow,installCity} from './through-city.mjs';
import {planRailLinks} from './rail-link.mjs';
import {galleryClear} from './rail-link-ground.mjs';
import {surveyCorridor} from './through-shape.mjs';
import {surveyInput} from './station-roads-survey.mjs';
import {hydrography} from './settlement-audit.mjs';
import {parentPin,dist,precision} from './station-scan.mjs';

function links(shard,line,ctx){
  const ids=new Set(line.stations.map(s=>s.id));
  const rows=planRailLinks({...shard,metro:{...shard.metro,lines:[...shard.metro.lines,line]}},ctx).links;
  return new Set(rows.flatMap(r=>[r.a,r.b]).filter(s=>ids.has(s)));
}
function candidates(view,ground,s){
  const [x,y]=s.shaft,r=160*m,sites=[];
  const origin=view.locate(s.plotId);
  for(const block of view.around([x-r,y-r,r*2,r*2])){
    if(block.extension||block.stations?.length)continue;
    for(const lot of block.lots){
      if(origin.settlementId!==lot.settlementId||origin.id===lot.id)continue;
      const g=sideLift(block,lot,'secondary',s.name);
      const gap=dist(g.shaft,s.shaft);
      if(gap<52||gap>160||!galleryClear(view,s.shaft,g.shaft))continue;
      const access=dist(g.point,lot.point);
      if(access>50)continue;
      const value=lot.spec.people??lot.spec.workstations??lot.spec.capacity?.amount??0;
      if(!value)continue;
      const dx=Math.abs(x-g.shaft[0])/m,dy=Math.abs(y-g.shaft[1])/m;
      const score=dx+dy-gap+Math.log(1+Math.min(value,800))*5+(lot.spec.kind===origin.spec.kind?0:15)-access/3;
      sites.push({g,lot,gap,score});
    }
  }
  const used=new Set(),choices=[];
  for(const {g,lot,gap,score} of sites.sort((a,b)=>b.score-a.score)){
    const key=g.shaft.join('/');
    if(used.has(key))continue;
    used.add(key);
    const arrive=walkBoth(ground,lot.point,g.point,90);
    if(arrive==null)continue;
    const direct=walkBoth(ground,lot.point,s.point,800);
    const via=arrive+gap;
    if(direct==null||via+s.depthM+10>800||direct-via<36)continue;
    choices.push({door:lot.id,beforeM:precision(direct),afterM:precision(via),score:score+(direct-via)*.35});
    if(choices.length===5)break;
    if(used.size>26)break;
  }
  return choices.sort((a,b)=>b.score-a.score);
}
export function addExits(shard,input,context){
  const spec=structuredClone(input.spec),view=openDistrict(shard),ground=streetGround(view);
  const {line}=cityRow(shard,spec),transfers=links(shard,line,context);
  const clear=surveyCorridor(context.boundary,context.water,shard);
  const added=[];
  for(const [i,s] of line.stations.entries()){
    if(transfers.has(s.id))continue;
    for(const {door,beforeM,afterM} of candidates(view,ground,s)){
      spec.plots[i].push(door);
      const next=cityRow(shard,spec,{assign:true});
      if(clear(next.groups,next.shape,shard.metro.lines)?.includes(spec.depthM)){
        spec.id=next.line.id;
        added.push({station:s.id,door,beforeM,afterM});
        break;
      }
      spec.plots[i].pop();
    }
  }
  const next=structuredClone(shard),newLine=installCity(next,spec),built=streetGround(openDistrict(next));
  const actual=links(shard,newLine,context);
  if([...transfers].some(id=>!actual.has(id)))return {...input,exits:[]};
  for(const {station,door,beforeM,afterM} of added){
    const a=newLine.stations.find(s=>s.id===station),b=a.exits[0],entry=view.locate(door).point;
    assert.equal(b.plotId,door);
    assert.equal(precision(walkBoth(built,entry,a.point,800)),beforeM);
    assert.equal(precision(walkBoth(built,entry,b.point,90)+dist(a.shaft,b.shaft)),afterM);
  }
  return {spec,report:{...input.report,connections:actual.size},exits:added};
}
if(import.meta.main){
  const [src,file,out]=process.argv.slice(2),read=f=>JSON.parse(readFileSync(f));
  const {boundaries}=surveyInput(),water=hydrography(),{results}=read(file);
  const data=results.map(entry=>{
    const id=entry.spec.district,shard=read(join(src,id+'.json'));
    const row=addExits(shard,entry,{boundary:boundaries.get(id),water});
    console.log(id,row.report.stations,row.report.connections,row.exits.length);
    return row;
  });
  writeFileSync(out,JSON.stringify({parent:parentPin,results:data})+'\n',{flag:'wx'});
}
