import test from 'node:test';
import assert from 'node:assert/strict';
import {nationalLayout} from './national-layout.mjs';
import {openingRoster,dwelling,restoreV3Ranks,postInfo,child,senior} from './national-roster.mjs';
import {establishment} from '../../../site/city2d-employment.js';

test('before tick one every original position is uniquely occupied and every family fits a dwelling',
 {skip:process.env.CITY_NATIONAL!=='1'},async()=>{
 let workers=0,protectedPosts=0,homes=0,households=0,legacy=0;
 for(const d of await nationalLayout()){
  const book=openingRoster(d),restored=restoreV3Ranks(d,book,8);
  const held=new Uint8Array(book.capacity),byUnit=new Uint32Array(book.units);
  const fixedBySector=new Uint8Array(12);
  for(let i=0;i<d.population;i++){
   const rank=book.assignment[i],old=restored[i];
   if(book.flags[i]&(child|senior)){
    if(rank!==-1||old!==-1)assert.fail('minor or retiree placed');
   }
   if(old>=0){
    legacy++;
    if(held[old]++)assert.fail('duplicated position');
   }
   if(rank<0)continue;
   if(rank!==old||rank>=book.posts)assert.fail('replaced opening position');
   byUnit[book.unit[rank]]++;
   workers++;
   if(book.fixed[rank]){protectedPosts++;fixedBySector[book.sector[rank]]++}
  }
  assert.deepEqual(byUnit,book.staff);
  for(const n of fixedBySector)assert.ok(n===0||n===5);
  assert.ok(held.every(x=>x===1));
  for(const row of book.rows){
   const rank=book.sector.indexOf(row.sector),job=postInfo(book,rank);
   assert.equal(job.initialVacancy,false);
   assert.deepEqual(job.workplace,establishment(row.key,book.unit[rank]-book.firstUnit[row.sector]));
  }
  for(const [k,p] of d.places.entries()){
   const {home,end}=book.places[k],occupancy=new Uint8Array(p.housingUnits);
   for(let h=home;h<end;h++){
    const start=book.families[h],size=book.families[h+1]-start;
    const {unit}=dwelling(p,h-home);
    if(book.flags[start]&child)assert.fail('minor only');
    if(!occupancy[unit-1])homes++;
    if((occupancy[unit-1]+=size)>4)assert.fail('family split or crowded');
    households++;
   }
  }
 }
 assert.deepEqual({workers,legacy,protectedPosts,homes,households},
  {workers:11791445,legacy:12678963,protectedPosts:3780,homes:10875434,households:13227834});
});
