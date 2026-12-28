// The City Hall connector uses the same physical curb as the new lines.
// Keep its published driving speed and dwell. Trim only terminal reserve.
import {physicalBusWork} from './city2d-physical-bus.js';
import {busGeometryStamp} from './city2d-bus-schedule.js';
import {civicFeeder,civicFeederAt,civicFeederNextArrival} from './city2d-apricot-civic-bus.js?v=rideContinuity1341-1388';
import {apricotLines} from './city2d-apricot-lines.js';
export const transferSpec={...civicFeeder,stops:[civicFeeder.stops[0],apricotLines[0].stops[0]]};
export function transferTable(route){
 if(route?.key!==civicFeeder.key||busGeometryStamp(route)!=='d4116571'||Math.abs(route.cycleMs-343362.1157030548)>.001)return null;
 return {period:420000,hold:420000-route.cycleMs,offset:0,route}
}
export function transferRegistry(){
 let scope,revision,work,table,done;
 function current(world){return scope===world&&revision===(world?.busGroundRevision?.()??0)}
 return {
  reset(){scope=work=table=null;done=false},
  pump(world,short,ms=4){
   if(!world)return;
   if(!current(world)){this.reset();scope=world;revision=world.busGroundRevision?.()??0}
   if(done)return;
   work??=physicalBusWork(world,transferSpec);
   const until=performance.now()+ms;
   do{
    const part=work.next();
    if(part.done){done=true;table=transferTable(part.value);work=null;return}
   }while(performance.now()<until)
  },
  settled(world){return current(world)&&done},
  compiled(world){return current(world)?table:null},
  at(world,t){return civicFeederAt(t,this.compiled(world))},
  nextArrival(world,t,name){return civicFeederNextArrival(t,this.compiled(world),name)}
 }
}
