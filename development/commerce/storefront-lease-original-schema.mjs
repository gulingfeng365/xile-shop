// Isolated integration bench. Deliberately accepts neither DB handles, DB
// paths, credentials nor production bindings. Commercial rights are supplied
// synthetic rows; this is not a source of production rights or a migration.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {settleFirmPeriod} from '../society/enterprise.mjs';
import {directory,takeListing} from './storefront-lease.mjs';
import {leaseEnding,nextOffer} from './storefront-lease-end.mjs';
const cleanInt=(x)=>Number.isSafeInteger(x)&&x>=0;
const keyOf=who=>JSON.stringify([who.cid,who.generation]);
export function openIsolatedShopLease({listings,rooms,operators,people,elapsed=0,tick=0,reoffers=[]}){
  if(!cleanInt(elapsed)||!cleanInt(tick))throw Error('invalid clock');
  const authorizedReoffers=new Map(reoffers.map(l=>[l.unitId,structuredClone(l)]));
  const db=new DatabaseSync(':memory:'),publicSpaces=new Map(rooms.map(s=>[s.id,structuredClone(s)]));
  for(const f of ['schema','migrations/youdan-bank','migrations/city2d-society']){
    db.exec(readFileSync(new URL('../../database/'+f+'.sql',import.meta.url),'utf8'));
  }
  // Deliberately not an additional ledger: public supply and exclusive
  // occupancy are private commercial-owner state, financial entries use the
  // unmodified enterprise P&L and society receipts in this SQLite transaction.
  db.exec('CREATE TABLE isolated_store_units (unit TEXT PRIMARY KEY, offer TEXT NOT NULL UNIQUE, body TEXT NOT NULL, lease TEXT)');
  const put=db.prepare('INSERT INTO society_entities VALUES(?,?,1,?)');
  for(const [id,value] of Object.entries(operators))put.run('firms',id,JSON.stringify(value));
  for(const [id,value] of Object.entries(people)){
    put.run('people',id,JSON.stringify(value));db.prepare("INSERT INTO users VALUES(?,?,'','',0,'')").run(id,id);
    db.prepare("INSERT INTO bank_accounts VALUES(?,0,?,0,'')").run(id,id);
  }
  db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify({format:2,now:elapsed,tick}));
  for(const l of listings)db.prepare('INSERT INTO isolated_store_units VALUES(?,?,?,NULL)').run(l.unitId,l.id,JSON.stringify(l));
  const getBody=(kind,id)=>{const r=db.prepare('SELECT body FROM society_entities WHERE kind=? AND entity_id=?').get(kind,id);return r&&JSON.parse(r.body);};
  const getIdentity=s=>{const p=getBody('people',s.principal);return !!(p&&typeof p.cid==='string'&&p.cid&&cleanInt(p.generation)&&s.role===keyOf(p));};
  const readUnit=r=>{if(!r)return null;const l=JSON.parse(r.body);return r.lease?{...l,occupancy:'occupied',tenant:JSON.parse(r.lease).firmId}:l;};
  const lookup=id=>readUnit(db.prepare('SELECT body,lease FROM isolated_store_units WHERE offer=?').get(id));
  const getHead=()=>db.prepare('SELECT version,body FROM society_world WHERE singleton=1').get();
  let queue=Promise.resolve(),closed=false;
  const owner={transaction(fn){
    const work=queue.then(async()=>{
      if(closed)throw Error('closed');db.exec('BEGIN IMMEDIATE');
      try{
        const head=getHead(),world=JSON.parse(head.body);
        const out=await fn({
          elapsed:()=>world.now,listing:lookup,space:(district,id)=>publicSpaces.get(id),
          replay:key=>{
            const [principal,role,requestId]=JSON.parse(key);
            if(!getIdentity({principal,role}))return null;
            const row=db.prepare('SELECT command FROM society_receipts WHERE actor=? AND request_id=?').get(principal,requestId);
            if(!row)return null;
            let entry;try{entry=JSON.parse(row.command);}catch{return {fingerprint:null};}
            return entry?.type==='isolated-commercial-rent'&&entry.role===role?entry:{fingerprint:null};
          },
          managedFirm:(s,id)=>{const f=getBody('firms',id);return getIdentity(s)&&f?.owner===s.principal&&f.privateOwner===true&&f.open===true&&!f.sealed?{id,city:f.city,sealed:false}:null;},
          accept:({session,firm,listing:l,key,fingerprint})=>{
            const [,role,requestId]=JSON.parse(key),tenant=getBody('firms',firm.id),landlord=getBody('firms',l.lessorFirmId);
            // Only a one-period zero-deposit contract has an existing monetary
            // posting shape. Escrow and renewal are not silently invented.
            if(l.deposit!==0)return {ok:false,reason:'deposit-escrow-required'};
            if(!landlord||l.lessorFirmId===firm.id||landlord.sealed||landlord.open!==true||!cleanInt(tenant.cash)||tenant.cash<l.rent||
               !cleanInt(landlord.cash)||!Number.isSafeInteger(landlord.cash+l.rent))return {ok:false,reason:'funds-or-lessor'};
            const until=world.now+l.periodMs,version=head.version+1;if(!cleanInt(until)||!cleanInt(version))throw Error('invalid time or revision');
            const lease={id:crypto.randomUUID(),unitId:l.unitId,buildingId:l.buildingId,firmId:firm.id,start:world.now,until,offer:l.id,quote:l.revision,
              deposit:l.deposit,allowEarlySurrender:l.allowEarlySurrender===true,earlyRefund:l.earlyRefund??null};
            const updated=db.prepare('UPDATE isolated_store_units SET lease=? WHERE offer=? AND unit=? AND lease IS NULL').run(JSON.stringify(lease),l.id,l.unitId);
            if(updated.changes!==1)throw Error('unit occupied');
            const result={ok:true,leaseId:lease.id,unit:l.unitId,firm:firm.id,start:world.now,until};
            const entry={type:'isolated-commercial-rent',role,fingerprint,result};
            db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run(session.principal,requestId,JSON.stringify(entry),0,version,world.now);
            // Actual register of company funds; zero personal bank delta. One
            // company's expense is another company's receipt at the same tick.
            settleFirmPeriod(tenant,{costs:l.rent},world.tick);
            settleFirmPeriod(landlord,{revenue:l.rent},world.tick);
            tenant.commercialLeaseUnits=[...(tenant.commercialLeaseUnits??[]),l.unitId];
            const save=db.prepare("UPDATE society_entities SET revision=?,body=? WHERE kind='firms' AND entity_id=?");
            save.run(version,JSON.stringify(tenant),firm.id);save.run(version,JSON.stringify(landlord),l.lessorFirmId);
            const h=db.prepare('UPDATE society_world SET version=? WHERE singleton=1 AND version=?').run(version,head.version);
            if(h.changes!==1)throw Error('society_conflict');
            return result;
          },
          end:({session,unitId,leaseId,requestId,mode})=>{
            const expiry=mode==='expiry',actor=expiry?'':session?.principal,role=expiry?null:session?.role;
            if(!expiry&&!getIdentity(session??{}))return {ok:false,reason:'wrong-role'};
            if(typeof unitId!=='string'||!unitId||typeof leaseId!=='string'||!leaseId||
               typeof requestId!=='string'||!requestId||requestId.length>160)return {ok:false,reason:'invalid-end-request'};
            const prior=db.prepare('SELECT command FROM society_receipts WHERE actor=? AND request_id=?').get(actor,requestId);
            if(prior){
              let p;try{p=JSON.parse(prior.command);}catch{return {ok:false,reason:'request-id-reused'};}
              return p?.type==='isolated-commercial-end'&&p.role===role&&p.mode===mode&&p.unitId===unitId&&p.leaseId===leaseId?
                p.result:{ok:false,reason:'request-id-reused'};
            }
            const row=db.prepare('SELECT body,lease FROM isolated_store_units WHERE unit=?').get(unitId);
            const lease=row?.lease?JSON.parse(row.lease):null;
            if(!lease||lease.id!==leaseId)return {ok:false,reason:'lease-not-current'};
            const tenant=getBody('firms',lease.firmId);
            if(!tenant||(!expiry&&(tenant.owner!==actor||tenant.privateOwner!==true)))
              return {ok:false,reason:'not-managed'};
            const end=leaseEnding({lease,now:world.now,mode});if(!end.ok)return end;
            if(!Array.isArray(tenant.commercialLeaseUnits)||tenant.commercialLeaseUnits.filter(x=>x===unitId).length!==1)
              throw Error('tenant linkage mismatch');
            const original=JSON.parse(row.body),proposed=authorizedReoffers.get(unitId);
            const geometryValidated=proposed?directory({district:original.district,now:world.now,
              listings:[proposed],locate:(_d,id)=>publicSpaces.get(id)}).length===1:false;
            const next=nextOffer(original,proposed,lease,world.now,geometryValidated);
            const body=next??{...original,canLet:false,occupancy:'unlisted'};
            const updated=db.prepare('UPDATE isolated_store_units SET lease=NULL,offer=?,body=? WHERE unit=? AND lease=?').run(
              body.id,JSON.stringify(body),unitId,row.lease);
            if(updated.changes!==1)throw Error('lease changed');
            const version=head.version+1,result={ok:true,leaseId,unit:unitId,reason:end.reason,
              closedAt:world.now,refund:0,advertised:!!next};
            db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run(actor,requestId,JSON.stringify({
              type:'isolated-commercial-end',role,mode,unitId,leaseId,contract:lease,result
            }),0,version,world.now);
            // Preserve all other fields, including original revenue/costs,
            // employees, previous receipts, history, and company cash.
            tenant.commercialLeaseUnits=tenant.commercialLeaseUnits.filter(x=>x!==unitId);
            db.prepare("UPDATE society_entities SET revision=?,body=? WHERE kind='firms' AND entity_id=?").run(version,JSON.stringify(tenant),lease.firmId);
            if(db.prepare('UPDATE society_world SET version=? WHERE singleton=1 AND version=?').run(version,head.version).changes!==1)
              throw Error('society_conflict');
            return result;
          },
          advanceTo:n=>{
            // Isolated bench-only explicit elapsed cursor, not a production clock.
            if(!cleanInt(n)||n<world.now)throw Error('elapsed time cannot move backwards');
            db.prepare('UPDATE society_world SET body=? WHERE singleton=1').run(JSON.stringify({...world,now:n}));
          }
        });
        db.exec('COMMIT');return out;
      }catch(e){db.exec('ROLLBACK');throw e;}
    });queue=work.catch(()=>{});return work;
  }};
  return {
    apply:(s,q)=>takeListing(owner,s,q),
    surrender:(session,q)=>owner.transaction(tx=>tx.end({session,unitId:q.unitId,leaseId:q.leaseId,requestId:q.requestId,mode:'surrender'})),
    expire:(unitId,leaseId)=>owner.transaction(tx=>tx.end({unitId,leaseId,requestId:'expiry:'+leaseId,mode:'expiry'})),
    advanceElapsed:n=>owner.transaction(tx=>tx.advanceTo(n)),
    page(district,after=''){return directory({district,now:JSON.parse(getHead().body).now,
      listings:db.prepare("SELECT body,lease FROM isolated_store_units WHERE unit>? AND json_extract(body,'$.district')=? AND lease IS NULL ORDER BY unit LIMIT 128").all(after,district).map(readUnit),
      locate:(d,k)=>publicSpaces.get(k)});},
    // Private diagnostics for isolated tests only.
    firm:id=>getBody('firms',id),head:()=>getHead().version,
    bank:id=>db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(id)?.deposit,
    receipts:()=>db.prepare('SELECT count(*) n FROM society_receipts').get().n,
    close:()=>{closed=true;db.close();}
  };
}
