import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {createIsolatedLineagePreflight,lineageDryRunUrl} from './isolated-lineage-preflight.mjs';
import {wards} from '../site/city2d-atlas.js';
import {shiftMs} from '../site/city2d-jobs.js';

const uid='isolated-qa-approved',other='isolated-other-uid',old='protected-historical-cid',next='reserved-new-cid';
const git='afc5a7d085476981b0533808cbe2d21cdc81a632',event='isolated-evidenced-terminal';
const epoch={request_id:'national-initial-world.formal.v2',command:'initial-national-world',world_ms:50000};
const approvedQa=[{uid,role:'ordinary-qa',approval:'approved-readonly-lineage'}];
const request=(token,options={})=>{
 const {url=lineageDryRunUrl,method='GET',extra={}}=options;
 return new Request(url,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...extra}});
};
const get=async(app,token,status=200,options={})=>{
 const res=await app.fetch(request(token,options));assert.equal(res.status,status);
 assert.match(res.headers.get('cache-control'),/no-store/i);return res.json()
};
const fixture=()=>{
 const tick=120,unit=wards.findIndex(w=>w.city===0),worldMs=tick*shiftMs;
 const lease={unit,city:0,until:tick+42};
 const key=createHash('sha256').update(JSON.stringify([uid,old,2,epoch.request_id,epoch.world_ms,unit,lease.until])).digest('hex');
 return {mode:'lineage-dry-run-fixture-v1',approvedQa,baseline:{git,schemaPinned:true,
  policy:{mortality:'disabled',revision:'development-nonlethal-v1'}},
  restoreDrill:{result:'isolated-restore-verified',git},
  world:{epoch,version:9,tick,worldMs,paused:false,state:{firms:[],associations:[],enterprises:{},
   people:{[uid]:{cid:old,generation:2,lifeStatus:'deceased',lease,leasedHomeBuild:{leaseKey:key,revision:3,diff:{floor:1}}}}}},
  terminals:{[uid]:{eventId:event,state:'confirmed-death',actorKind:'human',source:'verified-fixture-terminal',
   generation:2,ownerId:uid,cid:old,epoch:epoch.request_id,epochMs:epoch.world_ms,worldMs:worldMs-1000}},
  registry:{complete:true,version:9,epoch:epoch.request_id,epochMs:epoch.world_ms,rows:[
   {uid,cid:old,generation:2,state:'historical-terminal'},
   {uid,cid:next,generation:3,state:'reserved',reservedFor:event}
  ],claimsComplete:true,existingClaims:[]},
  selections:{[uid]:{confirmed:true,method:'create-own',eventId:event,currentCid:old,nextCid:next}},
  occupancy:{complete:true,version:9,leases:[{uid,...lease}]},
  scopeProof:{complete:true,version:9},privateMoneySentinel:673983,
 };
};

test('closed by default and isolated allowlist cannot be replaced by submitted credentials or selectors',async()=>{
 const data=fixture();
 const off=createIsolatedLineagePreflight({fixture:data});
 assert.equal(off.sessionFor(uid),null);
 assert.deepEqual(await get(off,null,404),{status:'preflight-disabled',executed:false,production:false});
 const approved=createIsolatedLineagePreflight({enabled:true,fixture:data});
 assert.equal(approved.sessionFor(other),null);
 await get(approved,'not-the-fixture-session',403,{extra:{'X-QA-Approved':'true','X-QA-UID':uid}});
 await get(approved,approved.sessionFor(uid),405,{method:'POST'});
 await get(approved,approved.sessionFor(uid),405,{url:lineageDryRunUrl+'?uid='+other});
 await get(approved,approved.sessionFor(uid),404,{url:'https://public.example.test/isolated/lineage-check'});
 const notOrdinary=createIsolatedLineagePreflight({enabled:true,fixture:{...data,approvedQa:[{...approvedQa[0],role:'administrator'}]}});
 assert.equal(notOrdinary.sessionFor(uid),null);
});

test('an approved QA with no canonical records receives missing-proof only; nothing is generated or disclosed',async()=>{
 const data={mode:'lineage-dry-run-fixture-v1',approvedQa};
 const app=createIsolatedLineagePreflight({enabled:true,fixture:data});
 const out=await get(app,app.sessionFor(uid));
 assert.equal(out.status,'missing-proof');
 assert.deepEqual(out.missing,[
  'pinned-release-schema-and-nonlethal-policy','current-world-epoch-and-clock','verified-isolated-restore-drill',
  'native-old-role','authoritative-terminal-receipt','old-cid-history-and-complete-registry',
  'sole-authorized-new-cid-and-unclaimed-event','same-effective-lease-and-saved-layout','current-transit-and-enterprise-scope'
 ]);
 assert.equal(out.executed,false);assert.equal(out.production,false);
 assert.doesNotMatch(JSON.stringify(out),new RegExp(uid+'|'+old+'|'+next+'|'+event));
});

test('complete synthetic proofs only clear the dry run; concurrent and repeat reads return the same result',async()=>{
 const data=fixture(),before=structuredClone(data),app=createIsolatedLineagePreflight({enabled:true,fixture:data});
 const token=app.sessionFor(uid);
 const proposed=await Promise.all([get(app,token),get(app,token),get(app,token)]);
 assert.deepEqual(proposed[0],{status:'isolated-evidence-complete',missing:[],executed:false,production:false});
 assert.ok(proposed.every(r=>JSON.stringify(r)===JSON.stringify(proposed[0])));
 assert.deepEqual(data,before);
 assert.doesNotMatch(JSON.stringify(proposed[0]),/673983|protected-historical|reserved-new|isolated-evidenced/);
 data.world.state.people[uid].cid='untrusted-later-change';
 assert.deepEqual(await get(app,token),proposed[0],'fixture authority inputs were snapshotted, not mutated or accepted after scope setup');
});

test('identity/epoch or scope ambiguity never clears a read and no substantive action follows',async t=>{
 for(const [name,change,reason] of [
  ['wrong archived release',f=>{f.baseline.git='not-r139'},'pinned-release-schema-and-nonlethal-policy'],
  ['nonlethal rule accidentally removed',f=>{f.baseline.policy.mortality='enabled'},'pinned-release-schema-and-nonlethal-policy'],
  ['wrong terminal owner',f=>{f.terminals[uid].ownerId=other},'authoritative-terminal-receipt'],
  ['terminal comes from another epoch',f=>{f.terminals[uid].epochMs++},'authoritative-terminal-receipt'],
  ['indeterminate reservation',f=>{delete f.registry.existingClaims},'sole-authorized-new-cid-and-unclaimed-event'],
  ['CID duplicated',f=>{f.registry.rows.push({...f.registry.rows[1],uid:other})},'sole-authorized-new-cid-and-unclaimed-event'],
  ['event already claimed',f=>{f.registry.existingClaims.push({eventId:event})},'sole-authorized-new-cid-and-unclaimed-event'],
  ['past authoritative lease expiry despite stale state tick',f=>{f.world.worldMs=f.world.state.people[uid].lease.until*shiftMs},'same-effective-lease-and-saved-layout'],
  ['other occupant claim cannot be silently dropped',f=>{f.occupancy.leases.push({...f.occupancy.leases[0],uid:other,until:null})},'same-effective-lease-and-saved-layout'],
  ['old layout key fake',f=>{f.world.state.people[uid].leasedHomeBuild.leaseKey='arbitrary'},'same-effective-lease-and-saved-layout'],
  ['parked car needs separate real gate',f=>{f.world.state.people[uid].caravan={plate:'fixture-title'}},'vehicle-or-special-rights-outside-first-batch'],
  ['pending fare is not wallet',f=>{f.world.state.people[uid].metro2Journey={id:'still-riding'}},'unsettled-journey'],
  ['firm authority retained across role',f=>{f.world.state.firms=[{owner:uid,staff:[]}]},'enterprise-or-employment-review'],
 ])await t.test(name,async()=>{
  const data=fixture();change(data);const before=structuredClone(data);
  const app=createIsolatedLineagePreflight({enabled:true,fixture:data});
  const out=await get(app,app.sessionFor(uid));assert.equal(out.status,'missing-proof');
  assert.ok(out.missing.includes(reason),JSON.stringify(out));assert.equal(out.executed,false);
  assert.deepEqual(data,before);
 });
});
