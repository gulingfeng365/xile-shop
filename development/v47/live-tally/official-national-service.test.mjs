import test from 'node:test';
import assert from 'node:assert/strict';
import {createOfficialNationalService} from './official-national-service.mjs';
test('unprepared national runtime cannot fall through to the human-only site',async()=>{
 const legacy=[];
 const handler=createOfficialNationalService({env:{XILE_ELECTION_DB:{}},legacyEndpoint:async r=>{
  legacy.push(new URL(r.url).pathname);return Response.json({elections:[]});
 }});
 const base='https://xn--fjqs1p.shop';
 const paths=['/api/governance/referendums/c38-ref-a/ballot','/api/governance/referendums/c38-ref-a/progress',
 '/api/admin/governance/referendums/c38-ref-a/publish','/api/admin/governance/referendums/c38-ref-a/revoke','/api/admin/governance/referendums/c38-ref-a/approve'];
 for(const path of paths)assert.equal((await handler(new Request(base+path))).status,503);
 assert.equal((await handler(new Request(base+'/api/elections'))).status,200);
 assert.deepEqual(legacy,['/api/elections']);
});
