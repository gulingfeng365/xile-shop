import test from 'node:test';
import assert from 'node:assert/strict';
import {create,act,advance,view} from './model.mjs';
import {shiftMs} from '../../site/city2d-jobs.js';
import {snapshot} from './archive.mjs';
test('archive follows shared employment and ticks without projecting future years',()=>{
 const s=create(0);
 advance(s,1000);
 act(s,'a',{type:'apply',firm:6,role:0});
 assert.deepEqual(s.cityArchive[0].map(r=>[r[0],r[2]]),[[0,0],[1000,1]]);
 advance(s,shiftMs);
 const before=JSON.stringify(s),v=view(s,'a',[0]);
 assert.deepEqual(Object.keys(v.archive),['0']);
 assert.equal(v.archive[0].at(-1)[0],shiftMs);
 assert.equal(JSON.stringify(s),before);
 for(let i=2;i<100;i++)snapshot(s,i*shiftMs);
 assert.equal(s.cityArchive[0].length,72)
});
