// Isolated read-only proof, not an HTTP endpoint or an outcome command.
// Callers must supply a server-owned pose and a reconstructed canonical map.
// Shared visual presence, browser coordinates and ambient animation are
// intentionally not inputs.
import {fleet,permitted} from '../../site/city2d-fleet.js';
import {models} from '../../site/city2d-vehicles.js';
import {nativeFixedDriveOccupancy} from '../../site/city2d-drive-ground.js';
const axis=Object.freeze([[1,0],[0,1],[-1,0],[0,-1]]);
const whole=n=>Number.isSafeInteger(n)&&n>=0;
const unknown=()=>({kind:'unverified'});
const protectedLane=t=>!t||t.lake||t.network?.tunnel;

export function probeNativeFixedDrive({world,state,user,clock,seq,input}={}){
 const actor=typeof user==='string'&&Object.hasOwn(state?.people??{},user)?state.people[user]:null;
 const p=actor?.serverDrive,title=actor?.caravan;
 const model=Number.isSafeInteger(title?.model)?models[fleet[title.model]?.[4]]:null;
 if(!world?.at||!p||!title||!model||actor.suspended||actor.incident||actor.tram||!clock||clock.paused!==false||clock.rate!==50||
    !whole(clock.worldMs)||!whole(clock.revision)||!actor.cid||p.cid!==actor.cid||
    !title.wearKey||title.wearKey!==p.vehicleKey||!permitted(title.model,actor,state.firms?.[actor.firm])||
    !whole(title.purchased)||title.purchased>clock.worldMs||
    !whole(title.rentedUntil??title.insuredUntil)||(title.rentedUntil??title.insuredUntil)<=clock.worldMs||
    p.revision!==clock.revision||!whole(clock.version)||p.worldVersion!==clock.version||!whole(p.seq)||p.seq+1!==seq||
    !whole(p.worldMs)||p.worldMs>=clock.worldMs||clock.worldMs-p.worldMs>10000||
    !whole(p.x)||!whole(p.y)||!whole(p.speed)||p.speed>48||
    !whole(p.heading)||!axis[p.heading]||!['coast','accelerate'].includes(input))return unknown();
 const tile=world.at(p.x,p.y),heading=p.heading*Math.PI/2,[dx,dy]=axis[p.heading];
 const [halfX,halfY]=p.heading%2?[model[1],model[0]]:[model[0],model[1]];
 const within=(x,y)=>[-halfX,halfX].every(a=>[-halfY,halfY].every(b=>world.at(x+a,y+b)===tile));
 if(protectedLane(tile)||tile.key===undefined||tile.key!==p.zone||!within(p.x,p.y)||
    nativeFixedDriveOccupancy(world,model,p.x,p.y,heading)!=='clear')return unknown();
 const attempted=Math.min(48,p.speed+(input==='accelerate'?4:0));
 for(let n=1;n<=attempted;n++){
  const x=p.x+n*dx,y=p.y+n*dy,current=world.at(x,y);
  if(protectedLane(current)||current!==tile||!within(x,y))return unknown();
  const status=nativeFixedDriveOccupancy(world,model,x,y,heading);
  if(status==='unknown')return unknown();
  if(status==='solid')return {kind:'fixed-obstruction',travel:n-1,stop:{x:x-dx,y:y-dy}};
 }
 return {kind:'static-clear',travel:attempted}; // no claim about moving entities
}
