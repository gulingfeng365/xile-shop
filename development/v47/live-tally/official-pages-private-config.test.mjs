import test from 'node:test';
import assert from 'node:assert/strict';
import {createNationalPagesConfig} from './official-pages-private-config.mjs';
const H=n=>Array.from({length:64},()=>n).join('');
const source={pins:{schema:'c38-census-1',total:25000000,officialVoting:false,liveState:false},read(){}};
const e='c38-ref-synthetic';
function fixture(){
 const called=[];
 const db={prepare(sql){assert.match(sql,/xile_ref_publication_seal/);return {all:async()=>({results:[{id:e}]})};}};
 const pins={publicPins:{owner:{officialId:'owner',publicKey:H('1')},
   signers:[{scope:'player',keyId:'player',publicKey:H('2')},{scope:'political-npc',keyId:'npc',publicKey:H('3')},{scope:'certifier',keyId:'cert',publicKey:H('4')}]},
  approvers:[{role:'simulation-curator',keyId:'sim',publicKey:H('5')},{role:'election-auditor',keyId:'audit',publicKey:H('6')}],
  stationPins:[],crosswalkPins:[{role:'directory',keyId:'dir',publicKey:H('7')},{role:'roll-witness',keyId:'roll',publicKey:H('8')}],
  uniquenessPublicKey:H('9')};
 const env={XILE_ELECTION_DB:db,XILE_DB:{prepare(){}},XILE_WORLD_DB:{prepare(){}},XILE_OWNER_UID:'owner',
  XILE_PLAYER_ROLL_HMAC_HEX:H('a'),XILE_NATIONAL_BUILD_DIGEST:H('b'),XILE_NATIONAL_PUBLIC_PINS:JSON.stringify(pins),
  XILE_C38_PUBLIC_RELEASE:'enabled',
  XILE_C38_EVIDENCE:{readPrivatePackage:m=>{called.push(['package',m]);return 'opaque';},
   readUniquenessCertificate:(id,m)=>{called.push(['audit',id,m]);return 'certificate';},readCrosswalkApproval(){},readCrosswalkProofs(){}}};
 return {env,called};
}
test('private runtime requires canonical stores, owner identity and live binding; guards public methods',async()=>{
 const init=createNationalPagesConfig(source),{env,called}=fixture();
 await assert.rejects(init({...env,XILE_C38_PUBLIC_RELEASE:'disabled'}),/bindings/);
 await assert.rejects(init({...env,XILE_OWNER_UID:'other'}),/pins/);
 await assert.rejects(init({...env,XILE_WORLD_DB:env.XILE_DB}),/bindings/);
 const r=await init(env);assert.equal(r.playerRollKey.extractable,false);
 assert.deepEqual(await r.readAdvertisedContestIds(),[e]);
 assert.equal(r.readPrivatePackage('garbage'),null);
 assert.equal(r.readUniquenessCertificate('other',H('f')),null);
 assert.equal(r.readPrivatePackage(H('f')),'opaque');
 assert.equal(r.readUniquenessCertificate(e,H('f')),'certificate');
 assert.deepEqual(called,[['package',H('f')],['audit',e,H('f')]]);
 assert.equal(await r.verifyPublishedTitle({id:e,manifestJson:'{}'}),null);
});
