// All inputs are service-only authenticated data. No browser write route or embedded official seed.
const rule='xile-next-referendum-equal-v1', keys=['registered','yes','no','invalid','blank'];
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const ident=s=>typeof s==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/.test(s);
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const checked=(condition,label)=>{if(!condition)throw new Error(label);};
function counts(c, cap=Number.MAX_SAFE_INTEGER) {
  const selected=keys.map(k=>c?.[k]);
  checked(selected.every(natural),'invalid count');
  const [registered,yes,no,invalid,blank]=selected;
  const valid=yes+no,cast=valid+invalid+blank;
  checked(natural(cast)&&cast<=registered&&registered<=cap,'ballots exceed roll');
  return {registered,yes,no,invalid,blank,valid,cast};
}
async function commitment(data) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(data)))),x=>x.toString(16).padStart(2,'0')).join('');
}
export function newClockTrustedTally(db, nowGameMs, authorizeReceipt, sealedTurnout=null) {
  checked(db&&typeof nowGameMs==='function'&&typeof authorizeReceipt==='function','trust boundary not configured');
  const now=async()=>{const n=await nowGameMs();checked(natural(n),'invalid authoritative clock');return n;};
  const event=id=>db.prepare('SELECT * FROM xile_new_referendum WHERE id=?').bind(id).first();
  async function freeze(cfg) {
    checked(cfg&&ident(cfg.id)&&hex(cfg.registry)&&hex(cfg.commitment),'invalid freeze key');
    const {startMs,endMs,chunks,npcRoll,playerRoll}=cfg;
    checked([startMs,endMs,chunks,npcRoll,playerRoll].every(natural)&&chunks>=1&&chunks<=10000&&npcRoll<=100000000&&playerRoll<=100000000&&startMs>=await now()&&endMs>startMs,'invalid future event or roll');
    await db.prepare('INSERT INTO xile_new_referendum(id,rule,registry,commitment,start_ms,end_ms,chunks,player_roll,npc_roll) VALUES (?,?,?,?,?,?,?,?,?)')
      .bind(cfg.id,rule,cfg.registry,cfg.commitment,startMs,endMs,chunks,playerRoll,npcRoll).run();
  }
  async function close(id) {
    checked(ident(id),'invalid event ID');
    const t=await now(), row=await event(id);
    checked(row&&t>=row.end_ms,'poll not yet closed');
    if(row.closed_by_ms===null) await db.prepare('UPDATE xile_new_referendum SET closed_by_ms=? WHERE id=? AND closed_by_ms IS NULL').bind(t,id).run();
  }
  async function ingest(envelope) {
    const v=await authorizeReceipt(envelope);
    checked(v&&ident(v.electionId)&&hex(v.registry)&&hex(v.commitment)&&hex(v.ballotRoot),'unverified receipt');
    checked(['player','political-npc'].includes(v.source)&&natural(v.part)&&(v.source!=='player'||v.part===0),'invalid source or part');
    const c=counts(v.counts,100000000), t=await now(), e=await event(v.electionId);
    checked(e&&e.closed_by_ms!==null&&e.closed_by_ms<=t&&e.registry===v.registry&&e.commitment===v.commitment,'wrong event or closed phase');
    checked(v.source==='player'?c.registered===e.player_roll:v.part<e.chunks&&c.registered<=e.npc_roll,'wrong roll');
    const d=await commitment([v.electionId,v.source,v.part,v.registry,v.commitment,v.ballotRoot,c.registered,c.yes,c.no,c.invalid,c.blank]);
    const out=await db.batch([
      db.prepare('INSERT INTO xile_new_referendum_progress VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT(election_id,source,part) DO NOTHING')
        .bind(v.electionId,v.source,v.part,d,t,c.registered,c.yes,c.no,c.invalid,c.blank),
      db.prepare('SELECT digest FROM xile_new_referendum_progress WHERE election_id=? AND source=? AND part=?').bind(v.electionId,v.source,v.part)
    ]);
    checked(out[1]?.results?.[0]?.digest===d,'conflicting second receipt');
    return {accepted:out[0].meta.changes===1,digest:d};
  }
  async function snapshot(id) {
    checked(ident(id),'invalid event ID');
    const pick=await event(id); if(!pick)return null;
    const t=await now(), published={id,rule,opens:pick.start_ms,closes:pick.end_ms,plannedNpcBlocks:pick.chunks};
    if(t<pick.start_ms) return {...published,phase:'scheduled',player:null,npc:null,combined:null,outcome:null};
    if(t<pick.end_ms||pick.closed_by_ms===null){
      const p=t<pick.end_ms?'open':'awaiting-close';
      const events=typeof sealedTurnout==='function'?await sealedTurnout(id,t):null;
      const turnout=events&&natural(events.player)&&natural(events.npc)&&events.player<=pick.player_roll&&events.npc<=pick.npc_roll
        ?{player:events.player,npc:events.npc}:null;
      return {...published,phase:p,turnout,player:null,npc:null,combined:null,outcome:null};
    }
    const data=(await db.prepare('SELECT source,COUNT(*) parts,SUM(registered) registered,SUM(yes) yes,SUM(no) no,SUM(invalid) invalid,SUM(blank) blank FROM xile_new_referendum_progress WHERE election_id=? GROUP BY source').bind(id).all()).results;
    const asGroup=source=>{const x=data.find(v=>v.source===source);return x?{parts:x.parts,...counts(x)}:null;};
    const player=asGroup('player'),npc=asGroup('political-npc');
    const postedNpcBlocks=npc?.parts??0,complete=Boolean(player&&npc&&postedNpcBlocks===pick.chunks);
    if((npc&&npc.registered>pick.npc_roll)||(complete&&npc.registered!==pick.npc_roll)) return {...published,phase:'discrepancy',postedNpcBlocks,player:null,npc:null,combined:null,outcome:null};
    if(!complete)return {...published,phase:'counting',postedNpcBlocks,player,npc,combined:null,outcome:null};
    const combined=counts(Object.fromEntries(keys.map(k=>[k,player[k]+npc[k]])));
    return {...published,phase:'complete-awaiting-certification',postedNpcBlocks,player,npc,combined,
      provisionalOutcome:combined.valid===0?null:combined.yes>combined.no?'pass':'does-not-pass',outcome:null};
  }
  return Object.freeze({freeze,close,ingest,snapshot});
}
