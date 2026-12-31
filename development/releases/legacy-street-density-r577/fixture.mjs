import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
const mode=process.argv[2]||'candidate',base='./'+mode+'/site/';
const [{region,simulate,width,originY},{expand},{outsideCrowd,rosterPeople},{fillScene,routineScene},{passers},{blocker},{pedestrianRoadPlace},{address,resident,industries},{wards,villages},{settlementRegularCount,sceneResidentCap,sceneResidentSlots,sceneOccasionalSlots},{sampleNpcStreetMobility}]=await Promise.all(['city2d-region.js','city2d-roam.js','city2d-crowd.js','city2d-routine.js','city2d-footfall.js','city2d-geometry.js','city2d-streets.js','city2d-jobs.js','city2d-atlas.js','city2d-settlement-population.js','city2d-npc-street-mobility.js'].map(x=>import(base+x)));
const map=region(simulate(0));expand(map,0,()=>{},false);
const companies=Array(756);for(let f=0;f<12;f++){companies[f]={city:0,sector:f,name:industries[f].place,open:true,sealed:0,sites:[],crew:Array.from({length:5},(_,slot)=>({...resident(f,slot),index:f*5+slot,activity:['出门通勤','购买晚餐','在岗','在岗','回家探亲'][slot],energy:100}))}}
const localDay=1804717896082-((1804717896082+28800000)%86400000),nowAt=h=>localDay+h*3600000;
const tileAt=(i,j)=>map.at(i*width+420,originY(j)+220),around=(i,j)=>[-1,0,1].flatMap(dj=>[-1,0,1].map(di=>tileAt(i+di,j+dj))).filter(Boolean);
const coords={reported:[9337,11591],workplace:[address(0,7).i,address(0,7).j],settlement:[wards.find(x=>x.city===0).i,wards.find(x=>x.city===0).j],village:[villages.find(x=>x.city===0).i,villages.find(x=>x.city===0).j]};
const rows=[];let fallback=0,actualModel=0,routeViolations=0,overlapViolations=0;
for(const [label,[i,j]] of Object.entries(coords)){
 const tiles=around(i,j),cent=tileAt(i,j),visiblePoints=[[cent.x+135,cent.y+cent.dy+200],[cent.x+665,cent.y+cent.dy+200],[cent.x+135,cent.y+cent.dy+355],[cent.x+665,cent.y+cent.dy+355]];
 for(const h of [7.5,12,17.5,21,23.5,1.5]){
  const now=nowAt(h),begin=performance.now(),people=tiles.flatMap(t=>outsideCrowd(t,now/50,h,false,true,now/50,1.5/50).filter(v=>!v.id.startsWith('civic-')).concat(rosterPeople(t,null,companies,now/50)));
  const local=fillScene(map,tiles,'street',companies,now,{},people,1.5),ids=new Set(local.map(p=>p.id));
  const model=local.filter(p=>p.activitySource==='legacy-ambient-model-v1'),newRoster=local.filter(p=>p.activitySource==='legacy-roster-visual-projection-v1'),modelSettlement=local.filter(p=>p.activitySource==='legacy-settlement-model-v1');
  const legal=p=>!blocker('street',p.x,p.y,map,true)&&pedestrianRoadPlace(map.at(p.x,p.y),p.x,p.y)!=='road';
  const bad=model.filter(p=>!legal(p)||p.formalPresence!==false||p.actualDuty!==false||p.home!==null||p.workplace!==null).length;
  routeViolations+=bad;fallback+=newRoster.length;actualModel+=model.length;
  const crowd=local.map(p=>({...p})),mob=sampleNpcStreetMobility({tiles,crowd,ms:now/50,clearFootway:(u,v)=>legal({x:u,y:v}),occupied:[]});
  const movedModel=mob.hidden.size?model.filter(p=>mob.hidden.has(p.id)).length:0;
  if(mode==='candidate'){assert.equal(bad,0);assert.equal(movedModel,0);assert.equal(modelSettlement.some(p=>!legal(p)),false);assert.equal(newRoster.some(p=>!legal(p)||p.formalPresence!==false),false)}
  const visible=visiblePoints.map(([x,y])=>local.filter(p=>Math.abs(p.x-x)<175&&Math.abs(p.y-y)<270).length);
  rows.push({label,h,count:local.length,unique:ids.size,newModel:model.length,settlementModel:modelSettlement.length,rosterFallback:newRoster.length,visible,blockedModel:bad,movedModel,ms:+(performance.now()-begin).toFixed(2)});
 }
}
const tile=tileAt(...coords.reported);let trips=0,travelPoints=0,displayed=0,prev=new Map(),badPaths=0;
for(let minute=0;minute<1440;minute+=1){
 const out=[];passers(tile,nowAt(minute/60),{},()=>0,out);
 for(const p of out.filter(p=>p.activitySource==='legacy-ambient-model-v1')){
  displayed++;
  const old=prev.get(p.id);if(!old||old.minute<minute-1)trips++;
  if(old&&old.minute===minute-1){const dx=p.x-old.x,dy=p.y-old.y,d=Math.hypot(dx,dy);if(d>0){travelPoints++;for(let k=0;k<=Math.ceil(d/2);k++){let f=k/(Math.ceil(d/2)||1),x=old.x+dx*f,y=old.y+dy*f;if(blocker('street',x,y,map,true)||pedestrianRoadPlace(map.at(x,y),x,y)==='road'){badPaths++;break}}}}
  prev.set(p.id,{minute,x:p.x,y:p.y});
 }
}
const area=wards.find(x=>x.city===0);
const slots=typeof sceneResidentSlots==='function'?sceneResidentSlots(area.i,area.j):Array.from({length:19},(_,i)=>i);
const occasional=typeof sceneOccasionalSlots==='function'?sceneOccasionalSlots(area):[0,1,2,3,4];
if(mode==='candidate'){assert.ok(actualModel>0);assert.ok(rows.some(r=>r.label==='reported'&&r.h===21&&r.newModel>0));assert.ok(displayed>0);assert.equal(routeViolations,0);assert.equal(badPaths,0);assert.ok(slots.length>19&&slots.some(x=>x>19));assert.ok(occasional.length>5)}
console.log(JSON.stringify({mode,coords,rows,modelVisibleSamples:actualModel,rosterFallback:fallback,routeViolations,badPaths,trips,displayed,travelPoints,slots:slots.length,occasional:occasional.length,settlementPopulation:settlementRegularCount(area),productionWrites:0}));
