
const pattern=/^[a-f0-9]{64}$/;
const atom=/^[A-Za-z0-9._:-]{1,160}$/;
const need=(x,m)=>{if(!x)throw Error('arrival-store:'+m);};
const toHex=x=>Array.from(new Uint8Array(x),b=>b.toString(16).padStart(2,'0')).join('');
const kb=new TextEncoder();
function tuple(k){
 need(typeof k?.id==='string'&&atom.test(k.id)&&pattern.test(k.planDigest)&&pattern.test(k.crosswalkRoot)&&Number.isInteger(k.part)&&k.part>=0&&k.part<2000,'key');
 return [k.id,k.planDigest,k.crosswalkRoot,k.part];
}
export function createPrivateArrivalD1(db){
 need(db?.prepare&&db?.batch,'private-database-required');
 const header='SELECT evidence_digest FROM xile_private_arrival_part WHERE election_id=? AND plan_root=? AND crosswalk_root=? AND part=?';
 const prior=(k)=>db.prepare(header).bind(...tuple(k)).first();
 return {
   async has(k){return !!await prior(k);},
   async put(k,entry){
    const a=tuple(k);need(entry?.id===k.id&&entry.part===k.part&&entry.clock==='wall'&&Number.isInteger(entry.total)&&entry.total>=0&&entry.total<=50000&&Array.isArray(entry.rows)&&entry.rows.length<=1024,'checkpoint');
    const normalized={...entry,rows:[...entry.rows].sort((x,y)=>x.station<y.station?-1:x.station>y.station?1:0)};
    const digest=toHex(await crypto.subtle.digest('SHA-256',kb.encode(JSON.stringify(normalized))));
    const seen=await prior(k);
    if(seen){need(seen.evidence_digest===digest,'checkpoint-conflict');return;}
    const batch=[db.prepare("INSERT INTO xile_private_arrival_part VALUES(?,?,?,?,'wall',?,?)").bind(...a,entry.total,digest)];
    let chunk=[],size=0;
    const push=()=>{
     if(!chunk.length)return;
     batch.push(db.prepare(`INSERT INTO xile_private_arrival_station
      SELECT ?,?,?,?,json_extract(j.value,'$.station'),j.value FROM json_each(?) j`).bind(...a,JSON.stringify(chunk)));
     chunk=[];size=0;
    };
    for(const row of normalized.rows){
     need(atom.test(row?.station??''),'station');
     const n=kb.encode(JSON.stringify(row)).length;
     need(n<900000,'one station frontier too large');
     if(size+n+2>=900000)push();
     chunk.push(row);size+=n+2;
    }
    push();
    try{const receipts=await db.batch(batch);need(receipts.every(r=>r.success),'write-aborted');}
    catch(e){const recovered=await prior(k);if(recovered?.evidence_digest!==digest)throw e;}
   },
   async readStation(k,station){
    need(atom.test(station),'station');
    const x=await db.prepare(`SELECT h.election_id id,h.part,h.clock,r.frontier row_json FROM xile_private_arrival_part h
      LEFT JOIN xile_private_arrival_station r ON (r.election_id,r.plan_root,r.crosswalk_root,r.part)=(h.election_id,h.plan_root,h.crosswalk_root,h.part) AND r.station=?
      WHERE h.election_id=? AND h.plan_root=? AND h.crosswalk_root=? AND h.part=?`).bind(station,...tuple(k)).first();
    return x?{id:x.id,part:x.part,clock:x.clock,row:x.row_json?JSON.parse(x.row_json):null}:null;
   }
 };
}
