// Internal protected server witness only. Never expose raw C38 records.
export async function verifyC38ShardInPreview(source){
 const worldMs=1798271819092, processed=50000, tally=[0,0,0,0,0,0,0,0];
 const bytes=new TextEncoder(),pages=[];
 let pending=[],n=0,eligible=0;
 const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes.encode(JSON.stringify(x)))),v=>v.toString(16).padStart(2,'0')).join('');
 for(const x of source.range(1,processed,worldMs)){
  const p=x.profile;
  if(x.ordinal!==++n||x.worldMs!==worldMs||p.cid!==x.uid||!Number.isInteger(p.district)||p.district<0||p.district>=8)throw Error('invalid-C38-shard-fixture');
  if(p.adult&&p.aliveInBaseline){eligible++;tally[p.district]++;}
  pending.push([x.ordinal,p.cid,p.age,p.district,p.station,p.adult,p.aliveInBaseline]);
  if(pending.length===500){pages.push(await sha(pending));pending=[];}
 }
 if(n!==processed||pending.length||pages.length!==100||tally.reduce((a,b)=>a+b,0)!==eligible)throw Error('incomplete-C38-shard-fixture');
 return {scope:'signed-fictional-census-baseline-only',processed,eligibleByBaseline:eligible,worldMs,evidenceHash:await sha(pages)};
}
