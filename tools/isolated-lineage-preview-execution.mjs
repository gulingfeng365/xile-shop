// Joint original preview → original role/lease SQL, strictly synthetic.
// Nothing in the site/Worker imports this module. A preview is not a permit.
import {isDeepStrictEqual} from 'node:util';
import {authorizeWorld63} from '../development/society/world63-auth-entry.mjs';
import {makeIsolatedHumanLifeBoundary} from './lineage/world63-human-life-boundary-isolated.mjs';
import {makeIsolatedSharedLifePreview} from './lineage/world63-shared-life-preview-isolated.mjs';
import {resolveNativeLineageRole} from './isolated-lineage-native-role-read.mjs';
import {createIsolatedLineageHomeFixture} from './isolated-lineage-home-transaction.mjs';

const hs='isolated-human-life-preview-v1',ss='isolated-shared-life-preview-v1';
const letsRun='isolated-own-lineage-joined-v1',origin='http://127.0.0.1';
const blocked=(status,code)=>Response.json({code},{status,headers:{'Cache-Control':'private, no-store'}});
const id=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/.test(s);
const views=`CREATE TABLE human_join_clock(singleton INTEGER PRIMARY KEY CHECK(singleton=1),world_ms INTEGER NOT NULL);
 CREATE TABLE shared_canonical_role(world,epoch,cid,owner,kind,generation,PRIMARY KEY(world,epoch,cid));
 CREATE TABLE shared_terminal_read(event PRIMARY KEY,world,epoch,cid,owner,generation,receipt,committed);
 CREATE TABLE human_world_read(world,epoch,version,PRIMARY KEY(world,epoch));
 CREATE TABLE human_terminal_read(event PRIMARY KEY,world,epoch,owner,cid,generation,world_ms,receipt,type,committed,state);
 CREATE TABLE human_consent_read(intent PRIMARY KEY,event,world,epoch,owner,from_cid,generation,next_cid,method,receipt,confirmed,active,expires);
 CREATE UNIQUE INDEX one_current_consent ON human_consent_read(world,epoch,owner,event) WHERE active=1;
 CREATE TABLE human_avatar_read(cid PRIMARY KEY,world,epoch,kind,owner,controller,custody,state,opt_in,
   reservation_event,reservation_uid,reservation_receipt,revision,until,from_cid,generation);`;
const witness=`SELECT 1 FROM shared_canonical_role r JOIN shared_terminal_read s
 ON s.world=r.world AND s.epoch=r.epoch AND s.cid=r.cid AND s.owner=r.owner AND s.generation=r.generation
 JOIN human_terminal_read t ON t.event=s.event AND t.world=r.world AND t.epoch=r.epoch
 AND t.cid=r.cid AND t.owner=r.owner AND t.generation=r.generation AND t.receipt=s.receipt
 JOIN human_consent_read c ON c.event=t.event AND c.world=r.world AND c.epoch=r.epoch AND c.owner=r.owner
 AND c.from_cid=r.cid AND c.generation=r.generation
 JOIN human_avatar_read a ON a.cid=c.next_cid AND a.world=r.world AND a.epoch=r.epoch
 AND a.owner=r.owner AND a.reservation_event=t.event AND a.reservation_uid=r.owner
 AND a.from_cid=r.cid AND a.generation=r.generation
 JOIN human_world_read w ON w.world=r.world AND w.epoch=r.epoch
 WHERE r.world=? AND r.epoch=? AND r.cid=? AND r.owner=? AND r.generation=? AND r.kind='human'
 AND w.version=? AND s.event=? AND s.committed=1 AND t.receipt=? AND t.type='life.ended'
 AND t.committed=1 AND t.state='confirmed-death' AND t.world_ms<=?
 AND c.intent=? AND c.receipt=? AND c.method=? AND c.confirmed=1 AND c.active=1
 AND a.cid=? AND a.reservation_receipt=? AND a.revision=? AND a.state='available'
 AND a.kind='own' AND a.controller IS NULL AND a.custody='owned'
 AND min(a.until,c.expires)=?
 AND min(a.until,c.expires)>(SELECT world_ms FROM human_join_clock WHERE singleton=1)`;

export function makeIsolatedJoinedLineage({mode,initial}={}){
 const requestEvidence=new WeakMap();
 const f=createIsolatedLineageHomeFixture(initial,{joinPreview:({request,uid,input,world,epoch,version,p,now})=>{
  const token=requestEvidence.get(request),b=token?.basis;
  if(!b||token.ownerId!==uid||b.worldId!==world||b.epochId!==epoch?.request_id||b.worldVersion!==version||
     b.fromCid!==p?.cid||b.fromGeneration!==p.generation||b.terminalEvent!==input.event||
     b.nextCid!==input.nextCid||!Number.isSafeInteger(b.validUntil)||b.validUntil<=now)return null;
  return {sql:witness,args:[world,b.epochId,p.cid,uid,p.generation,version,input.event,b.terminalReceipt,now,
   token.intent,b.consentReceipt,token.method,input.nextCid,b.reservationReceipt,b.reservationRevision,b.validUntil]};
 }});
 const db=f.env.db;db.exec(views);
 const person=db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?");
 const setClock=db.prepare('INSERT OR REPLACE INTO human_join_clock VALUES(1,?)');setClock.run(initial);
 const preview=async (request,forcedRefs)=>{
  const uid=await authorizeWorld63(request,f.env),clock=()=>({worldId:f.world,
   epochId:db.prepare("SELECT request_id FROM society_receipts WHERE actor='' AND command='initial-national-world' ORDER BY version DESC LIMIT 1").get()?.request_id,
   worldMs:db.prepare('SELECT world_ms FROM human_join_clock WHERE singleton=1').get()?.world_ms,running:true});
  const p=clock();
  if(typeof uid!=='string'||!id(p.epochId))return blocked(403,'authenticated-owner-required');
  const current=person.get(uid)?.body;
  const role=resolveNativeLineageRole(uid,current);
  if(!role||role.suspended)return blocked(409,'role-unverified');
  if(!role.native)return blocked(409,'native-role-required');
  const human=makeIsolatedHumanLifeBoundary({db,mode:hs,authorize:()=>({...p,scope:hs,uid}),clock});
  const shared=makeIsolatedSharedLifePreview({db,mode:ss,authorize:()=>({...p,scope:ss,uid}),
   readNpc:()=>blocked(403,'human-only'),readHuman:({event,intent})=>
    human(new Request(origin+'/__lineage_qa/human-preview?'+new URLSearchParams({terminal:event,intent})))});
  const viewed=await shared(forcedRefs?new Request(origin+'/__lineage_qa/preview?'+new URLSearchParams(forcedRefs)):request);
  if(person.get(uid)?.body!==current)return blocked(409,'role-scope-changed');
  return viewed;
 };
 async function fetch(request){
  const url=new URL(request.url);
  if(url.protocol!=='http:'||url.hostname!=='127.0.0.1')return blocked(404,'isolated-only');
  if(url.pathname==='/__lineage_qa/preview')return preview(request);
  if(url.pathname!=='/__lineage_qa/execute' || mode!==letsRun)return blocked(404,'execution-disabled');
  if(request.method!=='POST')return blocked(405,'post-required');
  let o; try{o=await request.json()}catch{return blocked(400,'input')}
  if(!id(o?.terminal)||!id(o?.intent)||!o?.basis||Object.keys(o).sort().join(',')!=='basis,intent,terminal')return blocked(400,'input');
  const checked=await preview(request,{terminal:o.terminal,intent:o.intent});
  if(!checked.ok)return checked;
  const fresh=await checked.json();
  if(fresh?.status!=='preview-only'||fresh.actorKind!=='human'||!['create-own','select-own'].includes(fresh.method)||
     !isDeepStrictEqual(fresh.basis,o.basis))return blocked(409,'preview-stale');
  const internal=new Request(f.endpoint,{method:'POST',headers:request.headers,
   body:JSON.stringify({event:o.terminal,nextCid:fresh.nextCid,world:f.world})});
  requestEvidence.set(internal,{...fresh,intent:o.intent});
  return f.apply(internal);
 }
 return {db,env:f.env,world:f.world,fetch,clock(v){f.clock(v);setClock.run(v)}};
}
