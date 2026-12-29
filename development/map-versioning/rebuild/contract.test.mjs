import assert from 'node:assert/strict';
import test from 'node:test';
import {mapFormat,requirePin,sameRevision,expectRevision,mapKey,nextBuildingSerial,newBuildingId,
  unitId,segmentId,streetSegment,routeMetres,buildingSpace,verifyLot,bayId} from '../../../site/city2d-map-contract.js';
import {createMapUpdates,mapUpdate} from '../../../site/city2d-map-updates.js';
import {streetRect,layoutBlock,fromFloor,toFloor,overlaps} from '../../../site/city2d-rebuild-block.js';
import {coreJ} from '../../../site/city2d-grid.js';

const pin=n=>({...mapFormat,revision:'rebuild-'+n,manifestDigest:String(n).repeat(64)});
const s={kind:'housing',type:'semi',use:'residential',frontage:288,depth:240,levels:2,
  units:2,people:4,grossM2:240,usableM2:192,freeM2:173,walkableM2:132};
const building=id=>({spec:s,id,district:'YD-XL-XLC-YX'});
const side=(district,x,plots,streets)=>({district,bounds:[x,610,288,240],plots,streets});

test('v1 rejects changed origins, scale, identity ambiguity and mixed revisions',()=>{
  const old=pin(1);
  assert.equal(requirePin(old),old);
  for(const patch of [{world:'other'},{major:2},{minor:-1},{frame:'WGS84'},{unitsPerMetre:25},{manifestDigest:''}])
    assert.throws(()=>sameRevision(old,{...old,...patch}));
  assert.throws(()=>expectRevision(old,{...old,manifestDigest:pin(2).manifestDigest}));
  assert.equal(mapKey('door','school'),'door/school');
  assert.notEqual(mapKey('door','school'),mapKey('plot','school'));
  assert.notEqual(mapKey('building','school'),mapKey('door','school'));
  const allocated=nextBuildingSerial(12,4);
  assert.deepEqual(allocated,{first:13,last:16});
  assert.notEqual(newBuildingId('a',13),newBuildingId('b',13));
  assert.throws(()=>newBuildingId('a',0));
  assert.equal(unitId('road-704','1204'),'road-704#1204');
  assert.throws(()=>unitId('road-704','1205'));
});

test('street ids are durable and lengths use each travelled segment',()=>{
  const from='A',to='B',points=[[0,0],[72,0],[72,96]];
  const street=streetSegment({from,to,points,sidewalks:[[0,0,72,48]],crossings:[[0,0,48,144]],
    lanes:[{direction:'forward',width:72,points}],turns:[{to:'B-C',turn:'left'}],restrictions:['no-trucks']});
  assert.equal(street.id,segmentId(to,from));
  assert.equal(street.lengthM,7);
  assert.throws(()=>streetSegment({...street,turns:[{to:'B-C',turn:'unknown'}]}));
  assert.throws(()=>routeMetres([[NaN,0]]));
  assert.equal(streetRect(60,coreJ-1,1,1)[3],560);
});

test('each frontage rotates the real floor, pavement, collision and parking together',()=>{
  const faces=new Set(),old=building('road-704');
  for(const vertical of [true,false]){
    const block=layoutBlock(streetRect(310,1001,2,2),vertical,[old,building('b')],[building('c'),building('d')]);
    for(const b of block.lots){
      const space=buildingSpace(b);
      assert.equal(space.footprintM2,120);
      assert.equal(space.grossM2,240);
      assert.equal(space.usableM2,192);
      assert.equal(space.walkableM2,132);
      assert.equal(space.parking[0].id,bayId(b.id,1));
      assert.deepEqual(toFloor(b,b.threshold),[144,240]);
      assert.deepEqual(fromFloor(b,[144,240]),b.threshold);
      faces.add(b.facing);
      for(const r of [...block.roads,...block.walks,...block.crossings,...b.bays])
        assert.equal(overlaps(r,b.rect),false);
      assert.throws(()=>verifyLot({...b,point:[0,0]}));
      assert.throws(()=>verifyLot({...b,spec:{...s,grossM2:230}}));
    }
  }
  assert.deepEqual([...faces].sort(),['E','N','S','W']);
  assert.throws(()=>layoutBlock([0,0,600,200],true,[old],[old]));
});

test('cross-border move invalidates both plots, route dependencies, only affected consumers and no private data',()=>{
  const bus=createMapUpdates(pin(1)),seen=[];
  const off=bus.subscribe('population',event=>seen.push(event),['d1','d3']);
  bus.subscribe('transit',()=>{throw Error('test fault')});
  bus.subscribe('assets',e=>seen.push(e),['d4']);
  const before=side('d1',100,['p1'],['s1']),after=side('d2',910,['p2'],['s2']);
  after.dependencies=['d3'];after.privateOwner='never-publish';
  const changes=[{kind:'building',id:'home',layer:'buildings',before,after}];
  const {event,failures}=bus.apply(pin(2),changes,pin(1));
  assert.equal(JSON.stringify(event).includes('never-publish'),false);
  assert.deepEqual(failures,['transit']);
  assert.deepEqual(event.districts.map(d=>d.district),['d1','d2','d3']);
  assert.equal(seen.length,1);
  assert.deepEqual(seen[0].districts.map(d=>d.plots),[['p1'],['p2']]);
  assert.throws(()=>event.districts[0].plots.push('tampered'));
  assert.throws(()=>bus.apply(pin(3),changes,pin(1)),/stale/);
  assert.throws(()=>mapUpdate(pin(1),pin(2),[...changes,...changes]));
  off();bus.apply(pin(3),changes,pin(2));assert.equal(seen.length,1);
});
