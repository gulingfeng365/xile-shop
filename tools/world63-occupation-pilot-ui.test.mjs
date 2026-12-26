import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizeOccupationPilot,createOccupationPilotClient,occupationPilotEndpoint} from '../site/city2d-occupation-pilot.js';
import {patchOccupationPilotSociety} from './world63-occupation-pilot-ui-patch.mjs';
const dto={scope:'isolated-nonplayer-v1',ok:true,formal:false,synthetic:true,capabilities:['seek-work'],actors:[{
 localId:'local-123-456-7',name:'虚构隔离居民',state:'eligible-offer',occupation:'暂无',
 ok:true,formal:false,offer:{role:'教师',wagePerShift:30,currency:'联邦币'},actualWagesPaid:0
}]};
test('strict pilot scope, 1–4 unique actors, explicit capability plus actual qualifying offer',()=>{
 const v=normalizeOccupationPilot(dto);assert.equal(v.seek,true);assert.equal(v.actors[0].offer.role,'教师');assert.equal(v.actors[0].actualWagesPaid,0);
 for(const raw of [undefined,{...dto,scope:'official'},{...dto,formal:true},{...dto,synthetic:false},{...dto,ok:false},{...dto,actors:[]},{...dto,actors:[...dto.actors,...dto.actors]},
 {...dto,actors:[{...dto.actors[0],localId:'civic-5'}]},{...dto,actors:[{...dto.actors[0],formal:true}]}])assert.equal(normalizeOccupationPilot(raw),null);
 const two=normalizeOccupationPilot({...dto,actors:[dto.actors[0],{...dto.actors[0],localId:'local-123-456-8'}]});assert.equal(two.actors.length,2);
 for(const raw of [{...dto,capabilities:[]},{...dto,actors:[{...dto.actors[0],state:'placed-awaiting-identity-binding'}]},
 {...dto,actors:[{...dto.actors[0],offer:null}]},{...dto,actors:[{...dto.actors[0],offer:{role:'教师',wagePerShift:-1,currency:'联邦币'}}]}])
 assert.equal(normalizeOccupationPilot(raw).seek,false);
});
test('client performs GET only on explicit read and rejects blocked/malformed responses',async()=>{
 let calls=[],res=new Response(JSON.stringify({pilot:dto}),{status:200});
 const client=createOccupationPilotClient(async(url,options)=>{calls.push([url,options]);return res});
 assert.equal(calls.length,0);assert.equal((await client.read()).seek,true);
 assert.equal(calls[0][0],occupationPilotEndpoint);
 assert.equal(calls[0][1].method,undefined);
 assert.equal(calls[0][1].credentials,'same-origin');
 res=new Response('{}',{status:404});assert.equal(await client.read(),null);
 res=new Response(JSON.stringify({pilot:{scope:'official'}}));assert.equal(await client.read(),null);
 assert.equal(calls.length,3);
});
test('POST contains bounded actor selector and requestId, not offer, account or asserted proof',async()=>{
 let calls=[];
 const client=createOccupationPilotClient(async(url,options)=>{calls.push([url,options]);return new Response('{"pilot":{"untrusted":1}}',{status:200})});
 await assert.rejects(client.seek('civic-1','a'.repeat(32)),/invalid request/);assert.equal(calls.length,0);
 const result=await client.seek(dto.actors[0].localId,'request-00000000000000001');
 assert.deepEqual(result,{status:200}); // no local employment or pay change
 assert.deepEqual(JSON.parse(calls[0][1].body),{action:'seek-work',selection:dto.actors[0].localId,requestId:'request-00000000000000001'});
 assert.equal(calls[0][1].headers['X-Xile-Map-Mode'],'national-63');
});
if(process.env.XILE_PUBLIC_R468_SOCIETY)test('R468 exact transformed asset patch only the explicit owner URL and preserve old routes',()=>{
 const old=readFileSync(process.env.XILE_PUBLIC_R468_SOCIETY,'utf8'),next=patchOccupationPilotSociety(old);
 assert.deepEqual(next.match(/^const endpoint=.*$/gm),old.match(/^const endpoint=.*$/gm));
 assert.deepEqual(next.split('\n').filter(x=>x.includes('X-Xile-Map-Mode')),old.split('\n').filter(x=>x.includes('X-Xile-Map-Mode')));
 assert.match(next,/popPilotRequested=world63OwnerPlay&&popPilotQuery.getAll\('pop-pilot'\)/);
 assert.match(next,/if\(!popPilotRequested\|\|sessionRejected\)return/);
 assert.throws(()=>patchOccupationPilotSociety(next),/anchor/);
});
