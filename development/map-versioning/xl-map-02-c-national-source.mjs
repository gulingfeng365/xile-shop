// Stable source record collector for the C regression and candidate renderer.
// The caller provides the shared tile sample stream, never a new world generator.
import {width,originY} from '../../site/city2d-region.js';
import {wards,apartment} from '../../site/city2d-atlas.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {project} from '../../site/city2d-nation.js';
import {ruralHousingSites} from '../../site/city2d-rural-housing-manifest.js';
import {ruralFeederSites} from '../../site/city2d-rural-feeder-manifest.js';
import {existingRuralHomes} from '../../site/city2d-rural-existing-manifest.js';
import {reviewResidentialLot} from './xl-map-02-c-residential.mjs';
import {surveyAdditionalUrbanResidential} from './xl-map-02-c-survey-adapter.mjs';
export function collectResidentialSurveyRecords(map,regions,samples){
 const records=[];
 function add(lot,district){const review=reviewResidentialLot(lot);if(!review)throw Error('listed source lot unavailable');records.push({review,district});}
 for(const i of wards.keys()){
  const h=apartment(i),t=map.at(h.i*width+420,originY(h.j)+220);
  add(t.lots.find(l=>l.plotId===h.id),districtAtKm(project(...t.stops[h.id].slice(0,2))));
 }
 function addRural(t,district){for(const r of t.ruralHousingCandidate?.receipts??[])add(map.venues.get(r.door),district);}
 for(const s of ruralHousingSites)addRural(map.at(s.spec.i*width+width/2,originY(s.spec.j)+220),s.spec.district);
 for(const s of ruralFeederSites){const tile=map.at(...s.proof.path[0].point);if(!tile.ruralFeeder)continue;addRural(tile,s.spec.district);}
 for(const r of existingRuralHomes){map.at(...r.point);add(map.venues.get(r.door),r.district);}
 const additional=surveyAdditionalUrbanResidential(map,regions,samples);
 records.push(...additional.records);
 if(new Set(records.map(r=>r.review.door)).size!==records.length)throw Error('duplicate source housing');
 return {records,additional};
}
