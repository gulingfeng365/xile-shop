// Public rendering projection for an original airport visit. The private
// scene host validates the actual actor, door and services before issuing
// this compact itinerary. Never treat a city waiting hall as an airport.
import {routeMetres} from './city2d-map-contract.js';
import {airAirport} from './city2d-rebuild-air-airport.js';
import {along} from './city2d-rebuild-air-geometry.js';
import {commercialStages,projectJourney} from './city2d-rebuild-air-journey.js';
import {projectPractice} from './city2d-rebuild-air-practice.js';

export function deskPose(site,stage='desk'){
  return {kind:'air',stage,phase:stage,siteId:site.id,from:site.id,to:site.id,
    point:site.gatePoint,heading:-Math.PI/2,elevationM:site.terminalM,speedMps:0,remainingMs:0};
}
export function terminalPassage(site,stage,at,nowMs,access=null){
  const entry=stage==='entry';
  const path=entry?[access,...site.access]:site.access.slice().reverse();
  const distanceM=routeMetres(path),durationMs=Math.ceil(distanceM/1.4*1000);
  const f=Math.min(1,(nowMs-at)/durationMs);
  const pose=deskPose(site,f<1?stage:entry?'desk':'outside');
  return {...pose,...along(path,f*distanceM),speedMps:f<1?1.4:0,remainingMs:Math.max(0,at+durationMs-nowMs)};
}

export function projectAirport(itinerary,nowMs){
  const {from,stage,at,access}=itinerary;
  const site=airAirport(from);
  if(!site||itinerary.kind!=='air'||!Number.isFinite(nowMs)||nowMs<at)throw Error('invalid airport visit');
  if(stage==='entry'||stage==='exit')return terminalPassage(site,stage,at,nowMs,access);
  if(stage==='trainer')return projectPractice(itinerary,nowMs);
  if(stage==='sim-menu')return deskPose(site,stage);
  if(stage==='sim')return {...deskPose(site,stage),phase:'sim-'+itinerary.model.status};
  if(['desk','jobs','contract'].includes(stage))return deskPose(site,stage);
  if(commercialStages.includes(stage))return projectJourney(itinerary,nowMs,deskPose,terminalPassage);
  throw Error('unknown air scene');
}
