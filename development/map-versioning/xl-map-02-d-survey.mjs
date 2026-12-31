// XL-MAP-02 D: existing procedural map geometry, not legal inventory or operating capacity.
import {national,metre,pixelsPerKm} from '../../site/city2d-grid.js';
import {region,simulate,originY,width,column,row} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {territories} from '../../site/city2d-territories.js';
import {wards,villages} from '../../site/city2d-atlas.js';
import {schools} from '../../site/city2d-schools.js';
import {address,industries} from '../../site/city2d-jobs.js';
import {capitals,mapCities} from '../../site/city2d-cities.js';
import {terminals} from '../../site/city2d-hubs.js';
import {landmarks} from '../../site/city2d-institutions.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {project,inland} from '../../site/city2d-nation.js';
import {readFileSync} from 'node:fs';

const finitePositive=x=>Number.isFinite(x)&&x>0;
const uses=new Set(['education','healthcare','office','retail','civic']);
const sum=(a,b)=>a+b;
export function measureNonresidential(lot){
  if(!lot||!uses.has(lot.use)||lot.site||typeof lot.plotId!=='string'||!lot.plotId)return null;
  const footprintM2=finitePositive(lot.w)&&finitePositive(lot.footprint)?lot.w*lot.footprint/metre**2:null;
  const mappedLevels=Number.isSafeInteger(lot.levels)&&lot.levels>0?lot.levels:null;
  return {id:lot.plotId,use:lot.use,sector:Number.isSafeInteger(lot.sector)?lot.sector:null,schoolStage:schools[lot.schoolIndex]?.id===lot.plotId?schools[lot.schoolIndex].stage:null,footprintM2,mappedLevels,
    rectangularRepeatScenarioM2:footprintM2!=null&&mappedLevels!=null?footprintM2*mappedLevels:null,
    verifiedGrossM2:null,verifiedUsableM2:null,verifiedOperatingCapacity:null};
}
// A proposal must provide explicit verified floor areas and allocations; never
// derives actual seats, beds, jobs or stock from a name, floor count or facade.
export function assessFloorProposal({footprintM2,floors}={}){
  if(!finitePositive(footprintM2)||!Array.isArray(floors)||!floors.length)return null;
  const ids=new Set();let grossM2=0,usableM2=0;
  for(const floor of floors){
    if(!floor||!Number.isSafeInteger(floor.level)||ids.has(floor.level)||!finitePositive(floor.grossM2)||
      !Number.isFinite(floor.commonM2)||floor.commonM2<0||!Number.isFinite(floor.equipmentM2)||floor.equipmentM2<0||
      floor.commonM2+floor.equipmentM2>floor.grossM2||!Array.isArray(floor.spaces))return null;
    if(floor.level===1&&floor.grossM2>footprintM2)return null;
    const usable=floor.grossM2-floor.commonM2-floor.equipmentM2;
    if(floor.spaces.some(s=>typeof s?.use!=='string'||!s.use||!finitePositive(s.areaM2))||
       floor.spaces.map(s=>s.areaM2).reduce(sum,0)>usable)return null;
    ids.add(floor.level);grossM2+=floor.grossM2;usableM2+=usable;
  }
  return {grossM2,usableM2,scope:'proposal-only',verifiedOperatingCapacity:null};
}
export function enumerateSurveySampleTiles(designRows){
  if(!national||metre!==24||mapCities.length!==63)throw Error('wrong-national-map-baseline');
  const districts=territories.filter(t=>t.tier==='district');
  if(districts.length!==296||territories.filter(t=>t.tier==='state').length!==12)throw Error('wrong-administrative-baseline');
  const reports=new Map(districts.map(d=>[d.id,{district:d.id,city:d.parentId,designPointCount:0}]));
  const samples=new Map();
  function add(q,source,id=q.id){
    const key=q.i+','+q.j;
    if(!samples.has(key))samples.set(key,{i:q.i,j:q.j,expected:new Map(),sources:new Set()});
    const s=samples.get(key);s.sources.add(source);
    if(typeof id==='string')s.expected.set(id,source);
  }
  for(const q of wards)add(q,'ward',null);
  for(const q of villages)add(q,'village',null);
  for(const q of schools)add(q,'school');
  for(const q of capitals)add(q,'capital',q.campus);
  for(const q of landmarks)add(q,'landmark');
  for(const q of terminals)add(q,'terminal',null);
  for(const [c] of mapCities.entries())for(const [n] of industries.entries()){const q=address(c,n);add(q,'industry');}
  if(!Array.isArray(designRows)||designRows.length!==296||new Set(designRows.map(r=>r[0])).size!==296)throw Error('wrong-design-sample-baseline');
  for(const [district,city,,,,,,,places] of designRows){
    const report=reports.get(district);
    if(!report||report.city!==city)throw Error('district-design-mismatch');
    for(const [, ,point] of places){
      if(districtAtKm(point)!==district||!inland(...point))continue;
      const [x,y]=point.map(v=>v*pixelsPerKm);
      add({i:column(x),j:row(y)},'design-settlement-sample',null);
      report.designPointCount++;
    }
  }
  return {samples:[...samples.values()],districts:[...reports.values()]};
}
export function surveyNonresidential(map,designRows){
  const selection=enumerateSurveySampleTiles(designRows);
  const reports=new Map(selection.districts.map(d=>[d.district,{...d,buildings:[],observedCount:0,observedFootprintM2:null}]));
  const samples=selection.samples;
  const orphan=[],missing=[],seen=new Map();
  for(const s of samples){
    const tile=map.at(s.i*width+300,originY(s.j)+200);
    for(const [id,source] of s.expected)if(!tile?.lots?.some(l=>l.plotId===id&&l.use&&!l.site))missing.push({id,source});
    for(const lot of tile?.lots??[]){
      const row=measureNonresidential(lot);if(!row)continue;
      const district=districtAtKm(project(tile.x+lot.u,tile.y+lot.v-lot.footprint/2));
      const terminal=terminals.find(t=>t.i===s.i&&t.j===s.j&&row.id==='metro-'+tile.key);
      const door=tile.stops?.[row.id];const rect=[tile.x+lot.u-lot.w/2,tile.y+lot.v-lot.footprint,lot.w,lot.footprint];
      const record={...row,footprintRectWorld:rect,originalFacing:lot.facing??null,
        originalDoorWorld:Array.isArray(door)&&door.slice(0,2).every(Number.isFinite)?door.slice(0,2):null,terminalMode:terminal?.mode??null,district,source:[...s.sources],tileKey:tile.key,i:s.i,j:s.j,doorMapped:!!tile.stops?.[row.id]};
      if(seen.has(row.id))throw Error('duplicate mapped building: '+row.id);seen.set(row.id,record);
      if(!reports.has(district)){orphan.push(record);continue}
      const r=reports.get(district);r.buildings.push(record);
      r.observedCount++;
      if(row.footprintM2!=null)r.observedFootprintM2=(r.observedFootprintM2??0)+row.footprintM2;
    }
  }
  return {scope:'source-map-atlas-catalogues-and-design-settlement-samples-only',sampledTileCount:samples.length,
    districts:[...reports.values()],orphan,missing,observedCount:seen.size,verifiedOperatingCapacity:null};
}
export function buildSurvey(){return surveyNonresidential(expand(region(simulate(0)),0,()=>{}),JSON.parse(readFileSync(new URL('../society/world63-pop-district-settlement-candidate.json',import.meta.url),'utf8')))}
