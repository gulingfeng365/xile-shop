import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const root=new URL('../../',import.meta.url);
const q=JSON.parse(readFileSync(new URL('./r850-parked-contact-independent-proof.json',import.meta.url),'utf8'));
const traffic=readFileSync(new URL('site/city2d-traffic.js',root),'utf8');
const js=readFileSync(new URL('site/city2d.js',root),'utf8');
assert.equal(js.split(q.functionAfter).length,2);
const i=traffic.indexOf('const eps=1e-7;'),j=traffic.indexOf('// Only the longitudinal approach',i);
assert(i>=0&&j>i);
const sat=traffic.slice(i,j).replaceAll('export ','');
const roadVehicleContact=new Function(sat+'\nreturn roadVehicleContact')();
const body=(x,y,extra={})=>({x,y,c:1,s:0,halfLength:5,halfWidth:3,level:'surface',kind:'car',...extra});
const parked=body(14,0,{selfParked:true,depotKey:'other'}),own=body(14,0,{selfParked:true,depotKey:'mine'}),ped=body(14,0,{kind:'pedestrian',halfLength:1,halfWidth:1});
const f=(source,rows,walkers=[],opts={})=>{
 const observed=[];
 const invoke=new Function('world63OwnerPlay','roadBodies','roadWalkers','driverBody','x','y','bodyYaw','car','drivingRegistered','hijackedCar','roadContactEpisodes','roadVehicleContact','return ('+source+')')(opts.world!==false,rows,walkers,(x,y,a)=>({...body(x,y),c:Math.cos(a),s:Math.sin(a)}),0,0,0,true,opts.depot??null,opts.hijacked??null,{observe:(_f,r)=>observed.push(r)},roadVehicleContact);
 return {result:invoke(opts.targetX??20,0,0),observed};
};
const tests=[
 ['old skips entire parked row',f(q.functionBefore,[parked]).result===null],
 ['candidate blocks other parked',f(q.functionAfter,[parked]).result===parked],
 ['candidate only excludes exact own depot',f(q.functionAfter,[own,parked],[],{depot:'mine'}).result===parked],
 ['own isolated body can depart',f(q.functionAfter,[own],[],{depot:'mine'}).result===null],
 ['same-route exclusion only follows active hijacked car',f(q.functionAfter,[{...own,route:'my-route'},parked],[],{hijacked:{route:'my-route',parked:false}}).result===parked],
 ['other parked route remains obstacle',f(q.functionAfter,[{...parked,route:'different'}],[],{hijacked:{route:'my-route',parked:false}}).result!==null],
 ['pedestrian obstruction remains',f(q.functionAfter,[],[ped]).result===ped],
 ['different elevation ignored',f(q.functionAfter,[{...parked,level:'underpass'}]).result===null],
 ['nonformal preview unchanged',f(q.functionAfter,[parked],[],{world:false}).result===null],
 ['zero motion remains noncontact',f(q.functionAfter,[parked],[],{targetX:0}).result===null]
];
for(const [name,ok] of tests)assert.equal(ok,true,name);
console.log(JSON.stringify({currentV8:tests.length,syntheticRectangles:true,notBrowser:true,productionWrites:0}));
