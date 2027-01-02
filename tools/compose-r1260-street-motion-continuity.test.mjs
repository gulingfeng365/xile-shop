import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{createHash}from'node:crypto';import{composeR1260StreetMotionContinuity,composeR1260StreetMotionContinuityEntry,pins,cacheEdge}from'./compose-r1260-street-motion-continuity.mjs';
const d=process.env.R1260_ACTUAL_MODULE_DIR,sha=x=>createHash('sha256').update(x).digest('hex');let old,next,road,raw,highway;
if(d){raw=readFileSync(d+'/original-city2d-steering.js','utf8');highway=readFileSync(d+'/original-city2d-highway.js','utf8');const g=highway.slice(highway.indexOf('export function roadMotion'),highway.indexOf('export function roadGates')).replace('export function','function');const make=s=>Function(g+s.replace(/^import[^\n]*\n/gm,'').replaceAll('export function','function')+'\nreturn {streetMotion,steerStreet,createStreetTransmission,roadMotion}')();old=make(raw);next=make(composeR1260StreetMotionContinuity(raw));road=old.roadMotion;}
const i=(strength=1)=>({direct:true,steer:0,brake:false,strength,target:null,touchWheelbase:80});
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
test('actual original shared highway and normal source exact, full packed candidate inverse',{skip:!d},()=>{
 assert.equal(sha(highway),pins.highwayOriginal);const e=readFileSync(d+'/r1260-current-modern-entry.mjs','utf8'),c=composeR1260StreetMotionContinuityEntry(e);assert.ok(c.inverseExact&&c.city.includes(cacheEdge.after));assert.equal(sha(c.steering),pins.candidate);assert.throws(()=>composeR1260StreetMotionContinuity(raw+' '));
 const p=raw.slice(0,raw.indexOf('export function streetMotion'));const q=c.steering.slice(0,c.steering.indexOf('// The original highway integrator'));assert.equal(q,p);const b=raw.indexOf('// Local D/R selection policy.'),a=c.steering.indexOf('// Local D/R selection policy.');assert.equal(raw.slice(b),c.steering.slice(a));
});
test('existing ordinary below-cap direct, brake, coast and partial touch unchanged',{skip:!d},()=>{
 for(const v of [0,15,60,100])for(const dt of [.02,.04,.2])for(const u of [0,.35,1])for(const brake of [false,true])assert.deepEqual(next.streetMotion(v,dt,i(u),brake,180,220,0),old.streetMotion(v,dt,i(u),brake,180,220,0));
});
test('changed surface cap no instant physical speed or travel loss while holding throttle',{skip:!d},()=>{
 const before=600,cap=180,dt=.04,got=next.streetMotion(before,dt,i(),false,cap,220,0);close(got.speed,593.8);close(got.distance,(before+593.8)*.5*dt);assert.ok(old.streetMotion(before,dt,i(),false,cap,220,0).speed<=cap);
});
test('coast or brake above new limit integrates real excess before existing owner handles remaining dt',{skip:!d},()=>{
 for(const [brake,decel]of [[false,85],[true,340]]){const before=200,cap=180,dt=.5,t=(before-cap)/decel,tail=road(cap,dt-t,false,brake,cap,220),got=next.streetMotion(before,dt,i(0),brake,cap,220,0);close(got.speed,tail.speed);close(got.distance,(before+cap)*.5*t+tail.distance);}
 const a=next.streetMotion(450,.04,i(),true,100,220,0);close(a.speed,436.4);close(a.distance,(450+436.4)*.5*.04);
});
