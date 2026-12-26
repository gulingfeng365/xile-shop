import test from 'node:test';
import assert from 'node:assert/strict';
import {sqliteD1} from '../../tools/xl32-g07-store.mjs';
import {aidBinding, aidPage, aidPath, createProtectedAid} from './world63-public-safety-aid-gateway.mjs';
import {shiftBinding, shiftPage, shiftPath} from './world63-public-safety-shift-gateway.mjs';
import {shiftScope} from './world63-public-safety-shift-authority.mjs';
import {agreementType} from './world63-public-safety-aid-authority.mjs';

test('new opt-in is distinct from ordinary D1 and independently checks session, scene, map and request shape',async t=>{
  const db=sqliteD1(':memory:'), auth=sqliteD1(':memory:');
  t.after(()=>{db.close();auth.close();});
  const uid=crypto.randomUUID(), cookie=crypto.randomUUID();
  const bindings={WORLD63_OWNER_ROLLOUT:'owner-approved-v1',SOCIETY:'enabled',XILE_DB:auth,POP_SAFETY_AID_DB:db,
    WORLD63_POP_SAFETY_AID_ID:shiftScope.pilotId,WORLD63_POP_SAFETY_AID_EPOCH:shiftScope.epoch,
    WORLD63_POP_SAFETY_AID_UID:uid,WORLD63_POP_SAFETY_AID_ACTIVE:shiftScope.mode,
    WORLD63_POP_SAFETY_AID_SCENE:shiftScope.sceneVersion,WORLD63_POP_SAFETY_AID_RULE:agreementType};
  const base='https://isolated.invalid', url=new URL(base+'/open-world?pop-safety-aid=1');
  assert.equal(aidPage(url,bindings,uid),true);
  assert.equal(shiftBinding(bindings),null);
  assert.equal(shiftPage(url,bindings,uid),false);
  for(const key of Object.keys(bindings)) assert.equal(aidBinding({...bindings,[key]:undefined}),null,key);
  for(const alias of ['XILE_DB','POP_PILOT_DB','POP_SAFETY_PILOT_DB','POP_SAFETY_SHIFTS_DB'])
    assert.equal(aidBinding({...bindings,[alias]:db}),null);
  assert.equal(aidPage(url,bindings,crypto.randomUUID()),false);
  for(const suffix of ['&pop-safety-aid=1','&pop-safety-shifts=1','&plotId=district-1-3'])
    assert.equal(aidPage(new URL(url.href+suffix),bindings,uid),false);
  db.exec('CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT,mode TEXT)');
  await db.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').bind(shiftScope.pilotId,shiftScope.epoch,shiftScope.mode).run();
  const authorize=r=>r.headers.get('cookie')===cookie?uid:null;
  const gate=createProtectedAid({authorize},{multiSceneVersion:shiftScope.sceneVersion});
  const request=(body,h={},path=aidPath)=>new Request(base+path,{method:body?'POST':'GET',
    headers:{'X-Xile-Map-Mode':'national-63','Content-Type':'application/json',cookie,origin:base,...h},
    body:body?JSON.stringify(body):undefined});
  assert.equal((await createProtectedAid({authorize},{})(request(),bindings)).status,404);
  assert.equal((await createProtectedAid({},{})(request(),bindings)).status,404);
  assert.equal((await gate(request(null,{cookie:''}),bindings)).status,404);
  assert.equal((await gate(request(null,{},shiftPath),bindings)).status,404);
  assert.equal((await gate(request(null,{},aidPath+'?district=2'),bindings)).status,400);
  assert.equal((await gate(request(null,{'X-Xile-Map-Mode':'legacy'}),bindings)).status,403);
  const q={selection:'watch-1-1-0-0',action:'request-aid',requestId:crypto.randomUUID()};
  assert.equal((await gate(request(q,{origin:'https://other.invalid'}),bindings)).status,403);
  for (const changes of [{authority:true},{district:'YD-XL-02-D02'},{site:'district-1-3'},{actor:4801},
    {caseNumber:1},{status:'approved'},{limit:2},{action:'bootstrap-aid'},{action:'call-property'}])
    assert.equal((await gate(request({...q,...changes}),bindings)).status,400);
  const r=await gate(request(),bindings);
  assert.equal((await r.json()).pilot.ok,false);
  assert.equal(r.headers.get('cache-control'),'private, no-store');
  assert.equal((await db.prepare("SELECT count(*) AS n FROM sqlite_master WHERE type='table'").first()).n,1);
});
