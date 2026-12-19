// node tools/world63-driver-signal-clock.test.mjs OLD_CITY2D_JS [CANDIDATE_CITY2D_JS]
// Real 杏花西路 geometry and signal rule; injected clock values, not a real vehicle or login.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
process.env.CITY_NATIONAL='1';
const region=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {instruction,installation}=await import('../site/city2d-junction.js');
const world=expand(region.region(region.simulate(0)),0,()=>{});
const tile=world.at(7894296,8348944),node=installation(tile);
assert.equal(tile.key,241531652);
assert.deepEqual([node.x,node.y],[7893899,8348680]);
const span=(s,a,b)=>{
 const i=s.indexOf(a),z=s.indexOf(b,i+a.length);assert.ok(i>=0&&z>i,a);return s.slice(i,z)
};
assert.ok(process.argv[2],'Supply the original R137 map source');
const old=readFileSync(process.argv[2],'utf8');
const newer=readFileSync(process.argv[3]??new URL('../site/city2d.js',import.meta.url),'utf8');
const segment=span(old,"    const speed=Math.round(kmh(throttle));\n    $('step').textContent=speed+' km/h';\n    const condition=","\n  }else if(nextMarchPoint)");
const helper=span(newer,'function renderStreetDriverStatus(','\nfunction update(dt)');
const template="const {instruction,crossing,world,sample}=d;\nconst world63OwnerPlay=sample.official,world63ReadOnly=false,drivingRegistered=true,reverse=sample.reverse||false,\n throttle=72,car=true,bodyYaw=sample.heading,heading=bodyYaw,x=sample.x,y=sample.y;\nconst contactUntil=sample.event==='contact'?1:0,staticContactUntil=sample.event==='obstacle'?1:0,\n performance={now:()=>0};\nconst nodes={step:{},speedometer:{textContent:'旧绿灯'}},$=k=>nodes[k],canvas={dataset:{signal:'绿灯'}};\nconst speedometer=nodes.speedometer,kmh=x=>x*.15,dutyOrders=[],drivingDashboard=null,transportTime=()=>sample.calendarPhase;\nconst inTunnel=()=>sample.tunnel||false,society={tradeSnapshot:()=>({associations:{events:[]},me:{caravan:{condition:75}}})};\nif(sample.old){\n __OLD_DRIVER_HUD__\n}else{\n __NEW_DRIVER_HUD__\n renderStreetDriverStatus(sample.official?sample.roadPhase:transportTime(),inTunnel(),undefined,[]);\n}\nreturn {signal:canvas.dataset.signal??null,label:speedometer.textContent,heading:bodyYaw};\n\n";
const run=Function('d',template.replace('__OLD_DRIVER_HUD__',()=>segment).replace('__NEW_DRIVER_HUD__',()=>helper));
const examples=[{"sample":{"x":7893935.987006614,"y":8348870,"axis":1,"d":-1,"calendarPhase":2600,"roadPhase":0,"official":true,"heading":-1.572724486582405},"old":"绿灯","n":"红灯"},{"sample":{"x":7893709,"y":8348716,"axis":0,"d":1,"calendarPhase":2600,"roadPhase":0,"official":true,"heading":0},"old":"红灯","n":"绿灯"},{"sample":{"x":7893935.987006614,"y":8348870,"axis":1,"d":-1,"calendarPhase":0,"roadPhase":2600,"official":true,"heading":-1.572724486582405},"old":"红灯","n":"绿灯"},{"sample":{"x":7893935.987006614,"y":8348870,"axis":1,"d":-1,"calendarPhase":2600,"roadPhase":null,"official":true,"heading":-1.572724486582405},"old":"绿灯","n":null},{"sample":{"x":7893935.987006614,"y":8348870,"axis":1,"d":-1,"calendarPhase":2600,"roadPhase":0,"official":false,"heading":-1.572724486582405},"old":"绿灯","n":"绿灯"},{"sample":{"x":7893935.987006614,"y":8348870,"axis":1,"d":-1,"calendarPhase":2600,"roadPhase":0,"tunnel":true,"official":true,"heading":-1.572724486582405},"old":null,"n":null},{"sample":{"x":7893935.987006614,"y":8348870,"axis":1,"d":-1,"calendarPhase":2600,"roadPhase":0,"reverse":true,"official":true,"heading":-1.572724486582405},"old":null,"n":null},{"sample":{"x":7893935.987006614,"y":8348870,"axis":1,"d":-1,"calendarPhase":0,"roadPhase":2600,"event":"contact","official":true,"heading":-1.572724486582405},"old":"红灯","n":"绿灯"}];
for(const {sample,old:before,n:expected} of examples){
 const a=run({instruction,crossing:installation,world,sample:{...sample,old:true}});
 const b=run({instruction,crossing:installation,world,sample});
 assert.deepEqual([a.signal,b.signal],[before,expected]);
 if(sample.roadPhase===null)assert.match(b.label,/信号未同步/u);
 if(sample.event)assert.match(b.label,/车辆接触/u);
}
assert.ok(newer.includes("renderStreetDriverStatus(roadTime,inTunnel(world.at(x,y),x,y,heading),undefined,streetEventsNow)"));
assert.ok(newer.includes("instruction(node,roadTime*50,dutyOrders,streetEventsNow)"));
assert.ok(newer.includes("ordinaryApproachGuard(rules)"));
console.log('same true junction, red/green inverses, unknown/no signal, legacy/reverse/tunnel/contact kept');
