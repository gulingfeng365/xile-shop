import {readFileSync} from 'node:fs';
import * as space from '../../world/space.mjs';
import {surveyRuralProduce} from './rural-produce-survey.mjs';

const read=name=>JSON.parse(readFileSync(new URL('../../../design/world/'+name,import.meta.url),'utf8'));
const rules=read('city-scale-rules.json'),grid=read('terrain.json');
if(rules.version!==space.metadata.version||rules.frame!==space.metadata.frame||rules.status!=='candidate'||
   rules.cellKm!==4||!Array.isArray(grid))throw new TypeError('Terrain is not the expected candidate grid');

const neutral=(survey,review)=>({
 ...survey,review,terrainSample:null,plantingWindow:null,expectedYield:null
});

// Use only the containing 4 km sample. Near boundaries a more convenient
// neighbor can belong to another district and is not evidence for this site.
export function reviewRuralCrop(settlementId,context){
 const survey=surveyRuralProduce(settlementId,context);
 if(!survey.district)return neutral(survey,'no-resolved-district');
 const settlement=space.getSettlementSpace(settlementId,context);
 const {eastKm,southKm}=settlement,{cellKm}=rules;
 const center=v=>Math.floor(v/cellKm)*cellKm+cellKm/2;
 const east=center(eastKm),south=center(southKm);
 const indexes=space.getTile(eastKm,southKm,context)?.layers.terrain;
 if(!Array.isArray(indexes))return neutral(survey,'sample-missing');
 const matches=indexes.filter(i=>Number.isSafeInteger(i)&&i>=0&&grid[i]?.x===east&&grid[i]?.y===south);
 if(!matches.length)return neutral(survey,'sample-missing');
 if(matches.length!==1)return neutral(survey,'sample-ambiguous');
 const [index]=matches;
 const row=grid[index];
 if(row.districtId!==survey.district)return neutral(survey,'sample-in-other-district');
 const {crop,soil,slopeDeg,waterDistanceKm,rainMm,meanC}=row;
 if([crop,soil].some(x=>typeof x!=='string'||!x.trim())||[slopeDeg,waterDistanceKm,rainMm].some(x=>!Number.isFinite(x)||x<0)||
    !Number.isFinite(meanC))return neutral(survey,'sample-invalid');
 const review=crop===survey.ecology.crop?'district-and-sample-agree':'compare-local-crop-before-planning';
 return {...neutral(survey,review),terrainSample:{
  source:'terrain.json',classificationSource:'tools/world/environment.py',
  rowIndex:index,scope:'candidate-cell-center-not-a-parcel',cellKm,centerEastSouthKm:[east,south],
  distanceFromSettlementKm:Math.hypot(east-eastKm,south-southKm),
  crop,soil,slopeDeg,waterDistanceKm,rainMm,meanC
 }};
}
