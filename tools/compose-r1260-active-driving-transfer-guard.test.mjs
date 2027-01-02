// Pure static original guard evaluation, not a game/runtime or real transaction.
import assert from'node:assert/strict';import{edit}from'./compose-r1260-active-driving-transfer-guard.mjs';
const load=s=>new Function('i','n','e','_xileVehicleWater','r',s+';return A');
const old=load(edit.before),next=load(edit.after),now=100,guard=(f,car,type,wet=false)=>{try{return {allowedHere:true,rented:f(car,{type},{now},{wetVehicle:()=>wet},(ok,message)=>{if(!ok)throw Error(message)})}}catch(e){return{allowedHere:false,message:e.message}}};
const own={plate:'source-check',condition:100,insuredUntil:101,vehicleParking:{status:'driving'}},rent={...own,rentedUntil:110};let cases=[];
function run(label,car,type,wet=false,change=false){const a=guard(old,car,type,wet),b=guard(next,car,type,wet);if(change){assert.equal(a.allowedHere,true,label);assert.equal(b.allowedHere,false,label);assert.match(b.message,/正式登记驾驶/)}else assert.deepEqual(b,a,label);cases.push({label,change});}
run('active own driving sell',own,'sellCar',false,true);run('active rented driving return',rent,'returnCar',false,true);
run('active stopped own preserved',{...own,vehicleParking:{status:'stopped'}},'sellCar');run('active stopped rental preserved',{...rent,vehicleParking:{status:'stopped'}},'returnCar');
run('active parked own preserved',{...own,vehicleParking:{status:'parked'}},'sellCar');run('active parked rental preserved',{...rent,vehicleParking:{status:'parked'}},'returnCar');
run('legacy own without formal parking preserved',{...own,vehicleParking:undefined},'sellCar');run('legacy rental without formal parking preserved',{...rent,vehicleParking:undefined},'returnCar');
run('expired owned driving preserved',{...own,insuredUntil:99},'sellCar');run('expired rental driving preserved',{...rent,rentedUntil:99},'returnCar');run('expiry equals now preserved',{...rent,rentedUntil:100},'returnCar');
run('zero condition preserved',{...own,condition:0},'sellCar');run('damaged active original preserved',{...rent,condition:0},'returnCar');
run('original wet recovery guard precedence preserved',rent,'returnCar',true);run('wet owner original unchanged',own,'sellCar',true);
for(const command of ['serviceCar','insureCar','acceptRide','claimRide','abandonRide'])run(command+' unchanged',own,command);
assert.equal(edit.after.endsWith(edit.before.slice('let A=!!i.rentedUntil;'.length)),true,'original stopped protection must stay exact');
console.log(JSON.stringify({cases,count:cases.length,onlyActiveDrivingNewlyBlocked:cases.filter(c=>c.change).length,allOtherOriginalBranchesIdentical:true,pureStaticSourceOnly:true}));
