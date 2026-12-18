import test from 'node:test';
import assert from 'node:assert/strict';
import {favorite,hobbies,pastime,localDay} from '../site/city2d-leisure.js';
import {identity} from '../site/city2d-routine.js';

test('named resident and ordinary neighbor have stable, distinct home-evening activities',()=>{
 const roster=identity('civic-29'),local=identity('local-9399-11599-4');
 assert.equal(roster.name,'杨安');assert.equal(local.name,'夏明月');
 assert.equal(favorite(roster.seed),favorite(local.seed)); // both originally showed the same hobby
 const evening=12*3600000,day=86400000;
 const windows=p=>Array.from({length:14},(_,i)=>{
  const t=evening+i*day;
  assert.equal(localDay(t),localDay(t+3600000));
  const hobby=pastime(p,7,null,t,false,1);
  assert.ok(hobbies[hobby]);
  assert.equal(pastime(p,7,null,t+3600000,false,1),hobby,'one stable choice for the evening');
  assert.equal(pastime(p,7,null,t,false,0),favorite(p.seed),'nonhome and old callers still match');
  assert.equal(pastime(p,7,null,t,false,-1),undefined,'recovery overrides ambient home choice');
  assert.equal(pastime(p,7,null,t,true,1),undefined,'busy activity is not overpainted');
  assert.equal(pastime(p,7,{hobby:1,until:t+1},t,false,1),1,'existing current invitation remains first');
  return hobby;
 });
 const a=windows(roster),b=windows(local);
 assert.ok(new Set(a).size>1&&new Set(b).size>1);
 assert.notDeepEqual(a,b);
 assert.ok(a.includes(favorite(roster.seed))&&b.includes(favorite(local.seed)));
 assert.equal(pastime({...roster,old:true},7,null,evening,false,1),favorite(roster.seed));
});
