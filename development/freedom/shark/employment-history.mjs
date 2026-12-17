// Private, bounded read model. The Worker resolves the actor from the
// account session. These are actual receipts, not inferred from a current job.
const KINDS=['job.started','work.paid','job.left'];
const LIMIT=8;
const integer=n=>Number.isSafeInteger(n)&&n>=0;
function entry(e,actor){
 if(e?.actor!==actor||!KINDS.includes(e.kind)||!integer(e.worldMs)||e.worldMs>8640000000000000)return;
 const d=e.data;
 if(!integer(d?.firm)||!integer(d.role))return;
 const out={kind:e.kind,worldMs:e.worldMs,firm:d.firm,role:d.role};
 if(e.kind==='work.paid'){
  if(!integer(d.amountMinor)||!d.amountMinor)return;
  return {...out,amountMinor:d.amountMinor,settlement:d.settlement==='early'?'early':'full'};
 }
 if(e.kind==='job.left'&&integer(d.finalWageMinor)&&d.finalWageMinor>0&&['early','full'].includes(d.settlement))
  return {...out,amountMinor:d.finalWageMinor,settlement:d.settlement};
 return out;
}

export async function readEmploymentHistory(db,state,actor){
 if(typeof actor!=='string'||!actor)return [];
 const relay=state?.worldEventRelay,hot=relay?.events??[],out=[];
 for(let i=hot.length-1;i>=0&&out.length<LIMIT;i--){
  const row=entry(hot[i],actor);
  if(row)out.push(row);
 }
 const cutoff=relay?.archivedThrough??0;
 if(out.length<LIMIT&&integer(cutoff)&&cutoff>0){
  // A concurrent archive can move more events, but only read the prefix
  // belonging to this exact in-memory snapshot, so no event can appear twice.
  const {results}=await db.prepare(`SELECT sequence,body FROM freedom_event_archive
    WHERE actor=? AND sequence<=? AND json_extract(body,'$.kind') IN ('job.started','work.paid','job.left')
    ORDER BY sequence DESC LIMIT ?`).bind(actor,cutoff,LIMIT-out.length).all();
  for(const raw of results){
   const e=JSON.parse(raw.body);
   if(e.sequence!==raw.sequence||raw.sequence>cutoff)continue;
   const row=entry(e,actor);
   if(row)out.push(row);
  }
 }
 return out;
}
