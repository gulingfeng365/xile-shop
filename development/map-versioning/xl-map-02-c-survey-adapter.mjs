// C consumes a shared survey's explicit tile stream; no independent world generator.
import {width,originY} from '../../site/city2d-region.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {project} from '../../site/city2d-nation.js';
import {apartment,wards} from '../../site/city2d-atlas.js';
import {reviewResidentialLot,summarizeDistricts} from './xl-map-02-c-residential.mjs';
export function surveyAdditionalUrbanResidential(map,regions,samples){
 if(!map?.at||!samples?.[Symbol.iterator]||!Array.isArray(regions))throw Error('survey inputs required');
 const named=new Set(wards.map((_,i)=>apartment(i).id)),visited=new Set(),seen=new Set(),records=[],skipped={named:0,rural:0,unmeasured:0};
 if(named.size!==1890)throw Error('unexpected named catalogue');
 for(const s of samples){
  if(!Number.isSafeInteger(s.i)||!Number.isSafeInteger(s.j))throw Error('invalid sample tile');
  const t=map.at(s.i*width+300,originY(s.j)+200);
  if(!t||visited.has(t.key))continue;
  visited.add(t.key);
  for(const l of t.lots??[]){
   if(l.use!=='residential'||l.site||l.closed||l.firm!=null||l.branch!=null||/民宿|旅馆|酒店/.test(l.name??''))continue;
   if(named.has(l.plotId)){skipped.named++;continue;}
   if(l.ruralSettlement||l.ruralExistingResidential||t.rural||t.ruralHousingCandidate){skipped.rural++;continue;}
   if(seen.has(l.plotId))throw Error('duplicate residential door '+l.plotId);
   seen.add(l.plotId);
   const review=reviewResidentialLot(l);
   if(!review){skipped.unmeasured++;continue;}
   // Same physical footprint centre as D; ambiguous polygons remain unmatched.
   const district=districtAtKm(project(t.x+l.u,t.y+l.v-l.footprint/2));
   records.push({district,review,doorMapped:!!t.stops?.[l.plotId],tileKey:t.key});
  }
 }
 const summary=summarizeDistricts(regions,records);
 return {...summary,coverage:'shared-explicit-tile-survey-additional-urban-residential-only',sampledTiles:visited.size,
  namedCatalogueExcluded:named.size,skipped,records,currentMapSourceOnly:true,actualAvailable:null};
}
