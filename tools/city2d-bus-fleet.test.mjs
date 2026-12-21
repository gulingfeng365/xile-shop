import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {streetBusStyle} from '../site/city2d-traffic.js';
import {scheduledBusRiders} from '../site/city2d-npc-street-mobility.js';
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const {busCompanion,clearBusLabel}=Function(source.slice(source.indexOf('function busCompanion('),source.indexOf('let signCache='))+';return {busCompanion,clearBusLabel}')();
test('shared fleet keeps body on route change',()=>{
 const styles=new Set();
 for(const vehicleId of ['unit1','unit2','unit3']){
  const style=streetBusStyle({vehicleId,route:'a'});
  styles.add(style);
  assert.equal(streetBusStyle({vehicleId,route:'b'}),style);
 }
 assert.equal(styles.size,3);
});
test('labels clear door and earlier signs even at maximum scale',()=>{
 const occupied=[{x:10,y:-96,w:25,h:10},{x:30,y:-139,w:100,h:20}];
 const y=clearBusLabel(-96,0,160,20,occupied);
 assert.ok(y+20<-159);
 assert.equal(clearBusLabel(-96,300,160,20,occupied),-96);
});
test('ride hint only tracks the physical vehicle and current destination',()=>{
 const bus={vehicleId:'u',route:'r',nextStop:'B',atStop:'A',doors:1,stopped:true,footX:0,footY:70,doorX:0,doorY:30,arrivalPhase:50000};
 const sample=t=>scheduledBusRiders([{...bus,legElapsed:t}],10000+t);
 assert.match(busCompanion(bus,sample(5000)),/上车/);
 assert.match(busCompanion(bus,sample(7000)),/同行/);
 assert.equal(busCompanion({...bus,vehicleId:'v'},sample(7000)),'');
 assert.equal(busCompanion({...bus,nextStop:'C'},sample(7000)),'');
 assert.equal(busCompanion(bus,scheduledBusRiders([{...bus,legElapsed:9000,layover:true}],19000)),'');
});
