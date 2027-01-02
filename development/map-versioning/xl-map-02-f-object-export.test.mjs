import test from 'node:test';
import assert from 'node:assert/strict';
import {buildFObjectExport,exportFVisualRecords} from './xl-map-02-f-object-export.mjs';
test('unknown or forged visual package/owner rejects export',()=>{
 assert.throws(()=>buildFObjectExport(),/owner modules required/);
 assert.throws(()=>exportFVisualRecords({}),/invalid F visual package pin/);
});
