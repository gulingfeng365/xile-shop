// Only private station aggregate checkpoints and digest-addressed manifests.
// Does not store CIDs, voter rows, player identities or signing material.
const H=/^[a-f0-9]{64}$/,I=/^c38-ref-[0-9a-f-]{36}$/,format='xile-frozen-c38-station-partitions/2';
const is=(x,r)=>typeof x==='string'&&r.test(x);
const n=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const enc=new TextEncoder();
const req=(x,e)=>{if(!x)throw Error('station-private-store:'+e);};
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const key=k=>{
 req(k&&is(k.id,I)&&is(k.planDigest,H)&&is(k.crosswalkRoot,H)&&n(k.part,0,1999),'invalid-key');
 return [k.id,k.planDigest,k.crosswalkRoot,k.part];
};
const col='part,digest,body';
const ck='xile_ref_station_v2_projection',mat='xile_ref_station_v2_artifact';
const fields='election_id,plan_digest,crosswalk_root,part';
const where='election_id=? AND plan_digest=? AND crosswalk_root=?';
const bodyFor=(s,k)=>{
 req(s?.part===k.part&&s.crosswalkRoot===k.crosswalkRoot&&is(s.npcManifest,H)&&is(s.memberRoot,H)&&s.mappingVersion==='xile-national-station-policy-v2'&&
  Object.keys(s).length===6&&s.packed&&Object.keys(s.packed).length===3&&typeof s.packed.payload==='string'&&typeof s.packed.format==='string'&&s.packed.mode==='registered','unapproved-checkpoint-shape');
 return JSON.stringify(s);
};
async function unpack(r,k){
 if(!r)return null;
 req(r.part===k.part&&is(r.digest,H)&&typeof r.body==='string'&&await sha(r.body)===r.digest,'checkpoint-digest');
 const q=JSON.parse(r.body);req(bodyFor(q,k)===r.body,'checkpoint-shape');return q;
}
function checkArtifact(s){
 req(typeof s==='string'&&enc.encode(s).length<=2_000_000,'invalid-artifact-size');
 const x=JSON.parse(s);
 req(Array.isArray(x)?x.length===5&&x[0]===format&&x[1]==='page'&&is(x[2],H)&&n(x[3],0,1999)&&Array.isArray(x[4]):
   x?.format===format&&x.mappingVersion==='xile-national-station-policy-v2'&&is(x.crosswalkRoot,H)&&Array.isArray(x.stationIds)&&x.stationIds.length===1024&&
   (Array.isArray(x.rows)!==Array.isArray(x.pages)),'invalid-artifact-format');
}
export function createPrivateFutureStationStore(db){
 req(typeof db?.prepare==='function','private-d1-binding-required');
 const session=()=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
 const q=(s,...p)=>session().prepare(s).bind(...p);
 return Object.freeze({
  async getCheckpoint(k){
   return unpack(await q(`SELECT ${col} FROM ${ck} WHERE ${where} AND part=?`,...key(k)).first(),k);
  },
  async listCheckpoints(k,nRows){
   req(n(nRows,1,16),'bad-checkpoint-page');
   const args=key(k);
   const z=await q(`SELECT ${col} FROM ${ck} WHERE ${where} AND part>=? AND part<? ORDER BY part`,...args,k.part+nRows).all();
   req(z?.success===true&&Array.isArray(z.results),'checkpoint-read-failed');
   return Promise.all(z.results.map(r=>unpack(r,{...k,part:r.part})));
  },
  async putCheckpoint(k,x){
   const args=key(k),body=bodyFor(x,k),digest=await sha(body);
   const r=await q(`INSERT INTO ${ck}(${fields},digest,body) VALUES(?,?,?,?,?,?) ON CONFLICT DO NOTHING`,...args,digest,body).run();
   req(r?.success===true,'checkpoint-write-failed');
   const fresh=await q(`SELECT digest,body FROM ${ck} WHERE ${where} AND part=?`,...args).first();
   req(fresh?.digest===digest&&fresh.body===body,'immutable-checkpoint-collision');
  },
  async getArtifact(root){
   req(is(root,H),'invalid-artifact-root');const r=await q(`SELECT body FROM ${mat} WHERE digest=?`,root).first();
   if(!r)return null;
   req(await sha(r.body)===root,'artifact-digest');checkArtifact(r.body);return r.body;
  },
  async putArtifact(root,body){
   checkArtifact(body);req(is(root,H)&&await sha(body)===root,'invalid-artifact-root');
   const r=await q(`INSERT INTO ${mat}(digest,body) VALUES(?,?) ON CONFLICT DO NOTHING`,root,body).run();
   req(r?.success===true&&(await q(`SELECT body FROM ${mat} WHERE digest=?`,root).first())?.body===body,'immutable-artifact-collision');
  }
 });
}
