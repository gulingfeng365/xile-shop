import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {territoryManifestRoot,territoryApprovalBytes,createChamberTerritoryDirectory,createChamberCidBridge} from './chamber-directory.mjs';
import {createChamberVerifier} from './chamber-roster-verifier.mjs';

const h=n=>n.toString(16).padStart(64,'0');
const keys=await Promise.all(['territory-registrar','election-auditor'].map(async (role,i)=>{
 const pair=await crypto.subtle.generateKey('Ed25519',false,['sign','verify']);
 return {role,keyId:'key-'+i,officialId:'official-'+i,publicKey:Buffer.from(await crypto.subtle.exportKey('raw',pair.publicKey)).toString('hex'),
  pair,notBeforeUtcMs:10,notAfterUtcMs:100,revokedAtUtcMs:null};
}));
const manifest={format:'xile-official-territory-directory/1',revision:'test-version-1',version:1,basisDigest:h(100),
 fromWorldMs:100,untilWorldMs:800,units:[
  {id:'testing-federal',tier:'federal',parentId:null},{id:'testing-state',tier:'state',parentId:'testing-federal'},
  {id:'testing-city',tier:'city',parentId:'testing-state'},{id:'testing-district',tier:'district',parentId:'testing-city'}]};
async function setup({skipSigner=false, corrupt=false}={}){
 const local=new DatabaseSync(':memory:');
 local.exec('PRAGMA foreign_keys=ON;');
 local.exec(readFileSync(new URL('./chamber-directory.sql',import.meta.url),'utf8'));
 const root=await territoryManifestRoot(manifest);
 local.prepare('INSERT INTO xile_official_territory_version VALUES (?,?,?,?)')
  .run(manifest.revision,manifest.version,root,JSON.stringify(manifest));
 for(const k of skipSigner?keys.slice(0,1):keys){
  const params={revision:manifest.revision,root,role:k.role,keyId:k.keyId,signedAtUtcMs:20};
  const signature=Buffer.from(await crypto.subtle.sign('Ed25519',k.pair.privateKey,
   territoryApprovalBytes(corrupt?{...params,root:h(777)}:params))).toString('hex');
  local.prepare('INSERT INTO xile_official_territory_approval VALUES (?,?,?,?,?)')
   .run(params.revision,params.role,params.keyId,params.signedAtUtcMs,signature);
 }
 let queryCount=0;
 const db={withSession(mode){assert.equal(mode,'first-primary');return this;},prepare(sql){
  assert.match(sql,/^SELECT /);queryCount++;
  return {bind(pin){return {first:async()=>local.prepare(sql).get(pin)};}};
 }};
 const make=(approvalKeys=keys)=>createChamberTerritoryDirectory({db,approvalKeys,readServerUtcMs:()=>55});
 const pin={revision:manifest.revision,expectedRoot:root,frozenWorldMs:200};
 return {local,root,make,pin,queries:()=>queryCount};
}
test('dual-signed exact version adapts four-tier geography without writes/defaults',async()=>{
 const f=await setup(), out=await f.make().read(f.pin);
 assert.equal(out.verifierDirectory.approved,true);
 assert.equal(out.verifierDirectory.frozenWorldMs,200);
 assert.equal(f.queries(),1);
 assert.deepEqual(out.readTerritory('district','testing-district').capacities,[50,20]);
 assert.deepEqual(out.readTerritory('city','testing-city').lineage.map(x=>x.tier),['federal','state','city']);
 assert.equal(out.readTerritory('state','testing-city'),null);
 assert.equal(out.readTerritory('city','sample-city'),null);
});
test('missing or invalid approval cannot become approved geography; signatures are role-bound',async()=>{
 const incomplete=await setup({skipSigner:true});
 await assert.rejects(incomplete.make().read(incomplete.pin),/missing-territory-approvals/);
 const f=await setup({corrupt:true});
 await assert.rejects(f.make().read(f.pin),/unverified-territory-approval/);
 const good=await setup();
 await assert.rejects(good.make(keys.map(x=>({...x,officialId:'same-official'}))).read(good.pin),/unverified-territory-approval/);
 await assert.rejects(good.make(keys.map(x=>({...x,revokedAtUtcMs:20}))).read(good.pin),/unverified-territory-approval/);
});
test('rejects expired, wrong-revision, wrong-root and duplicate scope records',async()=>{
 const f=await setup(), d=f.make();
 await assert.rejects(d.read({...f.pin,frozenWorldMs:800}),/manifest-mismatch/);
 await assert.rejects(d.read({...f.pin,expectedRoot:h(3)}),/version-unavailable/);
 await assert.rejects(d.read({...f.pin,revision:'old-version'}),/version-unavailable/);
 assert.throws(()=>f.local.exec("UPDATE xile_official_territory_version SET manifest_json='{}';"),/immutable/);
 assert.throws(()=>f.local.exec("INSERT OR REPLACE INTO xile_official_territory_approval SELECT * FROM xile_official_territory_approval;"),/immutable/);
 await assert.rejects(territoryManifestRoot({...manifest,units:[...manifest.units,manifest.units[0]]}),/duplicate/);
 const mock={...manifest,units:manifest.units.map(x=>x.tier==='district'?{...x,parentId:'testing-federal'}:x)};
 await assert.rejects(territoryManifestRoot(mock),/parent-chain/);
});
function setupBridge(){
 const pin={revision:'roster-v1',directoryRevision:manifest.revision,frozenWorldMs:200,periodId:'test-period',
  rosterRoot:h(30),npcIdentityRoot:h(31),playerIdentityRoot:h(32)};
 const npc='PN000000003', player='local-character-1', account='local-account-1';
 const fields={alive:true,registered:true,homeUnitId:'testing-district',bornWorldMs:-630720000000,
   voteTiers:['federal','state','city','district'],candidateTiers:['city']};
 const roster=[
  {cid:npc,source:'npc',principalId:npc,npcTier:'political',...fields},
  {cid:player,source:'player',principalId:account,...fields},
 ];
 const p=[{cid:player,source:'player',uid:account,activeAtFreeze:true,secret:'not returned'}];
 const q=[{cid:npc,source:'npc',npcTier:'political',activeAtFreeze:true}];
 const read=(rows,mutable)=>async ({cids,expectedRoot,...lock})=>({...lock,verified:true,frozen:true,root:expectedRoot,
  rows:rows.filter(x=>cids.includes(x.cid)),...mutable});
 const o={},x={},y={};
 const readRoster=createChamberCidBridge({pin,readApprovedRoster:read(roster,o),readPlayerIdentities:read(p,x),readNpcIdentities:read(q,y)});
 const req={cids:[npc,player,'missing-no-fallback'],revision:pin.revision,directoryRevision:pin.directoryRevision,
  frozenWorldMs:pin.frozenWorldMs,periodId:pin.periodId};
 return {readRoster,req,roster,p,q,o,x,y,npc,player,account};
}
test('CID bridge sends only verified private rows to real existing verifier, no guessed identity',async()=>{
 const f=await setupBridge(), t=await setup(), d=await t.make().read(t.pin);
 const raw=await f.readRoster(f.req);
 assert.equal(raw.rows.length,2);
 assert.equal(raw.rows.find(x=>x.cid===f.player).principalId,f.account);
 assert.doesNotMatch(JSON.stringify(raw),/not returned|secret/);
 const verifier=createChamberVerifier({directory:d.verifierDirectory,
  levels:[{seats:500,reserved:150},{seats:250,reserved:100},{seats:150,reserved:50},{seats:50,reserved:20}],
  contest:{id:'c',tier:'city',scopeId:'testing-city',directoryRevision:f.req.directoryRevision,rosterRevision:f.req.revision,
   ruleVersion:'law',periodId:f.req.periodId,frozenWorldMs:200,nominationOpensWorldMs:201,nominationClosesWorldMs:250,
   pollsOpenWorldMs:300,pollsCloseWorldMs:400,termStartsWorldMs:500,termEndsWorldMs:600,seats:150,reserved:50},
  franchise:{ruleVersion:'law',minAgeYears:18,offsetMinutes:480,leapDay:'march-1'},
  readRoster:f.readRoster,readHistory:()=>{throw Error('not used');},readWorldMs:()=>205});
 const a=await verifier.selectEligible(f.req.cids);
 assert.deepEqual(a.map(x=>[x.cid,x.eligible]),[[f.npc,true],[f.player,true],['missing-no-fallback',false]]);
});
test('CID bridge rejects swapped provenance, inactive roster, and guessed aliases',async()=>{
 for(const mutate of [
   f=>{f.p[0].uid=f.player;}, f=>{f.p[0].activeAtFreeze=false;},f=>{f.p.pop();},
   f=>{f.q[0].npcTier='background';},f=>{f.x.root=h(99);},f=>{f.y.frozenWorldMs=201;},
   f=>{f.roster[1].principalId=f.player;},f=>{f.roster[1].principalId=f.npc;},
   f=>{f.o.frozen=false;},f=>{f.roster.push({...f.roster[0]});},
 ]){
  const f=setupBridge();mutate(f);
  await assert.rejects(f.readRoster(f.req),/chamber-directory:/);
 }
});
test('many targeted batches do not call an identity fallback for unknown or guest IDs',async()=>{
 const f=setupBridge();
 const unknown=Array.from({length:512},(_,i)=>'not-registered-'+i);
 const r=await f.readRoster({...f.req,cids:unknown});
 assert.equal(r.rows.length,0);
 await assert.rejects(f.readRoster({...f.req,cids:[...unknown,'overflow']}),/exact-roster-request-required/);
 await assert.rejects(f.readRoster({...f.req,cids:[f.player,f.player]}),/exact-roster-request-required/);
 await assert.rejects(f.readRoster({...f.req,revision:'unapproved'}),/exact-roster-request-required/);
});
test('512 verified identities require one bounded batch per independent source',async()=>{
 const f=setupBridge();
 const pin={...f.req,rosterRoot:h(70),npcIdentityRoot:h(71),playerIdentityRoot:h(72)};
 const cids=Array.from({length:512},(_,i)=>i%2===0?'character-'+i:'PN'+String(i).padStart(9,'0'));
 const records=cids.map((cid,i)=>({...f.roster[i%2?0:1],cid,principalId:i%2?cid:'uid-'+i}));
 const visits={roster:0,player:0,npc:0};
 const bridge=createChamberCidBridge({
  pin,
  readApprovedRoster:async ({cids,expectedRoot,...context})=>{
   visits.roster++;assert.equal(cids.length,512);
   return {...context,verified:true,frozen:true,root:expectedRoot,rows:records};
  },
  readPlayerIdentities:async ({cids,expectedRoot,...context})=>{
   visits.player++;assert.equal(cids.length,256);
   return {...context,verified:true,root:expectedRoot,rows:cids.map(cid=>({cid,uid:cid.replace('character-','uid-'),
    source:'player',activeAtFreeze:true}))};
  },
  readNpcIdentities:async ({cids,expectedRoot,...context})=>{
   visits.npc++;assert.equal(cids.length,256);
   return {...context,verified:true,root:expectedRoot,rows:cids.map(cid=>({cid,source:'npc',npcTier:'political',activeAtFreeze:true}))};
  }
 });
 assert.equal((await bridge({...f.req,cids})).rows.length,512);
 assert.deepEqual(visits,{roster:1,player:1,npc:1});
});
