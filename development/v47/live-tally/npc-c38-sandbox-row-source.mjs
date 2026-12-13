// Isolated bridge only. C38's static signed census is not a live or approved voting roll.
import {ISSUE_AXES} from './npc-political-profile.mjs';
const FORMAT='xile-c38-sandbox-baseline/1';
const C38_IDENTITY_ROOT='4b2543b9ca21a0f1e83b4f0858cf6262a846521655faf325cd5a91aa592a0274';
const ROOT=/^[a-f0-9]{64}$/;
const CID=/^PN[0-9]{9}$/;
const check=(ok,n)=>{if(!ok)throw Error('c38-sandbox:'+n);};
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const int=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
const proof=x=>typeof x==='string'&&ROOT.test(x);
const bp=x=>{check(typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1,'invalid-signed-baseline');return Math.round(x*10000);};
const band=x=>{check(int(x,0,100_000_000),'invalid-income-amount');return x<2500?0:x<4500?1:x<7000?2:x<10000?3:4;};
export async function createC38SandboxRowSource({source,mode,fictionalTraitRoot,fixtureTraits}={}){
 const p=source?.pins;
 check(mode==='isolated-preview-only'&&p?.purpose==='signed-fictional-census-baseline-only'
  &&p.officialVoting===false&&p.liveState===false&&p.total===25_000_000&&proof(p.manifestDigest)
  &&proof(p.adapterSha256)&&proof(fictionalTraitRoot)&&typeof fixtureTraits==='function','synthetic-baseline-only');
 const snapshotRoot=await hash([FORMAT,p.manifestDigest,p.adapterSha256,C38_IDENTITY_ROOT,fictionalTraitRoot]);
 return Object.freeze({scope:'isolated-preview-only',snapshotRoot,identityRoot:C38_IDENTITY_ROOT,population:p.total,
   async readVerifiedShard({pin,first,count,part}){
    check(pin?.scope==='fictional-npc-only'&&pin.snapshotRoot===snapshotRoot&&pin.identityRoot===C38_IDENTITY_ROOT
      &&int(first,1,p.total)&&int(count,1,50000)&&int(part,0,499)&&first===part*50000+1&&first+count-1<=p.total,'wrong-synthetic-shard');
    const rows=[];
    for(const npc of source.range(first,count,pin.frozenWorldMs)){
      const x=npc.profile,cid=x?.cid;
      check(CID.test(cid??'')&&npc.uid===cid&&npc.ordinal===first+rows.length&&npc.worldMs===pin.frozenWorldMs
       &&x.censusTier==='political'&&typeof x.adult==='boolean'&&typeof x.aliveInBaseline==='boolean','invalid-signed-npc');
      const adult=x.adult&&x.aliveInBaseline;
      let profile;
      if(adult){
        const ext=fixtureTraits(cid);
        check(ext?.scope==='synthetic-fixture-traits'&&ext.root===fictionalTraitRoot&&ext.party?.scope==='fictional-party'
          &&ISSUE_AXES.every(a=>int(ext.party.affinity?.[a],-10000,10000))&&ext.values?.scope==='fictional-values'
          &&int(ext.participationBp,0,10000),'unapproved-test-traits');
        profile=Object.freeze({scope:'fictional-npc-only',identityRoot:C38_IDENTITY_ROOT,snapshotRoot,cid,
          occupation:x.occupation,incomeBand:band(x.incomeBaseline),educationLevel:x.educationLevel,age:x.age,
          trustBp:bp(x.trustBaseline),serviceBp:bp(x.publicServiceBaseline),participationBp:ext.participationBp,
          party:ext.party,values:ext.values});
      }
      rows.push(Object.freeze({ordinal:npc.ordinal,cid,district:x.district,eligible:adult,profile}));
    }
    check(rows.length===count,'incomplete-synthetic-shard');
    return Object.freeze({verified:true,syntheticOnly:true,snapshotRoot,identityRoot:C38_IDENTITY_ROOT,
      frozenWorldMs:pin.frozenWorldMs,rows:Object.freeze(rows)});
   }
 });
}
