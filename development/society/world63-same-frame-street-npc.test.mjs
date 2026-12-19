import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {routineScene} from '../../site/city2d-routine.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {flows,roadVehicleFootprint,roadVehicleContact,stationaryRoadOverlap,createRoadClearance,streetCrowdAffectsCar} from '../../site/city2d-traffic.js';
const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
const tiles=[w.at(7894104,8347136),w.at(7894489,8347136)];
const hull=c=>({...roadVehicleFootprint(c),level:'surface'});
import {createAmbientMotion} from '../../site/city2d-ambient-motion.js';
import {readFileSync} from 'node:fs';
const s=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
const motion=295741,key='h11593/9427/-1',p=routineScene(w,tiles,'street',[],437500,{}).find(p=>p.id==='local-9397-11593-1');
const tile=w.at(p.x,p.y),place=pedestrianRoadPlace(tile,p.x,p.y);
const foot={x:p.x,y:p.y,c:1,s:0,halfLength:7,halfWidth:7,id:p.id,kind:'pedestrian',level:'surface',roadPlace:place};
const car=ms=>flows(tile,ms).find(v=>v.route===key&&!v.bus);
const prior=car(motion-25),next=car(motion);
assert.ok(prior&&next);
const fixture=(level='surface',counter={visits:0})=>{
 const keep=createRoadClearance(),move=createAmbientMotion();
 const footprint=v=>{counter.visits++;return {...hull(v),level}};
 return (v,t,feet)=>move(keep([v],[],t,footprint,null,w,feet),t,{world:w,footprint,solid:[],streetFeet:feet})[0];
};
test('the real local body paint finalizes before the normal car solver receives its one sample',()=>{
 const draw=s.slice(s.indexOf('function draw(t)'),s.indexOf("  canvas.dataset.nearby=players.length"));
 for(const x of ["const finishRoadFrame=", "const streetFeet=[]", "foot.level!=='surface'", "roadPlace==='road'||roadPlace==='zebra'",
  "forcedStop,world,streetFeet","solid,streetFeet,busPriority","actors.splice(insertRoadActors,0,...roadActors)",
  "if(paintRoadFrame)paintRoadFrame(roadWalkers);"])assert.equal(draw.split(x).length,2,x);
 const npc=draw.indexOf("kind:'pedestrian',id:p.id,level:'surface'");
 const call=draw.indexOf("if(paintRoadFrame)paintRoadFrame(roadWalkers);");
 assert.ok(npc>0&&call>npc);
 assert.ok(streetCrowdAffectsCar(prior));
 for(const q of [{...prior,bus:true},{...prior,driver:'civic-1'},{...prior,route:'silver-bus:01'}])assert.equal(streetCrowdAffectsCar(q),false);
});
test('first frame and moving same resident: no overlap in either real solver stage',()=>{
 const old=fixture(),held=fixture(),spawn=fixture();
 old(prior,motion-25);held(prior,motion-25,[]);
 const over=old(next,motion,[]),before=held(next,motion,[foot]);
 assert.ok(stationaryRoadOverlap(hull(over),foot));
 assert.equal(before.route,key);assert.equal(before.brake,true);assert.equal(before.x,prior.x);
 assert.equal(stationaryRoadOverlap(hull(before),foot),false);
 const fresh=spawn(next,motion,[foot]);assert.ok(!fresh||!stationaryRoadOverlap(hull(fresh),foot));
 assert.ok(!fresh||fresh.brake===true);
 // Existing zebra yield logic still receives the roadPlace, not just x/y.
 const zebra=fixture();zebra(prior,motion-25,[]);
 assert.equal(zebra(next,motion,[{...foot,roadPlace:'zebra'}]).yieldPrompt,'您先过');
});
test('empty feet do not add footprint work; mismatched physical levels and nonordinary actors remain unchanged',()=>{
 const c={visits:0},e={visits:0},old=fixture('surface',c),empty=fixture('surface',e);
 for(const [v,t] of [[prior,motion-25],[next,motion]])assert.deepEqual(old(v,t),empty(v,t,[]));
 assert.equal(e.visits,c.visits);
 const upperNo=fixture('underpass'),upperObs=fixture('underpass');
 for(const [v,t] of [[prior,motion-25],[next,motion]])assert.deepEqual(upperNo(v,t,[]),upperObs(v,t,[foot]));
 for(const shape of [{bus:true},{driver:'civic-1'}]){
  const a=fixture(),b=fixture();
  for(const [v,t] of [[prior,motion-25],[next,motion]])assert.deepEqual(a({...v,...shape},t,[]),b({...v,...shape},t,[foot]));
 }
});