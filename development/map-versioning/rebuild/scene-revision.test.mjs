// Test the complete in-memory binding, including the same HTTP path,
// map-scoped search, admission, staged activation and reversal as /open-world.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {join} from 'node:path';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {housingDesign} from './housing-design.mjs';
import {previewMap} from './preview.mjs';
import {revise,rollbackRevision} from './revise.mjs';
import {readArtifact} from './artifact.mjs';
import {createDoorSearch,reviseDoorSearch} from './door-search.mjs';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';

const root=process.env.REVISE_ROOT;
const district='YD-BC-02-D01',id='road-597308753';
function fixture(t) {
  const dir=mkdtempSync(join(tmpdir(),'national-change-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const output=join(dir,'updated'),a=readArtifact(root);
  const spec=housingDesign({type:'detached',householdSize:4,bedsPerUnit:6,grade:3,levels:2,perFloor:1});
  const forward=revise({root,expected:a.pin,output,edits:[{district,id,facing:'S',spec}]});
  const b=readArtifact(output,forward.pin);
  const back=rollbackRevision({root:output,expected:b.pin,parentRoot:root,parentPin:a.pin});
  return {a,b,output,forward,back};
}

test('measured lookup repacks only modified districts and rolls back without contaminating its parent',{skip:!root},t=>{
  const {a,b}=fixture(t);
  const parent=createDoorSearch(a);
  const load=[];
  const child=reviseDoorSearch(parent,{...b,district:key=>{load.push(key);return b.district(key)}});
  assert.deepEqual(load,[district]);
  const one=parent.search(id),two=child.search(id);
  assert.notDeepEqual(one[0].point,two[0].point);
  assert.deepEqual(parent.search(id),one);
  assert.deepEqual(child.search(one[0].name,{point:two[0].point})[0],two[0]);
  assert.deepEqual(reviseDoorSearch(child,a).search(id),one);
  assert.throws(()=>reviseDoorSearch(parent,a));
});

test('one staged cutover changes indoor occupants, street entrants, finder and pinned game assets together',{skip:!root},async t=>{
  const {a,b,output,forward,back}=fixture(t);
  const anchor=Date.now();
  const db={prepare:sql=>({get:key=>sql.includes('anchor')?{start:anchor}:{user_id:key}})};
  const env={TRIAL_DB:':memory:',TRIAL_MANAGED:'1',CITY_NATIONAL:'1',CITY_REBUILD_BUNDLE:root,CITY_REBUILD_START:id};
  const service=await previewMap(env,db);
  const host='127.0.0.1',origin='http://'+host;
  async function api(action,body=null,user='one',pin=service.pin(),status=200){
    const req=Readable.from(body?[Buffer.from(JSON.stringify(body))]:[]);
    Object.assign(req,{method:body?'POST':'GET',headers:{host,origin,'content-type':'application/json',
      'if-match':'"'+pin.manifestDigest+'"',cookie:'trial_id='+user}});
    let received,code;
    const path='/world63-map/'+pin.revision+'/scene/'+action;
    await service.serve(req,{setHeader(){},writeHead(n){code=n},end(s){received=s}},new URL(path,origin));
    assert.equal(code,status,path);
    return received?JSON.parse(received):null;
  }
  const event=[];
  service.subscribe('population',e=>event.push(e));
  const doorA=openDistrict(a.district(district)).locate(id),doorB=openDistrict(b.district(district)).locate(id);
  assert.deepEqual((await api('pose')).pose.point,doorA.point);
  assert.deepEqual((await api('pose',null,'two')).pose.point,doorA.point);
  assert.equal((await api('guide',{door:id})).door,id);
  assert.equal((await api('pose',{action:'enter',door:id,pin:a.pin,seq:0})).pose.scene,'indoor');
  await assert.rejects(service.replace(output,{...forward,changes:[]}));
  assert.equal(service.pin().revision,a.pin.revision);
  assert.equal(event.length,0);
  await service.replace(output,forward);
  assert.equal(event.length,1);
  assert.equal(event[0].districts.length,1);
  assert.equal(service.pin().revision,b.pin.revision);
  assert(service.entry('<html><head></head></html>').includes(b.pin.manifestDigest));
  await api('pose',null,'one',a.pin,404);
  const indoor=await api('pose');
  assert.equal(indoor.pose.scene,'indoor');
  assert.equal(indoor.pose.door,id);
  assert.equal(indoor.guide,id);
  assert.equal(indoor.pose.pin.revision,b.pin.revision);
  assert.equal((await api('pose',{pin:a.pin,seq:indoor.pose.seq,action:'exit'})).ok,false);
  const street=await api('pose',null,'two');
  assert.equal(street.guide,null);
  assert.deepEqual(street.pose.point,doorB.point);
  assert.deepEqual((await api('search',{term:id})).rows[0].point,doorB.point);
  assert.equal((await api('metro')).pin.revision,b.pin.revision);
  await service.replace(root,back);
  assert.equal(event.length,2);
  assert.equal((await api('pose')).pose.door,id);
  assert.deepEqual((await api('pose',null,'two')).pose.point,doorA.point);
  assert.deepEqual((await api('search',{term:id})).rows[0].point,doorA.point);
  assert.equal((await api('metro')).pin.revision,a.pin.revision);
});
