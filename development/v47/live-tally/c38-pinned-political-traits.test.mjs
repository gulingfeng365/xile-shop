import test from 'node:test';
import assert from 'node:assert/strict';
import {newC38PinnedTraitProvider} from './c38-pinned-political-traits.mjs';
import {npcV2ProfileDocumentHash as digest} from './npc-v2-frozen-profile-source.mjs';
const h=x=>x.repeat(64),j=JSON.stringify;
const here={identityRoot:h('a'),profileLogicDigest:h('b'),clockRevision:3,frozenWorldMs:2460000000000,population:25_000_003};
async function fixture({row=null,changed={},part=500}={}){
 const payload=j({format:'xile-c38-traits-overrides/1',part,rows:row?[row]:[]});
 const root=row?await digest(payload):null;
 const meta={format:'xile-c38-traits-policy/1',scope:'fictional-traits-only',...here,initializationKey:h('d'),
   overrideParts:Array(501).fill(null),...changed};
 meta.overrideParts[part]=root;
 const text=j(meta),pin={...here,...changed,scope:'fictional-npc-only',privateTraitsRoot:await digest(text)};
 const deps={readPolicyText:async()=>text,readOverridesText:async()=>payload};
 return {pin,deps,part,read:newC38PinnedTraitProvider(deps)};
}
test('new adult fictional cohorts have stable different priors and no invented party membership',async()=>{
 const a=await fixture(), b=await fixture({changed:{frozenWorldMs:here.frozenWorldMs+5000,clockRevision:4}});
 const x=await a.read(a),y=await b.read(b),one={ordinal:25_000_001,cid:'PN040000001'},two={ordinal:25_000_002,cid:'PN040000002'};
 assert.deepEqual(x.get(one),y.get(one));
 assert.equal(x.get(one).party.identificationBp,0);
 assert.notDeepEqual(x.get(one).values,x.get(two).values);
});
test('only pinned, visible and CID-bound sparse world traits modify baselines',async()=>{
 const a=await fixture({row:{ordinal:25_000_001,cid:'PN040000001',worldMs:here.frozenWorldMs-1,clockRevision:3,sourceRoot:h('f'),
  values:{danmeiAffinity:8000,creativeFreedom:7200,socialProgress:7100,pluralism:7250,heritageAttachment:4150},
  party:null,participationBp:9400}});
 const x=await a.read(a);
 assert.equal(x.get({ordinal:25_000_001,cid:'PN040000001'}).values.danmeiAffinity,8000);
 assert.throws(()=>x.get({ordinal:25_000_001,cid:'PN040000002'}),/identity-mismatch/);
 await assert.rejects(()=>a.read({...a,pin:{...a.pin,profileLogicDigest:h('e')}}),/invalid-trait-policy/);
 await assert.rejects(()=>newC38PinnedTraitProvider({...a.deps,readOverridesText:async()=>''})(a),/bad-document|untrusted-trait-data/);
});
test('an overlay from future or unapproved world revision is rejected',async()=>{
 const a=await fixture({row:{ordinal:25_000_001,cid:'PN040000001',worldMs:here.frozenWorldMs+1,clockRevision:4,
  sourceRoot:h('f'),values:null,party:null,participationBp:9600}});
 await assert.rejects(()=>a.read(a),/unverified-trait-overlay/);
});
