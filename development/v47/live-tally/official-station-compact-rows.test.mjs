import assert from 'node:assert/strict';
import test from 'node:test';
import {encodeStationRows,decodeStationRows} from './official-station-compact-rows.mjs';
test('lossless transport for 1,024 NPC stations at full artificial density and a sparse poll',()=>{
 const dense=Array.from({length:1024},(_,ordinal)=>({ordinal,counts:{registered:97,yes:10,no:25,blank:2,invalid:1}}));
 const p=encodeStationRows(dense,{mode:'count',max:100000});assert.deepEqual(decodeStationRows(p,{mode:'count',max:100000}),dense);
 assert(p.payload.length<9000);
 const partitions=[{ordinal:100,registered:5},{ordinal:1024,registered:50}];
 const q=encodeStationRows(partitions,{mode:'registered'});assert.deepEqual(decodeStationRows(q,{mode:'registered'}),partitions);
});
test('reject tampering to noncanonical or invalid wire data',()=>{
 const p=encodeStationRows([{ordinal:1,registered:5}],{mode:'registered'});
 const check=x=>decodeStationRows({...p,payload:btoa(String.fromCharCode(...x))},{mode:'registered'});
 assert.throws(()=>check([129,0,2,5]),/noncanonical-integer/);
 assert.throws(()=>check([1,0,5]),/ordinals/);assert.throws(()=>check([1,2,5,0]),/trailing-data/);
 assert.throws(()=>encodeStationRows([{ordinal:1025,registered:1}],{mode:'registered'}),/ordinals/);
 assert.throws(()=>encodeStationRows([{ordinal:0,counts:{registered:1,yes:2,no:0,blank:0,invalid:0}}],{mode:'count'}),/counts/);
});
