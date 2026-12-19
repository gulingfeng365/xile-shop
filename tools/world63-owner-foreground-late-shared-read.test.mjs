// node tools/world63-owner-foreground-late-shared-read.test.mjs OLD_CITY2D_SOCIETY_JS [CANDIDATE_CITY2D_SOCIETY_JS]
// Real owner lease, foreground GET controller and forward source guards;
// symbolic HTTP events and clock only. No account, production or Android test.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createOwnerEquipmentLease,createOwnerEquipmentForeground} from '../site/city2d-owner-equipment-refresh.js';
import {superWalkPaces} from '../site/city2d-super-walk.js';
const take=(s,a,b)=>{
 const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return s.slice(i,j);
};
const template="async function trial({status=null,late='before',mutate='',sharedAfter=false}={}){\n let stamp=0,hidden=false;\n const goodScope='a'.repeat(64),result={visualReturnScope:goodScope,paused:false,ownerEquipment:['super-walk'],me:{generation:1}};\n const ownerLease=createOwnerEquipmentLease({now:()=>stamp,hidden:()=>hidden});\n ownerLease.observe(result,ownerLease.epoch());ownerLease.set(true,goodScope);\n let ownerForegroundProof=null,ownerEquipmentLastRead=0,ownerEquipSeen=true;const performance={now:()=>stamp};\n let resolve;\n const ownerForeground=createOwnerEquipmentForeground({lease:ownerLease,hidden:()=>hidden,\n read:()=>new Promise(r=>resolve=r),\n __OBS__\n }});\n const manual=()=>superWalkPaces(36,36,{authorized:ownerLease.valid(),equipped:ownerLease.equipped(),\n  focused:!hidden,land:true,freeFoot:true,sprint:false}).manual;\n function capture(){\n  __ISSUED__\n  return status=>{\n   if(typeof ownerSharedReadStatus!=='undefined')ownerSharedReadStatus=status;\n   __FAIL__\n  }\n }\n const begin=manual();\n hidden=true;ownerLease.suspend();hidden=false;ownerLease.suspend();\n const before=manual();\n let failure=sharedAfter?null:capture(), restore=ownerForeground.wake();\n stamp=125;\n if(late==='before')resolve({status:200,json:async()=>result});\n else resolve({status:403});\n const confirmed=await restore, afterProof=manual();\n if(mutate==='newLife')ownerLease.identity({generation:2},false);\n if(mutate==='secondBackground'){hidden=true;ownerLease.suspend();hidden=false;ownerLease.suspend()}\n if(mutate==='expire')stamp=60000;\n if(mutate==='http401')ownerLease.revoke();\n if(sharedAfter)failure=capture();\n stamp+=400;\n failure(status);\n return {begin,before,confirmed,afterProof,afterFailure:manual(),scope:ownerLease.scope(),epoch:ownerLease.epoch(),intended:ownerLease.intended()};\n}";
function compile(file){
 const src=readFileSync(file,'utf8');
 const issued=take(src,'  let admissionReceived=false,effortClockAccepted=false','  busy=true;');
 const fail=take(src,src.includes('    // A late transient shared read failure')?
  '    // A late transient shared read failure':'    // A stale shared GET cannot cancel','    if(!admissionReceived||!boardingIssue)');
 const obs=take(src,'  observed:(valid,code)=>{','   if(code===401||code===403)');
 const body=template.replace('__ISSUED__',()=>issued).replace('__FAIL__',()=>fail).replace('__OBS__',()=>obs);
 return Function('createOwnerEquipmentLease','createOwnerEquipmentForeground','superWalkPaces',body+'\nreturn trial')
  (createOwnerEquipmentLease,createOwnerEquipmentForeground,superWalkPaces);
}
assert.ok(process.argv[2],'Supply actual pre-change society JS first');
const old=compile(process.argv[2]),next=compile(process.argv[3]??new URL('../site/city2d-society.js',import.meta.url));
const cases=[{"status":null},{"status":408},{"status":429},{"status":503},{"status":403},{"status":200},{"status":503,"late":"denial"},{"status":503,"mutate":"newLife"},{"status":503,"mutate":"secondBackground"},{"status":503,"mutate":"expire"},{"status":503,"mutate":"http401"},{"status":503,"sharedAfter":true}];
for(const [i,q] of cases.entries()){
 const [a,b]=await Promise.all([old(q),next(q)]);
 assert.deepEqual([a.begin,b.begin],[3636,3636]);
 assert.deepEqual([a.before,b.before],[36,36]); // No effect before a fresh proof.
 assert.equal(a.afterFailure,36);
 assert.equal(b.afterFailure,i<4?3636:36,JSON.stringify(q));
 if(i<4)assert.deepEqual([a.afterProof,b.afterProof],[3636,3636]);
}
console.log('12 actual lease/foreground controller ordering cases; four newer valid proofs preserved, eight controls fail closed');
