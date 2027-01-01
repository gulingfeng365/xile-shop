// A station entrance and a waiting hall may share an identifier, never a
// ticket, room, permission, collision layout, source layer or street point.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {blocker} from '../../../site/city2d-geometry.js';
import {blockKey} from '../../../site/city2d-grid.js';
import {terminals} from '../../../site/city2d-hubs.js';
import {mapFormat} from '../../../site/city2d-map-contract.js';
import {layoutBlock,streetRect} from '../../../site/city2d-rebuild-block.js';
import {createRebuildCompatibility,createRevisionCompatibility} from '../../../site/city2d-rebuild-compat.js';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {serviceFloor} from '../../../site/city2d-rebuild-services.js';
import {originalTerminal} from '../../../site/city2d-rebuild-transit-station.js';
import {region,simulate} from '../../../site/city2d-region.js';
import {expand} from '../../../site/city2d-roam.js';
import {visualReturnMemory} from '../../../site/city2d-visual-return.js';
import {readArtifact} from './artifact.mjs';
import {designService} from './services.mjs';
import {sourceForAddress} from './sources.mjs';

const world=expand(region(simulate(0)),0,()=>{});
const pin={...mapFormat,revision:'first-map',manifestDigest:'c'.repeat(64)};
const next={...mapFormat,revision:'child-map',manifestDigest:'b'.repeat(64)};
const sourceRevision='original-map',actorId='a'.repeat(64);
const terminal=id=>originalTerminal(world,id);
const idOf=t=>'metro-'+blockKey(t.i,t.j);
const authorizeTerminal=q=>q.actorId===actorId&&q.station.id===q.pose.locationId.split(':')[0];
function fixture(t,artifact=null) {
  const id=idOf(t),gate=terminal(id),[streetX,streetY]=gate.point;
  const {name,district,mode,point,rect,i:tileI,j:tileJ}=gate;
  const old={id,name,district,point,rect,tileI,tileJ,terminalMode:mode,city:null,levels:2,accessibleLevels:1,use:'civic'};
  const spec=designService(mode==='航空'?'airport':'terminal');
  const hall=artifact?openDistrict(artifact.district(district)).locate(id):
    layoutBlock(streetRect(8000,7200,3,3),false,[{id,district,spec,name,source:{terminalMode:mode}}],[]).lots[0];
  const make=(patch={})=>createRebuildCompatibility({pin:artifact?.pin??pin,sourceRevision,
    legacy:key=>key===id?old:null,locate:key=>key===id?hall:null,terminal,floorPlan:serviceFloor,
    authorize:()=>true,streetClear:(x,y)=>!blocker('street',x,y,world,true),...patch});
  const saved={version:2,mode:'national-63',scene:'indoor',floor:1,x:420,y:220,locationId:id,streetX,streetY};
  return {make,gate,hall,id,old,saved};
}

function verifyStation({make,gate,hall,id,old,saved}){
  const read=make(),allowed=make({authorizeTerminal});
  assert.notDeepEqual(gate.point,hall.point);
  assert.equal(sourceForAddress(null,id+':2',new Map([[id,old]])),null);
  for(const key of [id,id+':1']){
    const ref=read.resolve(key);
    assert.equal(ref.kind,'station');
    assert.equal(ref.stationId,id);
    assert.equal(ref.buildingId,null);
    assert.deepEqual(ref.point,gate.point);
    const before={...saved,locationId:key,ticketId:'stale',runId:'not-evidence'};
    for(const reader of [read,make({authorizeTerminal:()=>Promise.resolve(true)})]){
      const q=reader.restore(before,{actorId});
      assert.equal(q.reason,'station-entrance');
      assert.equal(q.pose.scene,'street');
      assert.deepEqual([q.pose.x,q.pose.y],gate.point);
      assert(!('ticketId' in q.pose));
      assert.deepEqual(reader.undo(q.rollback),before);
    }
    const result=allowed.restore(before,{actorId});
    assert.equal(result.reason,'same-station-interior');
    assert.equal(result.pose.kind,'station');
    assert.equal(result.pose.scene,'indoor');
    assert.equal(result.pose.locationId,id);
    assert.equal(result.pose.floor,1);
    assert.deepEqual([result.pose.streetX,result.pose.streetY],gate.point);
    assert.deepEqual([result.pose.x,result.pose.y],[420,220]);
    assert(!('ticketId' in result.pose||'runId' in result.pose||'proof' in result.pose));
    assert.deepEqual(allowed.undo(result.rollback),before);
  }
  for(const locationId of [id+':2','hall/'+id,id+'#101'])assert(!allowed.resolve(locationId).ok);
  for(const bad of [{floor:2},{locationId:id+':2'},{locationId:'hall/'+id},{streetX:gate.point[0]+29},
    {streetY:null},{streetX:hall.point[0],streetY:hall.point[1]},{mapManifestDigest:next.manifestDigest}]){
    const result=allowed.restore({...saved,...bad},{actorId});
    assert(!result.ok);
    assert.deepEqual(allowed.undo(result.rollback),{...saved,...bad});
  }
  assert.equal(allowed.restore({...saved,x:218,y:235},{actorId}).pose.scene,'street');
  assert.equal(allowed.restore(saved,{actorId:'unknown'}).pose.scene,'street');
  assert.equal(make({authorizeTerminal:()=>true}).restore(saved).pose.scene,'street');
}

test('only verified original passengers retain a safe room, even if the waiting hall is public',()=>{
  for(const terminal of terminals)verifyStation(fixture(terminal));
});

test('old room storage and authority-bound batch preserve the original gate without assigning a trip',()=>{
  const {make,gate,id,saved}=fixture(terminals[0]);
  let item;
  const storage=()=>({getItem:()=>item,setItem:(_,s)=>{item=s}});
  const visual=visualReturnMemory({storage,walkable:()=>true});
  visual.observe(actorId);
  assert(visual.rememberPose(saved,true));
  const reload=visualReturnMemory({storage,walkable:()=>false});
  reload.observe(actorId);
  const before=reload.pose();
  const reader=make({authorizeTerminal,verifyRecord:(kind,row)=>kind==='actor'&&row.id===actorId});
  const input={sourceRevision,addresses:[id,id+':1'],actors:[{id:actorId,pose:before}]};
  const q=reader.planMigration(input);
  assert(q.ok,q.reason);
  assert.equal(q.writes,0);
  assert.equal(q.authorizesWrite,false);
  assert.deepEqual(q.addresses.map(a=>a.point),[gate.point,gate.point]);
  assert.equal(q.actors[0].pose.kind,'station');
  assert.deepEqual(reader.undo(q.rollback),input);
  assert.deepEqual(JSON.parse(item),before);
});

test('absent or conflicting station evidence cannot redirect to the new waiting hall',()=>{
  const {make,gate,hall,id,saved}=fixture(terminals[0]);
  for(const override of [
    {terminal:null},{terminal:()=>null},{terminal:async()=>gate},{streetClear:()=>false},{locate:()=>null},
    {locate:()=>({...hall,source:{terminalMode:'other'}})},
    ...[{name:'另一个站'},{id:'metro-0'},{i:1},{city:999},{district:'other'},{room:id+':2'},
      {kind:'door'},{point:hall.point},{rect:hall.rect},{mode:'地铁'}].map(change=>({terminal:()=>({...gate,...change})}))
  ]){
    const reader=make({...override,authorizeTerminal});
    assert.equal(reader.resolve(id).ok,false);
    const r=reader.restore(saved,{actorId});
    assert(!r.ok);
    assert.deepEqual(reader.undo(r.rollback),saved);
  }
});

test('revision updates keep a measured waiting hall separate from the typed station owner',()=>{
  const {id,hall,make,saved}=fixture(terminals[0]);
  const update=createRevisionCompatibility({sourcePin:pin,pin:next,previousLot:()=>hall,locate:()=>hall,
    floorPlan:serviceFloor,authorize:()=>true,streetClear:()=>true,terminal,authorizeTerminal});
  const station=make({authorizeTerminal}).restore(saved,{actorId});
  assert.equal(update.restore(station.pose,{actorId}).reason,'station-owner-required');
  const [x,y]=serviceFloor(hall.spec,1).entry;
  const p={...saved,x,y,mapRevision:pin.revision,mapManifestDigest:pin.manifestDigest,
    streetX:hall.point[0],streetY:hall.point[1]};
  const projected=update.restore(p,{actorId});
  assert.equal(projected.reason,'same-floor');
  assert.equal(projected.pose.locationId,id);
  assert.deepEqual([projected.pose.streetX,projected.pose.streetY],hall.point);
  assert.notEqual(projected.pose.kind,'station');
});

const root=process.env.REVISE_ROOT;
test('all 20 original airports and 10 railway gates survive independently of the moved measured halls',{skip:!root},()=>{
  const artifact=readArtifact(root);
  assert.equal(terminals.filter(t=>t.mode==='航空').length,20);
  assert.equal(terminals.filter(t=>t.mode==='高铁').length,10);
  for(const t of terminals)verifyStation(fixture(t,artifact));
});
