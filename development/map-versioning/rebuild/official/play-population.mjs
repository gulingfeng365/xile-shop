// This file is used only by official/play.mjs in isolated browser tests.
// The fixture exercises a real replanned footway; the trip window is test
// data and is never presented as an observed national-model journey.
import {openDistrict} from '../../../../site/city2d-rebuild-district.js';
import {streetGeometry} from '../population/geometry.mjs';
import assert from 'node:assert/strict';

export function sampleStreet(shard,pin){
 const d=openDistrict(shard);
 for(const b of d.blocks()){
  const a=b.lots.find(x=>x.spec.kind==='housing');
  if(!a||!b.lots.some(x=>x.spec.use==='retail'))continue;
  const g=streetGeometry(d,a.point),o=g.origins(shard.places).find(z=>z.tileKey===b.i+'_'+b.j);
  if(!o)continue;
  const q=g.route(o,{id:o.placeId},1,{intent:'shopping'},()=>true);
  if(!q)continue;
  const home=d.locate(q.originVenue);
  const u=q.pathPoints[1],v=q.pathPoints[2];
  if(!home||Math.hypot(u[0]-v[0],u[1]-v[1])<46)continue;
  const length=q.pathPoints.slice(1).reduce((n,x,i)=>n+Math.hypot(x[0]-q.pathPoints[i][0],x[1]-q.pathPoints[i][1]),0);
  const f=(Math.hypot(home.point[0]-u[0],home.point[1]-u[1])+44)/length;
  const t0=50000,t1=t0+1450000,t=t0+Math.floor(f*(t1-t0));
  const scope={epochId:'national-initial-world.formal.v2',epochAt:10000,worldVersion:1,worldMs:t,
   topologyRevision:parseInt(pin.manifestDigest.slice(0,13),16)};
  const plan={source:'anonymous-current-sealed-street-plan-v1',modelId:'anon-model-'+'5'.repeat(64),
   mode:'historical-v1',district:d.district,city:0,epochId:scope.epochId,epochAt:scope.epochAt,
   topologyRevision:scope.topologyRevision,sealSequence:1,sealAsOfWorldMs:t,sourcePlace:o.placeId,
   direction:'outbound',intent:'shopping',startWorldMs:t0,endWorldMs:t1,pathPoints:q.pathPoints,
   destination:{venue:q.destinationVenue,name:q.destinationName,confirmedVisit:false},
   origin:{type:'住宅片区公共步行点',confirmedHome:false},cosmetic:q.cosmetic,routeProof:q.routeProof,
   samplingPartition:o.partition,formalPresence:false,formalResidence:false,formalAssignment:false,
   formalPurchase:false,solid:false,interactable:false};
  return {home:home.id,respond(req,viewerScope,time){
   const mode=JSON.parse(req.postData()).mode;
   assert.equal(req.headers()['x-map-actor'],viewerScope);
   assert.equal(req.headers()['if-match'],'"'+pin.manifestDigest+'"');
   return {ok:true,pin,mode,viewerScope,worldMs:time,viewport:home.point,
    source:'anonymous-current-street-scene-v1',district:d.district,modelOnly:true,formalPresence:false,
    formalWrites:0,addedPopulation:0,available:mode==='historical-v1',
    samplingPolicy:'public-only-v1',scope,sealSequence:1,sealAsOfWorldMs:t,
    reason:mode==='live-v1'?'sealed-model-stale':'verified-model-plans',
    plans:mode==='historical-v1'?[plan]:[]};
  }};
 }
 throw Error('no isolated street');
}
export async function playPeople({page,click,shot,scene}){
 await scene('street');
 const menu=page.locator('#xlCityGuide'),b=k=>menu.locator('[data-place-action="'+k+'"]');
 const sign=page.locator('#xlStreetSign');
 await click(sign);await click(b('tab-4'));
 await menu.getByText(/最近的全国记录已超过/).waitFor({state:'visible',timeout:16000});
 assert.equal(await page.locator('#game').getAttribute('data-sealed-street-count'),'0');
 await shot('stale');
 await click(b('people-historical-v1'));
 await menu.getByText(/附近 1 条可走路线/).waitFor({state:'visible',timeout:13000});
 await shot('snapshot');await click(b('close'));
 await page.locator('#game[data-sealed-street-count="1"]').waitFor({timeout:12000});
 await shot('street');
 await click(sign);await click(b('tab-4'));await click(b('people-off'));
 await menu.getByText(/已关闭匿名行人/).waitFor({timeout:8500});
 await click(b('close'));await page.locator('#game[data-sealed-street-count="0"]').waitFor({timeout:8000});
 return {stale:'hidden',historical:1,off:'hidden',synthetic:true};
}
