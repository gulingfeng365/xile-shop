import assert from 'node:assert/strict';
import test from 'node:test';
import {personalTrafficHistory} from './personal-legal-history.mjs';

test('the latest stored citation status includes the game amount but no plate, location, photo or ticket ID',()=>{
 const person={tickets:[
  {id:1,at:200,fine:60,plate:'private plate',frame:{camera:'private image'},key:'private coordinate'},
  {id:2,at:100,paid:300,fine:60,frame:{camera:'second private image'}},
  {id:3,at:150,paid:'unverified',fine:60},
  {id:4,at:350,paid:349,fine:'60'},
  {id:5,at:400,paid:600,fine:60},
  {id:6,at:600,fine:60}
 ]};
 assert.deepEqual(personalTrafficHistory(person,500),[
  {worldMs:400,outcome:'recorded',fine:60},
  {worldMs:350,outcome:'recorded'},
  {worldMs:300,outcome:'paid',fine:60},
  {worldMs:200,outcome:'pending',fine:60},
  {worldMs:150,outcome:'recorded',fine:60}
 ]);
 assert.equal(person.tickets[2].paid,'unverified');
 assert.deepEqual(personalTrafficHistory(person,undefined),[]);
 assert.deepEqual(personalTrafficHistory(null,500),[])
});

test('conflicting saved copies are not shown; review only a bounded number of recognized citations',()=>{
 const tickets=Array.from({length:35},(_,i)=>({id:i+1,at:500-i,paid:505-i,fine:60}));
 tickets[2]={...tickets[1],paid:700};
 tickets[25]={id:90,at:900,fine:50};
 const rows=personalTrafficHistory({tickets},1000);
 assert.deepEqual(rows.map(x=>x.worldMs),[505,502,501,500,499,498]);
 assert.equal(rows.every(x=>x.outcome==='paid'),true)
});
