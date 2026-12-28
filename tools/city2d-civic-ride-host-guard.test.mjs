import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {boardedBusShouldAlight} from '../site/city2d-bus-ride-resume.js';
const city=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const patch=[["import {civicFeeder,civicFeederRegistry} from './city2d-apricot-civic-bus.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32fixture514-d3474dc3da63-waterHull-2e58066ea37c-vehicleWater-80952aa7dd34';","import {civicFeeder,civicFeederRegistry,civicFeederRideProof} from './city2d-apricot-civic-bus.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32fixture514-d3474dc3da63-waterHull-2e58066ea37c-vehicleWater-80952aa7dd34-civicRideProof-r838';"],["  ...(cross?.owns(bus.route)||world63OwnerPlay&&apricotLocal.owns(bus.route)?{vehicleId:bus.vehicleId,cycle:bus.cycle,boardedPhase:phase}:{}),","  ...(cross?.owns(bus.route)||world63OwnerPlay&&(apricotLocal.owns(bus.route)||bus.route===civicFeeder.key)?{vehicleId:bus.vehicleId,cycle:bus.cycle,boardedPhase:phase}:{}),"],["  phase=held;\n  const stamp=society?.npcWorldTime?.(),events=society?.tradeSnapshot?.()?.associations?.events;","  phase=held;\n  const civicRide=world63OwnerPlay&&silverRide.key===civicFeeder.key;\n  const civicRun=civicRide?civicFeederRideProof(silverRide,civicValidation.compiled(world),phase):null;\n  if(civicRide&&!civicRun){\n   silverRide.groundBlocked=true;\n   label('原市政厅接驳班次或实际到站点暂无法核验，保留乘车状态。');return\n  }\n  if(civicRun){silverRide.groundBlocked=false;silverRide.cycle=civicRun.cycle}\n  const stamp=society?.npcWorldTime?.(),events=society?.tradeSnapshot?.()?.associations?.events;"],["  }else bus=silverTraffic(silverRide.key,phase);\n  silverRide.lastPhase=phase;","  }else bus=silverTraffic(silverRide.key,phase);\n  if(civicRun&&!civicRun.arrived&&(!bus||bus.cycle!==civicRun.cycle)){\n   label('正在核对原市政厅接驳车辆，不会替换班次。');return\n  }\n  silverRide.lastPhase=phase;"],["  const proof=cross?.arrived(world,phase,silverRide,crosstownRideClosures)??","  const proof=civicRide?civicRun.curb:cross?.arrived(world,phase,silverRide,crosstownRideClosures)??"],["  const civicArrived=!!bus&&silverRide.key===civicFeeder.key&&Number.isFinite(silverRide.arrivalPhase)&&Number.isFinite(now)&&now>=silverRide.arrivalPhase;\n  const alight=boardedBusShouldAlight({ride:silverRide,phase,proof,bus})||civicArrived;","  const civicArrived=!civicRide&&!!bus&&silverRide.key===civicFeeder.key&&Number.isFinite(silverRide.arrivalPhase)&&Number.isFinite(now)&&now>=silverRide.arrivalPhase;\n  const alight=civicRide?civicRun.arrived===true&&!!proof:boardedBusShouldAlight({ride:silverRide,phase,proof,bus})||civicArrived;"]];
for(const[,after]of patch)assert.equal(city.split(after).length,2);
test('official civic host cannot alight on time-only fallback or a different current vehicle',()=>{
 const begin=city.indexOf('function updateSilverBus(confirmedPhase=null)'),role=city.indexOf('const identity=busSeatScope(silverRide.scope',begin),guard=city.indexOf('const civicRide=world63OwnerPlay',begin),mutation=city.indexOf('[x,y]=[p.x,p.y]',guard);
 assert(begin>=0&&role>begin&&guard>role&&mutation>guard);
 const run=patch[2][1].slice(patch[2][1].indexOf('  const civicRide='),patch[2][1].indexOf('  const stamp='));
 const cycle=patch[3][1].slice(patch[3][1].indexOf('  if(civicRun'),patch[3][1].indexOf('  silverRide.lastPhase='));
 const proof=city.slice(city.indexOf('  const proof=civicRide?',guard),city.indexOf('  const now=phase;',guard));
 const final=patch[5][1];
 const host=runInNewContext(`env=>{const {world63OwnerPlay,silverRide,phase,bus,runProof,boardedBusShouldAlight}=env;
 const civicFeeder={key:'civic'},civicValidation={compiled:()=>({})},world={},civicFeederRideProof=()=>runProof;
 let notice='';const label=v=>notice=v;${run}${cycle}${proof}const now=phase;${final}
 return {alight,proof,notice,cycle:silverRide.cycle}}`);
 const ride={key:'civic',cycle:5,from:'a',to:'b',arrivalPhase:100},base={world63OwnerPlay:true,phase:110,boardedBusShouldAlight};
 assert.equal(boardedBusShouldAlight({ride,phase:110,bus:null,proof:null}),true);
 assert.equal(host({...base,silverRide:{...ride},runProof:null,bus:null}),undefined);
 assert.equal(host({...base,silverRide:{...ride},runProof:{cycle:5,arrived:false,curb:null},bus:{cycle:6}}),undefined);
 const mid=host({...base,phase:90,silverRide:{...ride},runProof:{cycle:5,arrived:false,curb:null},bus:{cycle:5}});
 assert.equal(mid.alight,false);assert.equal(mid.proof,null);
 const arrived=host({...base,silverRide:{...ride},runProof:{cycle:5,arrived:true,curb:{x:11,y:22}},bus:{cycle:6}});
 assert.equal(arrived.alight,true);assert.equal(arrived.cycle,5);assert.equal(arrived.proof.x,11);assert.equal(arrived.proof.y,22);
});
