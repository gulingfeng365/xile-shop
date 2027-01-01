import {test} from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {readArtifact} from '../artifact.mjs';
import {approved} from '../corridors/evidence.mjs';
import {metroBook} from '../../../../site/city2d-rebuild-metro-book.js';

test('the full in-game directory resolves tracks, decks, exits and reciprocal transfers',()=>{
 const base=readArtifact(join(import.meta.dirname,'../rail-map'),approved);
 const ids=new Set(),bores=new Set();
 let stationCount=0,gates=0,transfers=0,stations=0,mouths=0;
 for(const {id} of base.manifest.districts){
  const {metro}=base.district(id);
  const book=metroBook(metro,[0,0]);
  const list=book.find('');
  stations+=book.stations;mouths+=book.mouths;
  assert.equal(book.total,metro.lines.length);assert.equal(list.length,book.total);
  assert.equal(book.find('','trunk').length,book.through);
  for(const row of list){
   assert(!ids.has(row.id));ids.add(row.id);
   assert(book.find(row.name).some(r=>r.id===row.id));
   const {line,positions,sections,yards}=book.lookup(row.id);
   assert(yards.length&&positions.length===row.stops&&sections.length===positions.length-1);
   assert(Math.abs(line.lengthM-sections.reduce((n,s)=>n+s.outboundM,0))<.01);
   if(line.returnTrack)assert(Math.abs(line.returnLengthM-sections.reduce((n,s)=>n+s.returnM,0))<.01);
   for(const s of sections){
    assert(!bores.has(s.id));bores.add(s.id);
    assert(s.outboundM>0&&s.depthM>0);
   }
   const index=new Map(metro.lines.map(l=>[l.id,l]));
   for(const s of line.stations){
    const v=book.lookup(line.id,s.id);
    stationCount++;gates+=v.entrances.length;
    assert(v.station.depthM>0&&v.station.id===s.id);
    assert.equal(v.entrances.length,1+(s.exits?.length??0));
    assert(v.positions.every(p=>p.id===s.id?p.rideMs===0:p.rideMs>0));
    for(const t of s.transfers??[]){
     const other=index.get(t.lineId);
     assert.equal(other.name,t.lineName);
     assert(other.stations.find(q=>q.id===t.stationId)?.transfers.some(x=>x.lineId===line.id&&x.stationId===s.id));
     transfers++;
    }
   }
  }
 }
 assert.deepEqual([ids.size,stationCount,gates,bores.size,transfers/2,stations,mouths],[5500,13172,13951,7672,676,13110,13889]);
});
