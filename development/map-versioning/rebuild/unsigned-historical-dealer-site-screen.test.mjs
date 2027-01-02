// Pure source geometry contract fixtures; not real land or a game.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {originalDealerProbeInputs,probeHistoricalDealerTile} from './unsigned-historical-dealer-site-screen.mjs';
const source={district:'fixture',city:'city-fixture',state:'state-fixture',places:[{id:'place-fixture',blocks:[[10,10,2,2,0]]}]};
const make=(data)=>{const raw=JSON.stringify(data);return {raw,row:{city:0,i:10,j:10,slot:0,historicalId:'road-123',existingHistoricalDoors:[],freightId:'district-0-8',freightDistrict:'fixture',districtRawDigest:createHash('sha256').update(raw).digest('hex'),districtRawBytes:Buffer.byteLength(raw),ref:{city:data.city,state:data.state}}}};
test('positive envelope overlap or bounded no-hit never proves a storefront or land right',()=>{
 const {raw,row}=make(source),r=probeHistoricalDealerTile(row,raw);
 assert.equal(r.status,'measured-block-envelope-overlaps-historical-tile');
 assert.equal(r.overlappingMeasuredBlocks.length,1);assert.equal(r.eligibleStorefrontPlans,0);
 const q=probeHistoricalDealerTile({...row,i:100,j:100},raw);
 assert.equal(q.status,'no-overlap-in-probed-district-only');assert.equal(q.eligibleStorefrontPlans,0);
 for(const value of [r,q])for(const k of ['officialStorefront','vacancyVerified','landRightsVerified','actualAccessVerified','maySign','mayDeploy'])assert.equal(value[k],false);
 assert.equal(q.freightId,'district-0-8');
});
test('stale or wrong pinned source does not establish even a geometry claim',()=>{
 const {raw,row}=make(source);assert.equal(probeHistoricalDealerTile(row,raw+' ').status,'original-source-unavailable');
 assert.equal(probeHistoricalDealerTile(row,null).status,'original-source-unavailable');
 assert.equal(probeHistoricalDealerTile({...row,freightDistrict:'other'},raw).status,'original-source-unavailable');
 assert.throws(()=>originalDealerProbeInputs({manifestRaw:'{}',directoryRaw:'[]',historicalSource:'x'}));
});
