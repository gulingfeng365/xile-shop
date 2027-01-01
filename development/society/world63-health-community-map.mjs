// Deterministic map for the explicitly synthetic, separately approved community clinic.
// No production map state or world clock mutation.
import {communityClinic} from './world63-health-service-community-route.mjs';
import {developmentEntrance,develop,settleSites} from '../../site/city2d-development.js';
import {expand} from '../../site/city2d-roam.js';
import {simulate,region} from '../../site/city2d-region.js';
const need=(v,message='community map mismatch')=>{if(!v)throw Error(message)};
const equal=(x,y)=>need(x===y);
const plotId='road-1041035586',city=5,opening=Date.UTC(2026,11,24,23,30);
export function clinicMap(workplaces){
 const map=expand(region(simulate(0)),0,()=>{}),model={now:opening-7200000,
  firms:[{city,sector:9,open:true,stock:3,cash:0,name:'麦塘合成演练营造社'}]};
 const adjacent='road-1041035587';
 for(const [id,kind,cost,ms] of [[plotId,2,420,1800000],[adjacent,-1,60,600000],[adjacent,3,320,1800000]]){
  const [delta]=develop(model,{id,kind},developmentEntrance(id),(ok,r)=>need(ok,r));
  equal(delta,-cost);map.syncSites(model.development);
  if(id===plotId)equal(communityClinic(map,workplaces,city,id),null);
  model.now+=ms;need(settleSites(model,model.now));map.syncSites(model.development);
 }
 equal(model.firms[0].stock,0);equal(model.firms[0].cash,800);
 need(communityClinic(map,workplaces,city,plotId));
 return map;
}

