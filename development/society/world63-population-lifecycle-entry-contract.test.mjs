import test from 'node:test';
import assert from 'node:assert/strict';
import {lifecycleBinding,lifecyclePage,lifecycleEndpoint} from './world63-population-lifecycle-entry-contract.mjs';
const db=()=>({prepare(){throw Error('entry must not read')},batch(){throw Error('entry must not write')}});
const base={WORLD63_OWNER_ROLLOUT:'owner-approved-v1',SOCIETY:'enabled',WORLD63_POP_LIFECYCLE_ACTIVE:'isolated-pop-lifecycle-clock-v1',WORLD63_POP_LIFECYCLE_ID:'trial-pop-lifecycle-national',WORLD63_POP_LIFECYCLE_EPOCH:'synthetic.pop.lifecycle.national.v1',WORLD63_POP_LIFECYCLE_UID:'dedicated-synthetic-qa',XILE_DB:db(),POP_PILOT_DB:db(),POP_CLINIC_PILOT_DB:db(),POP_CLEANING_PILOT_DB:db(),POP_MARKET_PILOT_DB:db(),POP_LIFECYCLE_DB:db()};
test('new route independent of all four existing DB aliases and disabled when marker absent',()=>{
 assert.equal(lifecycleEndpoint,'/api/world63/occupation-lifecycle-pilot');
 assert.equal(lifecycleBinding(base).db,base.POP_LIFECYCLE_DB);
 for(const name of ['XILE_DB','POP_PILOT_DB','POP_CLINIC_PILOT_DB','POP_CLEANING_PILOT_DB','POP_MARKET_PILOT_DB'])assert.equal(lifecycleBinding({...base,POP_LIFECYCLE_DB:base[name]}),null);
 for(const name of ['WORLD63_OWNER_ROLLOUT','SOCIETY','WORLD63_POP_LIFECYCLE_ACTIVE','WORLD63_POP_LIFECYCLE_ID','WORLD63_POP_LIFECYCLE_EPOCH','WORLD63_POP_LIFECYCLE_UID'])assert.equal(lifecycleBinding({...base,[name]:undefined}),null);
});
test('page marker only for exact QA uid and exclusive query',()=>{
 const url=q=>new URL('https://local.test/open-world?'+q);
 assert.equal(lifecyclePage(url('pop-lifecycle-pilot=1'),base,base.WORLD63_POP_LIFECYCLE_UID),true);
 for(const q of ['','pop-lifecycle-pilot=0','pop-lifecycle-pilot=1&pop-lifecycle-pilot=1','pop-lifecycle-pilot=1&pop-pilot=1','pop-lifecycle-pilot=1&pop-clinic-pilot=1','pop-lifecycle-pilot=1&pop-cleaning-pilot=1','pop-lifecycle-pilot=1&pop-service-pilot=1','pop-lifecycle-pilot=1&pop-market-pilot=1'])assert.equal(lifecyclePage(url(q),base,base.WORLD63_POP_LIFECYCLE_UID),false);
 assert.equal(lifecyclePage(url('pop-lifecycle-pilot=1'),base,'ordinary'),false);
});
