import test from 'node:test';
import assert from 'node:assert/strict';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {joinCandidatePlace} from './district-place.mjs';
import {applyIsolatedHousing} from './housing-relocation.mjs';
import {sandbox,guest} from '../society/preview.mjs';
import {processWorld} from '../society/worker.mjs';
import {readState} from '../society/storage.mjs';
const dirs=Object.fromEntries(['GEO','MACRO','CITY'].map(k=>{
  const p=process.env['XILE_'+k];if(!p) throw Error('Set XILE_'+k+' to the isolated checkout');return [k,p];
}));
const imp=(k,file)=>import(pathToFileURL(resolve(dirs[k],file)).href);
const [space,{buildCandidateDemandFixture},{placeSnapshot},{addressFor}]=await Promise.all([
  imp('GEO','development/world/space.mjs'),imp('MACRO','development/macro/district-input.mjs'),
  imp('CITY','development/society/places.mjs'),imp('CITY','site/city2d-room-links.js')
]);
const fixture=JSON.parse(readFileSync(resolve(dirs.GEO,'development/world/review/XL-GEO-1.0-rc1/r2-district-query-fixtures.json'),'utf8'));
const [interior,border]=fixture.samples;
const demand=buildCandidateDemandFixture();

test('Qingrong physical Place join drives the isolated persistent relocation transaction',async t=>{
  const folder=mkdtempSync(join(tmpdir(),'xile-qingrong-e2e-'));
  const db=join(folder,'case.sqlite'),opened=[];
  t.after(()=>{for(const env of opened)if(env.db.isOpen)env.db.close();rmSync(folder,{recursive:true,force:true})});
  const open=()=>{const env=sandbox(db);env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:0,paused:false,rate:50,revision:7});opened.push(env);return env;};
  const env=open(),{id:principal}=await guest(env.db),{id:tenant}=await guest(env.db);
  await processWorld(env,tenant,{type:'lease',unit:450,request:'qingrong-old-lease'});
  const housing=new Map();
  for(const unit of [450,451]) {
    const buildingId='isolated-qingrong-building-'+unit,sourcePlotId='isolated-qingrong-plot-'+unit;
    const [place]=placeSnapshot({works:{house:{phase:'done',kind:'house',slot:0,place:{
      buildingId,settlementId:'YD-QL-04',floors:2,floorsKnown:true,capacity:0,capacityKnown:false,
      occupancyKnown:false,doorXY:[unit,3],sourcePlotId,revision:1,sourceBlock:{i:0,j:0,slot:0,key:0},
      use:'residential',legacyAddress:sourcePlotId
    }}}});
    const [x,y]=interior.pointEastSouthKm;
    housing.set(unit,{place,anchor:{buildingId,placeRevision:1,sourcePlotId,frame:fixture.coordinateFrame,
      geoVersion:fixture.datasetVersion,sourceRevision:fixture.sourceRevision,cityId:'YD-QL-04',
      pointEastSouthKm:[x+(unit-450)*0.001,y]}});
  }
  const provider={
    authorize:req=>req.principal===principal,
    readPlacement:(unit,context)=>joinCandidatePlace({...housing.get(unit),demand,space,context})
  };
  for(const unit of [450,451]) {
    const got=await applyIsolatedHousing(env,principal,{action:'bind',unit,requestId:'qingrong-bind-'+unit},provider);
    assert.equal(got.ok,true);
  }
  const old=(await readState(env.XILE_DB)).state.people[tenant].lease;
  const balances=env.db.prepare('SELECT * FROM bank_accounts ORDER BY user_id').all();
  const request={action:'move',tenant,from:450,unit:451,until:old.until,requestId:'qingrong-move-1'};
  const next=housing.get(451);
  housing.set(451,{...next,anchor:{...next.anchor,pointEastSouthKm:border.pointEastSouthKm}});
  const version=(await readState(env.XILE_DB)).version;
  assert.equal((await applyIsolatedHousing(env,principal,request,provider)).code,'destination-placement-missing');
  assert.equal((await readState(env.XILE_DB)).version,version);
  housing.set(451,next);
  assert.equal((await applyIsolatedHousing(env,principal,request,provider)).ok,true);
  env.db.close();
  const reopened=open(), saved=(await readState(reopened.XILE_DB)).state;
  assert.equal(saved.people[tenant].lease.unit,451);
  assert.equal(saved.people[tenant].lease.until,old.until);
  const link=saved.candidateHousingBindings[451];
  assert.equal(link.districtId,'YD-QL-04-D01');
  const room=addressFor(link.buildingId,2,'main',null,next.place.legacyAddress);
  assert.equal(room.legacyRoom,'isolated-qingrong-plot-451:2');
  assert.deepEqual(reopened.db.prepare('SELECT * FROM bank_accounts ORDER BY user_id').all(),balances);
  assert.equal((await applyIsolatedHousing(reopened,principal,request,provider)).replay,true);
});
