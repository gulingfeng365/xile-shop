// Isolated privileged writer creates the Ed25519 attestation. A public request
// verifies two frozen-plan signatures and one tally snapshot, not one per voter.
import {newOfficialStationProgress} from './official-station-progress.mjs';
const hex=/^[a-f0-9]{64}$/, sig=/^[a-f0-9]{128}$/,id=/^[A-Za-z0-9_-]{1,64}$/;
const encoder=new TextEncoder();
const raw=s=>Uint8Array.from(s.match(/../g),h=>parseInt(h,16));
const h=x=>Array.from(new Uint8Array(x),v=>v.toString(16).padStart(2,'0')).join('');
const digest=async payload=>h(await crypto.subtle.digest('SHA-256',encoder.encode(payload)));
const roles=['directory','roll-witness','tally-auditor'];
export function stationStoreMessage({kind,role,keyId,electionId,planRoot,serial,payloadRoot}){
 return encoder.encode(JSON.stringify(['xile-official-stations/1',kind,role,keyId,electionId,planRoot,serial,payloadRoot]));
}
const planQuery=`SELECT p.*,e.registry,e.commitment,e.end_ms
 FROM xile_ref_station_plan p JOIN xile_new_referendum e ON e.id=p.election_id
 JOIN xile_ref_publication_seal s ON s.election_id=e.id
 LEFT JOIN xile_ref_publication_revoked r ON r.election_id=e.id
 LEFT JOIN xile_ref_npc_v2_authority_revoked vr ON vr.contest_id=e.id
 WHERE p.election_id=? AND r.election_id IS NULL AND vr.contest_id IS NULL`;
const stateQuery=`SELECT p.* FROM xile_ref_station_publication p
 JOIN xile_new_referendum e ON e.id=p.election_id
 LEFT JOIN xile_ref_publication_revoked r ON r.election_id=e.id
 LEFT JOIN xile_ref_npc_v2_authority_revoked vr ON vr.contest_id=e.id
 WHERE p.election_id=? AND p.plan_root=? AND e.closed_by_ms=? AND r.election_id IS NULL AND vr.contest_id IS NULL`;
export function createVerifiedStationReaders({db,pins}={}){
 if(typeof db?.prepare!=='function'||!Array.isArray(pins)||pins.length<3||pins.length>30)throw Error('station-store:unconfigured');
 const keys=new Map(),publicKeys=new Set();
 for(const pin of pins){
  if(typeof pin.keyId!=='string'||!id.test(pin.keyId)||!roles.includes(pin.role)||typeof pin.publicKey!=='string'
     ||!hex.test(pin.publicKey)||keys.has(pin.keyId)||publicKeys.has(pin.publicKey))throw Error('station-store:invalid-pins');
  const key=crypto.subtle.importKey('raw',raw(pin.publicKey),'Ed25519',false,['verify']);
  key.catch(()=>{});
  publicKeys.add(pin.publicKey);keys.set(pin.keyId,{role:pin.role,key});
 }
 if([...new Set([...keys.values()].map(k=>k.role))].length!==3)throw Error('station-store:missing-role');
 const primary=()=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
 async function verify(args,signature){
  const pin=keys.get(args.keyId);
  return pin?.role===args.role&&typeof signature==='string'&&sig.test(signature)
     &&await crypto.subtle.verify('Ed25519',await pin.key,raw(signature),stationStoreMessage(args));
 }
 return {
  async readVerifiedPlan(electionId){
   const row=await primary().prepare(planQuery).bind(electionId).first();
   if(!row)return null;
   const {plan_root:planRoot,payload}=row;
   if(row.election_id!==electionId||typeof payload!=='string'||payload.length>2097152||!hex.test(planRoot)
     ||await digest(payload)!==planRoot)return null;
   const content={kind:'freeze',electionId,planRoot,serial:0,payloadRoot:planRoot};
   const signatures=await Promise.all([
    verify({...content,role:'directory',keyId:row.directory_key},row.directory_signature),
    verify({...content,role:'roll-witness',keyId:row.witness_key},row.witness_signature)]);
   if(!signatures.every(Boolean))return null;
   const p=JSON.parse(payload);
   if(p.electionId!==electionId||p.registry!==row.registry||p.commitment!==row.commitment||p.closesAt!==row.end_ms)return null;
   return {verified:true,scope:'official-frozen-stations',electionId,planRoot,registry:p.registry,commitment:p.commitment,
    closesAt:p.closesAt,stations:p.stations,disclosureMin:p.disclosureMin};
  },
  async readCertifiedStationReports(context){
   const row=await primary().prepare(stateQuery).bind(context.id,context.planRoot,context.closedAt).first();
   if(!row)return [];
   if(row.election_id!==context.id||row.plan_root!==context.planRoot||!Number.isSafeInteger(row.serial)||row.serial<1
       ||typeof row.payload!=='string'||row.payload.length>4194304)throw Error('station-store:invalid-checkpoint');
   const payloadRoot=await digest(row.payload);
   if(!await verify({kind:'counted',role:'tally-auditor',keyId:row.key_id,electionId:context.id,
    planRoot:context.planRoot,serial:row.serial,payloadRoot},row.signature))throw Error('station-store:invalid-witness');
   const p=JSON.parse(row.payload);
   if(p.closedAt!==context.closedAt||p.registry!==context.registry||p.commitment!==context.commitment
      ||p.serial!==row.serial||!Array.isArray(p.reports)||p.reports.length>5000)throw Error('station-store:stale-checkpoint');
   return p.reports.map(v=>({...v,verified:true,reconciled:true,id:context.id,registry:context.registry,
    commitment:context.commitment,planRoot:context.planRoot}));
  }
 };
}
export const createOfficialStationStore=options=>newOfficialStationProgress(createVerifiedStationReaders(options));
