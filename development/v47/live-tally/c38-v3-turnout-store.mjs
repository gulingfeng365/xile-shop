
import {MAP_VERSION_V3,SCOPE_V3,PHYSICAL_V3,stationByIdV3} from './official-national-station-v3.mjs';
const H=/^[a-f0-9]{64}$/,ID=/^(?:c38-)?ref-[a-f0-9-]{36}$/;
const check=(x,e)=>{if(!x)throw Error('sealed-v3-store:'+e);};
const te=new TextEncoder();
const hex=x=>Array.from(new Uint8Array(x),v=>v.toString(16).padStart(2,'0')).join('');
const size=x=>te.encode(x).length;
function electionKey(k){check(ID.test(k?.electionId??'')&&H.test(k?.manifest)&&H.test(k?.planDigest),'contest key');return [k.electionId,k.manifest,k.planDigest];}
const header='SELECT roll_root,receipt_digest FROM xile_c38_v3_turnout_part WHERE election_id=? AND manifest=? AND plan_digest=? AND part=?';
export function createV3TurnoutBlockStore(db){
 check(db?.prepare&&db?.batch,'private binding');
 return {
 async commitPart(k){
  const a=electionKey(k);check(Number.isSafeInteger(k.part)&&k.part>=0&&k.part<2000&&H.test(k.rollRoot)&&Array.isArray(k.rows)&&k.rows.length<=PHYSICAL_V3,'part proof');
  const seen=new Set(),bins=new Map();
  for(const row of k.rows){
   const s=stationByIdV3(row.station,SCOPE_V3,MAP_VERSION_V3);
   check(s&&s.ordinal<PHYSICAL_V3&&!seen.has(s.ordinal)&&Number.isSafeInteger(row.registered)&&row.registered>0&&Array.isArray(row.frontier),'station receipt');
   seen.add(s.ordinal);
   const b=Math.floor(s.ordinal/16),cells=bins.get(b)??{};
   cells[row.station]=row;bins.set(b,cells);
  }
  const bits=[...bins].sort(([a],[b])=>a-b).map(([b,c])=>[b,JSON.stringify(Object.fromEntries(Object.entries(c).sort(([a],[b])=>a<b?-1:a>b?1:0)))]);
  const root=hex(await crypto.subtle.digest('SHA-256',te.encode(JSON.stringify([MAP_VERSION_V3,...a,k.part,k.rollRoot,bits]))));
  const previous=await db.prepare(header).bind(...a,k.part).first();
  if(previous){check(previous.receipt_digest===root&&previous.roll_root===k.rollRoot,'conflicting part replay');return {replayed:true};}
  const actions=[db.prepare('INSERT INTO xile_c38_v3_turnout_part VALUES(?,?,?,?,?,?)').bind(...a,k.part,k.rollRoot,root)];
  let chunk=[],n=2;
  const add=()=>{
   if(!chunk.length)return;
   actions.push(db.prepare(`INSERT INTO xile_c38_v3_turnout_block
     SELECT ?,?,?,?,json_extract(j.value,'$[0]'),json_extract(j.value,'$[1]') FROM json_each(?) j`).bind(...a,k.part,JSON.stringify(chunk)));
   chunk=[];n=2;
  };
  for(const bit of bits){
   const raw=size(JSON.stringify(bit))+1;check(raw<850000,'station block exceeds D1 field ceiling');
   if(n+raw>850000)add();n+=raw;chunk.push(bit);
  }
  add();
  try{const x=await db.batch(actions);check(x.every(v=>v.success),'atomic receipt write');}
  catch(error){const v=await db.prepare(header).bind(...a,k.part).first();if(v?.receipt_digest!==root||v?.roll_root!==k.rollRoot)throw error;}
  return {replayed:false};
 },
 async getStationThroughParts(k){
  const a=electionKey(k),s=stationByIdV3(k.station,SCOPE_V3,MAP_VERSION_V3);
  check(s&&s.ordinal<PHYSICAL_V3,'station requested outside physical map');
  // One indexed join over at most 2,000 part headers, not a worker call per part.
  const z=await db.prepare(`SELECT p.part,p.roll_root,json_extract(b.body,?) frontier FROM xile_c38_v3_turnout_part p
   LEFT JOIN xile_c38_v3_turnout_block b ON (b.election_id,b.manifest,b.plan_digest,b.part)=(p.election_id,p.manifest,p.plan_digest,p.part) AND b.block=?
   WHERE p.election_id=? AND p.manifest=? AND p.plan_digest=? ORDER BY p.part`).bind('$."'+k.station+'"',Math.floor(s.ordinal/16),...a).all();
  check(z.success&&Array.isArray(z.results),'station block read');
  return z.results.map(x=>({part:x.part,rollRoot:x.roll_root,frontier:x.frontier?JSON.parse(x.frontier):null}));
 }
 };
}
