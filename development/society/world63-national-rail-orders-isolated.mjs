import {hash} from './worker.mjs';
import {connections,terminals} from '../../site/city2d-hubs.js';
import {blockKey} from '../../site/city2d-grid.js';

const id=x=>typeof x==='string'&&/^[a-zA-Z0-9_.:-]{1,100}$/.test(x);
const digest=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const stamp=x=>Number.isSafeInteger(x)&&x>=0;
const money=x=>stamp(x)&&x>0&&x<=100_000_000;
const unhex=x=>Uint8Array.from(x.match(/.{2}/g),b=>parseInt(b,16));
const localKey='__Host-xile_session=';
const lines=new Map(connections.filter(t=>['高铁','普通铁路'].includes(t.mode)).map(t=>[t.name,t]));
const drop=Object.freeze({status:'approved-fare-unavailable',quote:null});
const canonicalRoute=(line,from,to)=>{
 const train=lines.get(line),a=terminals.find(t=>t.mode==='高铁'&&t.name===from);
 return a&&train&&from!==to&&train.path.includes(from)&&train.path.includes(to)?
  {line,from,to,station:'metro-'+blockKey(a.i,a.j),mode:train.mode}:null;
};
const ids=['line','from','to','station','operator_uid','operator_revision','tariff_id','tariff_revision',
 'bank_units','starts_ms','ends_ms','approved_ms'];
const bytes=new TextEncoder();

export const nationalRailTicketFixtureSchema=`
CREATE TABLE r91_rail_station_operator (
 station TEXT NOT NULL,operator_uid TEXT NOT NULL REFERENCES users(id),operator_revision INTEGER NOT NULL CHECK(operator_revision>0),
 signing_key TEXT NOT NULL,starts_ms INTEGER NOT NULL,ends_ms INTEGER NOT NULL,revoked_ms INTEGER,
 PRIMARY KEY(station,operator_uid,operator_revision),
 CHECK(0<=starts_ms AND starts_ms<ends_ms), CHECK(revoked_ms IS NULL OR starts_ms<=revoked_ms)
) STRICT;
CREATE TABLE r91_rail_approved_tariff (
 tariff_id TEXT NOT NULL,tariff_revision INTEGER NOT NULL CHECK(tariff_revision>0),line TEXT NOT NULL,origin TEXT NOT NULL,destination TEXT NOT NULL,
 station TEXT NOT NULL,operator_uid TEXT NOT NULL,operator_revision INTEGER NOT NULL,
 bank_units INTEGER NOT NULL CHECK(bank_units>0 AND bank_units<=100000000),
 starts_ms INTEGER NOT NULL,ends_ms INTEGER NOT NULL,approved_ms INTEGER NOT NULL,
 approval_digest TEXT NOT NULL UNIQUE,operator_signature TEXT NOT NULL,finance_signature TEXT NOT NULL,
 CHECK(0<=approved_ms AND approved_ms<=starts_ms AND starts_ms<ends_ms),CHECK(origin<>destination),
 PRIMARY KEY(tariff_id,tariff_revision),
 FOREIGN KEY(station,operator_uid,operator_revision) REFERENCES r91_rail_station_operator(station,operator_uid,operator_revision)
) STRICT;
CREATE TABLE r91_rail_single_order (
 order_id TEXT PRIMARY KEY,owner_uid TEXT NOT NULL REFERENCES users(id),cid TEXT NOT NULL,generation INTEGER NOT NULL CHECK(generation>0),
 epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,request_id TEXT NOT NULL,service_id TEXT NOT NULL,
 quantity INTEGER NOT NULL CHECK(quantity=1),line TEXT NOT NULL,origin TEXT NOT NULL,destination TEXT NOT NULL,
 departure_ms INTEGER NOT NULL,created_ms INTEGER NOT NULL,station TEXT NOT NULL,operator_uid TEXT NOT NULL,
 tariff_id TEXT NOT NULL,tariff_revision INTEGER NOT NULL,approval_digest TEXT NOT NULL,
 bank_units INTEGER NOT NULL CHECK(bank_units BETWEEN 1 AND 100000000), world_version INTEGER NOT NULL,
 debit_id TEXT NOT NULL,credit_id TEXT NOT NULL,
 CHECK(origin<>destination AND 0<=epoch_at AND epoch_at<=created_ms AND created_ms<departure_ms),
 CHECK(owner_uid<>operator_uid AND world_version>0),
 UNIQUE(owner_uid,request_id),UNIQUE(owner_uid,debit_id),UNIQUE(operator_uid,credit_id),
 FOREIGN KEY(tariff_id,tariff_revision) REFERENCES r91_rail_approved_tariff(tariff_id,tariff_revision)
) STRICT;
CREATE TRIGGER r91_rail_tariff_no_update BEFORE UPDATE ON r91_rail_approved_tariff BEGIN SELECT RAISE(ABORT,'immutable rail tariff'); END;
CREATE TRIGGER r91_rail_tariff_no_delete BEFORE DELETE ON r91_rail_approved_tariff BEGIN SELECT RAISE(ABORT,'immutable rail tariff'); END;
CREATE TRIGGER r91_rail_order_no_update BEFORE UPDATE ON r91_rail_single_order BEGIN SELECT RAISE(ABORT,'immutable rail order'); END;
CREATE TRIGGER r91_rail_order_no_delete BEFORE DELETE ON r91_rail_single_order BEGIN SELECT RAISE(ABORT,'immutable rail order'); END;
`;

// Explicit domain separation from the older four-station local fares.
// This only encodes a contract; it cannot grant signing or station authority.
export function nationalRailTariffBytes(value){
 return bytes.encode(JSON.stringify(['xile-national-rail-tariff:v1',...ids.map(k=>value[k])]));
}
const boundRoute=(row,route)=>row.line===route.line&&row.from===route.from&&row.to===route.to&&row.station===route.station;
const active=(row,m)=>row.starts_ms<=m&&m<row.ends_ms&&row.operator_starts<=m&&m<row.operator_ends&&
 (row.revoked_ms===null||m<row.revoked_ms);
const sql=`SELECT t.line,t.origin AS "from",t.destination AS "to",t.station,t.operator_uid,t.operator_revision,
 t.tariff_id,t.tariff_revision,t.bank_units,t.starts_ms,t.ends_ms,t.approved_ms,t.approval_digest,t.operator_signature,t.finance_signature,
 r.signing_key,r.starts_ms AS operator_starts,r.ends_ms AS operator_ends,r.revoked_ms,a.frozen AS operator_frozen
 FROM r91_rail_approved_tariff t JOIN r91_rail_station_operator r ON r.station=t.station AND r.operator_uid=t.operator_uid
  AND r.operator_revision=t.operator_revision JOIN users u ON u.id=r.operator_uid
 LEFT JOIN bank_accounts a ON a.user_id=u.id`;
const fresh=clock=>clock?.protocol==='world63-dual-phase-v1'&&stamp(clock.worldMs)&&stamp(clock.motionMs)&&stamp(clock.revision)&&
 (clock.paused===false&&clock.rate===1.5||clock.paused===true&&clock.rate===0);
async function certified(row,route,financeKey,at){
 if(!row||!boundRoute(row,route)||!active(row,at)||!stamp(row.approved_ms)||row.approved_ms>row.starts_ms||
   !money(row.bank_units)||!id(row.operator_uid)||!id(row.tariff_id)||!stamp(row.tariff_revision)||row.tariff_revision===0||
   !stamp(row.operator_revision)||row.operator_revision===0||!digest(row.approval_digest)||!digest(row.signing_key)||
   row.signing_key===financeKey||![row.operator_signature,row.finance_signature].every(x=>typeof x==='string'&&/^[a-f0-9]{128}$/.test(x)))return false;
 const encoded=nationalRailTariffBytes(row);
 try{
  const [station,financial]=await Promise.all([row.signing_key,financeKey].map(raw=>crypto.subtle.importKey('raw',unhex(raw),'Ed25519',false,['verify'])));
  const [s,f]=await Promise.all([crypto.subtle.verify('Ed25519',station,unhex(row.operator_signature),encoded),
   crypto.subtle.verify('Ed25519',financial,unhex(row.finance_signature),encoded)]);
  if(!s||!f)return false;
  return await hash(JSON.stringify([Array.from(encoded),row.operator_signature,row.finance_signature]))===row.approval_digest;
 }catch{return false}
}
function evidence(row,o,actor,direction){
 if(!row||row.actor!==actor||row.world_ms!==o.created_ms||row.version!==o.world_version||
    row.delta!==(direction==='debit'?-o.bank_units:o.bank_units))return false;
 let p;
 try{p=JSON.parse(row.command)}catch{return false}
 return p?.type==='railSingleTicketBook'&&p.mov===direction&&p.order===o.order_id&&p.service===o.service_id&&
  p.owner===o.owner_uid&&p.operator===o.operator_uid&&p.approval===o.approval_digest&&p.request===o.request_id;
}
function officialWorld(db){
 return db.prepare(`SELECT w.version,json_extract(w.body,'$.now') AS world_now FROM society_world w WHERE w.singleton=1`).get();
}
const formalEpochSql=`SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND delta=0 AND command='initial-national-world'
  AND ((request_id='national-initial-world.formal.v1' AND version=1) OR
   (request_id='national-initial-world.formal.v2' AND version=2))`;

export function isolatedNationalRailOrders({db,clock,financeKey,wallNow=()=>Date.now()}={}){
 if(!db?.prepare||typeof clock!=='function'||typeof wallNow!=='function'||!digest(financeKey))throw TypeError('Missing isolated national rail read dependencies');
 const get=(sql,...a)=>db.prepare(sql).get(...a),all=(sql,...a)=>db.prepare(sql).all(...a);
 const session=(hash,real)=>typeof real==='number'&&real<=8640000000000000&&stamp(real)?
  get(`SELECT s.user_id FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?`,
   hash,new Date(real).toISOString())?.user_id:null;
 const permittedWorld=(c,h)=>fresh(c)&&stamp(h?.version)&&h.version>0&&stamp(h.world_now)&&h.world_now<=c.worldMs;
 function basis(route,at){
  const rows=all(sql+` WHERE t.line=? AND t.origin=? AND t.destination=? AND t.station=?
   AND t.starts_ms<=? AND t.ends_ms>? LIMIT 2`,route.line,route.from,route.to,route.station,at,at);
  return rows.length===1?rows[0]:null;
 }
 function stableQuote(old,newer,c){
  return newer&&newer.operator_frozen===0&&newer.approval_digest===old.approval_digest&&
   newer.signing_key===old.signing_key&&active(newer,c.worldMs)&&
   nationalRailTariffBytes(newer).toString()===nationalRailTariffBytes(old).toString()&&
   newer.finance_signature===old.finance_signature&&newer.operator_signature===old.operator_signature;
 }
 async function readFare(route,a) {
  const v=basis(route,a.worldMs);
  if(v?.operator_frozen!==0||!await certified(v,route,financeKey,a.worldMs))return drop;
  // Re-read the current permission and approved basis after signature verification.
  const now=clock();
  if(!permittedWorld(now,officialWorld(db))||!stableQuote(v,basis(route,now.worldMs),now))return drop;
  return {status:'approved-fare',quote:{...route,tariff:v.tariff_id,revision:v.tariff_revision,approval:v.approval_digest,
   amount:v.bank_units,unit:'federal-bank-unit',validUntil:Math.min(v.ends_ms,v.operator_ends,v.revoked_ms??v.ends_ms),
   purchaseAvailable:false}};
 }
 async function readOwnTicket(owner,orderId,c,world){
  const o=get('SELECT * FROM r91_rail_single_order WHERE owner_uid=? AND order_id=?',owner,orderId);
  if(!o||!id(o.service_id)||!id(o.order_id)||!id(o.request_id)||!id(o.cid)||!stamp(o.generation)||o.generation===0||o.quantity!==1||
   !stamp(o.world_version)||o.world_version>world.version||!stamp(o.created_ms)||o.created_ms>c.worldMs||!stamp(o.departure_ms))return null;
  const route=canonicalRoute(o.line,o.origin,o.destination);
  const epoch=get(formalEpochSql+' AND request_id=?',o.epoch_id);
  if(!route||route.station!==o.station||epoch?.world_ms!==o.epoch_at||o.created_ms<o.epoch_at||o.departure_ms<=o.created_ms)return null;
  const tariff=get(sql+' WHERE t.tariff_id=? AND t.tariff_revision=?',o.tariff_id,o.tariff_revision);
  if(o.bank_units!==tariff?.bank_units||o.operator_uid!==tariff.operator_uid||
   o.approval_digest!==tariff.approval_digest)return null;
  const getReceipt=(uid,request)=>get(`SELECT actor,command,delta,version,world_ms FROM society_receipts WHERE actor=? AND request_id=?`,uid,request);
  const matched=()=>evidence(getReceipt(owner,o.debit_id),o,owner,'debit')&&
   evidence(getReceipt(o.operator_uid,o.credit_id),o,o.operator_uid,'credit');
  if(!matched()||!await certified(tariff,route,financeKey,o.created_ms)||!matched())return null;
  return {...route,orderId:o.order_id,service:o.service_id,count:1,status:'paid-order-record',paid:o.bank_units,unit:'federal-bank-unit',
   paidAt:o.created_ms,departure:o.departure_ms,paymentApproval:o.approval_digest,boardingAuthorized:false};
 }
 async function fetch(req){
  const headers={'Cache-Control':'private, no-store','Vary':'Cookie'};
  const json=(body,status=200,additional={})=>Response.json(body,{status,headers:{...headers,...additional}});
  if(req.method!=='GET')return json({code:'read-only'},405,{Allow:'GET'});
  const token=req.headers.get('cookie')?.split(/;\s*/).find(s=>s.startsWith(localKey))?.slice(localKey.length);
  if(!token||token.length<16||token.length>512)return json({code:'sign-in-required'},401);
  const key=await hash(token),uid=session(key,wallNow()),c=clock(),head=officialWorld(db);
  if(!uid)return json({code:'sign-in-required'},401);
  if(!permittedWorld(c,head))return json({code:'authority-unavailable'},503);
  const url=new URL(req.url),order=url.searchParams.get('order');
  try{
   const body=order!==null?id(order)?{order:await readOwnTicket(uid,order,c,head)}:{order:null}:
    await (async()=>{
     const route=canonicalRoute(...['line','from','to'].map(k=>url.searchParams.get(k)));
     return route?readFare(route,c):null;
    })();
   if(session(key,wallNow())!==uid)return json({code:'sign-in-required'},401);
   return body?json(body):json({code:'invalid-rail-route'},400);
  }catch{
   // A missing new read-side database/binding is not evidence of a free fare.
   return order!==null?json({order:null}):json(drop);
  }
 }
 // Private read for a verified station desk service. It does not create
 // an order; never expose a browser-controlled purchase path through it.
 async function inspectFare(line,from,to){
  const route=canonicalRoute(line,from,to),c=clock();
  return route&&permittedWorld(c,officialWorld(db))?readFare(route,c):drop;
 }
 return {fetch,inspectFare};
}
