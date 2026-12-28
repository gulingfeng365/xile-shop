import {region,simulate} from '../../../site/city2d-region.js';
import {expand} from '../../../site/city2d-roam.js';
import {coreX,coreY} from '../../../site/city2d-grid.js';
import {walkingRules} from '../src/foot.mjs';
import {FootSteps} from '../src/step.mjs';
import {Region} from '../src/region.mjs';
import {member,testMap,isolated} from './connection.mjs';

let loaded;
export function terrain(){
 if(!loaded){loaded=region(simulate(0));expand(loaded,0,()=>{})}
 return loaded;
}
export const walker=(alias='a',x=160,y=250)=>member(alias,{x:coreX+x,y:coreY+y});
export function footRules(opts={}){
 return walkingRules({world:terrain(),bounds:testMap,permission:p=>p.allowed,
  body:()=>({formal:false,maxPace:360}),bodies:()=>[],canEnter:()=>true,...opts});
}
export function footRoom(p=walker(),options={},rules=footRules(),timing={}){
 const sim=new FootSteps(rules,timing);
 const f=isolated(p,{accept:(c,q,t)=>sim.accept(f.region,c,q,t),...options});
 const tick=ms=>{f.advance(ms);sim.tick(f.region)};
 return {sim,tick,...f};
}
export function activeRoom(opt,rules=footRules()){
 const sim=new FootSteps(rules,{promptStart:true});
 const r=new Region({...opt,accept:(c,q,t)=>sim.accept(r,c,q,t)});
 r.sim=sim;return r;
}
