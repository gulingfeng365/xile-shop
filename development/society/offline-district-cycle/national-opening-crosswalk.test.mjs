import test from 'node:test';
import assert from 'node:assert/strict';
import {populationIndexInfo,openingRankLookup} from '../world63-pop-generated-index.mjs';
import {nationalLayout} from './national-layout.mjs';
import {openingRoster} from './national-roster.mjs';
import {openingCrosswalk} from './national-opening-crosswalk.mjs';

const index=populationIndexInfo().districts;
test('district rank reader never accepts out-of-scope ordinals',()=>{
 const row=index[1],read=openingRankLookup(row.district);
 assert.equal(read(row.ordinalFirst),17);
 for(const n of [row.ordinalFirst-1,row.ordinalLast+1,String(row.ordinalFirst),NaN,1.5])assert.equal(read(n),null);
 assert.equal(openingRankLookup('unknown'),null);
});
test('all national opening slots round-trip within district and preserve unit and seat',
 {skip:process.env.CITY_NATIONAL!=='1'},async t=>{
 let employed=0,empty=0,mismatches=0,civic=0,slots=0;
 for(const [i,d] of (await nationalLayout()).entries()){
  const row=index[i],book=openingRoster(d),cross=openingCrosswalk(d,book,row);
  for(const bad of [null,'1',NaN,row.ordinalFirst-1,row.ordinalLast+1,row.ordinalFirst+.5]){
   assert.equal(cross.toSlot(bad),null);
   assert.equal(cross.toOrdinal(bad),null);
   assert.equal(cross.describe(bad),null);
  }
  const seen=new Uint8Array(d.population);
  for(let ordinal=row.ordinalFirst;ordinal<=row.ordinalLast;ordinal++){
   const slot=cross.toSlot(ordinal),local=slot-row.ordinalFirst;
   if(seen[local]!==0||cross.toOrdinal(slot)!==ordinal)assert.fail('opening bijection');
   seen[local]=1;
   const rank=book.assignment[local],hint=cross.describe(slot);
   if(hint.ordinal!==ordinal||hint.slot!==slot||hint.city!==d.city||hint.district!==d.district||
    !hint.modelOnly||hint.actualAssignment!==false)assert.fail('opening scope');
   if(rank<0){
    if(hint.status!=='unclassified'||hint.roleMatches!==null||hint.unitId!==null||hint.post!==null)
     assert.fail('unassigned slot gained a post');
    empty++;
   }else{
    if(hint.status!=='model-employed'||hint.sector!==book.sector[rank]||hint.rosterRole!==book.role[rank]||
     hint.roleMatches!==(hint.indexRole===book.role[rank])||hint.post<1||hint.post>book.staff[book.unit[rank]])
     assert.fail('opening comparison');
    if(!hint.roleMatches){mismatches++;if(book.fixed[rank])civic++}
    employed++;
   }
   slots++;
  }
  if(i===0){
   const legacy=openingRoster(d,{legacyRoles:true}),old=openingCrosswalk(d,legacy,row);
   assert.deepEqual(legacy.assignment,book.assignment);
   for(let k=0;k<book.posts;k++)if(book.role[k]!==legacy.role[k]){
    const slot=row.ordinalFirst+book.assignment.indexOf(k);
    assert.equal(old.toOrdinal(slot),cross.toOrdinal(slot));
    assert.equal(old.describe(slot).rosterRole,legacy.role[k]);
    break;
   }
  }
  if(i===1){
   assert.throws(()=>openingCrosswalk(d,book,index[0]),/index-mismatch/);
   const broken=book.assignment.slice();
   broken[broken.indexOf(1)]=0;
   assert.throws(()=>openingCrosswalk(d,{...book,assignment:broken},row),/duplicate/);
  }
 }
 t.diagnostic(JSON.stringify({slots,employed,empty,mismatches,civic}));
 assert.deepEqual({slots,employed,empty,mismatches,civic},
  {slots:25000000,employed:11791445,empty:13208555,mismatches:12211,civic:3024});
});
