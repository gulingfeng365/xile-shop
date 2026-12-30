import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {verifiedOrdinaryDrive,atOrdinaryDrive,registeredDepartureClaim} from '../site/city2d-rebuild-vehicle-resume.js';
import {activeDepotTitle} from '../site/city2d-depot-title.js';
const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const body=src.slice(src.indexOf('let seatedRecoveryProbe='),src.indexOf('\nfunction setCar(on,',src.indexOf('let seatedRecoveryProbe=')));
const scope='a'.repeat(64),p={x:7895439,y:8349728,angle:0};
const fns={verifiedOrdinaryDrive,atOrdinaryDrive,registeredDepartureClaim};
function load({mode}){
 const owned={model:0,city:0,purchased:18,plate:'联·12345',insuredUntil:110,condition:100};
 const data={visualReturnScope:scope,now:31,me:{cid:'fixtureA',generation:1,ordinarySeatRecovery:true,caravan:owned},life:{generation:1}};
 const key=activeDepotTitle(data,()=>true).key,logs=[],session={scope,saved:()=>({point:[7895417,8349693],seq:4}),locked:()=>false,scene:()=>'street'};
 if(mode!=='unsigned'&&mode!=='unknown'){owned.vehicleParking={status:'driving',revision:2,pose:{x:p.x-12,y:p.y,angle:0}};data.me.verifiedVehicleResume={...p,x:mode==='remote'?p.x+24:p.x}}
 let reads=0;const society={visualReturnScope:()=>scope,tradeSnapshot:()=>data,canDrive:()=>true,refreshResidents:async()=>{reads++;if(mode==='switched')return {...data,visualReturnScope:'b'.repeat(64)};return data},compete:async a=>{logs.push(a.op);return mode==='unknown'?{error:'操作结果未确认'}:{error:'旧车还没有在此留下服务器锚点'}}};
 const make=new Function('parkingTitle','society','rebuilt','document','online','tell','saveRegisteredParking','beginRegisteredParkingMotion','f','key','p',
   'const {verifiedOrdinaryDrive,atOrdinaryDrive,registeredDepartureClaim}=f;let car=true,drivingRegistered=key,x=p.x,y=p.y,bodyYaw=p.angle,throttle=0,registeredParkingPending=false,registeredParkingReady=null,registeredPickupPermit=null;'+body+';return {run:recoverSeatedDriverExit,held:()=>({car,drivingRegistered,x,y,registeredParkingReady})}');
 const ui=make(()=>owned,society,{session},{hidden:false},{refresh:async()=>true},s=>logs.push(['notice',s]),async()=>logs.push('park'),async()=>logs.push('depart'),fns,key,p);
 return {ui,key,logs,reads:()=>reads}
}
for(const mode of ['same','remote','switched','unsigned','unknown'])test('actual client exit continuation adapter: '+mode,async()=>{
 const {ui,key,logs,reads}=load({mode});await ui.run();
 if(mode==='unknown')await ui.run();
 assert.equal(ui.held().car,true);assert.equal(ui.held().drivingRegistered,key);assert.equal(ui.held().x,p.x);assert.equal(ui.held().y,p.y);
 const ops=logs.filter(x=>typeof x==='string');
 if(mode==='same'){assert.deepEqual(ops,['park']);assert.equal(ui.held().registeredParkingReady,key)}
 else if(mode==='remote'||mode==='switched')assert.deepEqual(ops,[]);
 else assert.deepEqual(ops,['preparePickup']);
 assert.equal(reads(),mode==='unknown'?2:1);
});
