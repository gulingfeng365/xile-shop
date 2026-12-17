import {identity} from '../../site/city2d-routine.js';
import {planHouseholdMobility} from './world63-household-mobility.mjs';

// The official population statistics and the numeric scene household group
// are not family membership. Only an authorized issuer can bridge the exact
// persisted scene entity/CID to an economic household.
const npcRead=`WITH e AS (
 SELECT request_id,version FROM society_receipts
 WHERE actor='' AND command='initial-national-world' AND delta=0
 AND ((version=1 AND request_id='national-initial-world.formal.v1')
   OR (version=2 AND request_id='national-initial-world.formal.v2'))
 ORDER BY version DESC LIMIT 1
)
SELECT e.request_id AS epoch,e.version AS epochRevision,w.version AS worldRevision,
 n.revision AS npcRevision,json_extract(n.body,'$.cid') AS cid
FROM society_world w JOIN e ON 1
JOIN society_entities n ON n.kind='npcs' AND n.entity_id=? AND json_valid(n.body)
WHERE w.singleton=1 AND json_valid(w.body) AND json_extract(w.body,'$.format')=2`;
const key=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9:_-]{0,127}$/.test(v);
const int=v=>Number.isSafeInteger(v)&&v>=0;
const refuse=reason=>({status:'no-purchase',reason});
const same=(expected,proof,keys)=>keys.every(k=>proof?.[k]===expected[k]);

// Authenticate once for this private operation. No browser-facing route, no
// accepted caller-provided money, family names, aggregate populations or addresses.
// Providers are supplied only by the owning server and return bounded summaries.
export function createHouseholdTransportReader({db,authorize,membership,ledger,mobility}={}){
 if(typeof db?.prepare!=='function'||[authorize,membership,ledger,mobility].some(x=>typeof x!=='function'))
  throw new TypeError('Missing private household transport reader binding');
 return async capability=>{
  try{
   const grant=await authorize(capability);
   const actor=grant?.scope==='npc-household-transport-read'?identity(grant.actorId):null;
   if(actor?.index==null||!['national-initial-world.formal.v1','national-initial-world.formal.v2'].includes(grant.epoch))return refuse('not-authorized');
   const entityId=String(actor.index), row=await db.prepare(npcRead).bind(entityId).first();
   if(!row||row.epoch!==grant.epoch||!int(row.worldRevision)||!int(row.npcRevision)||
      row.npcRevision<row.epochRevision||row.npcRevision>row.worldRevision||!key(row.cid))
    return refuse('no-authoritative-npc-identity');
   const npc={epoch:row.epoch,entityId,cid:row.cid,npcRevision:row.npcRevision,worldRevision:row.worldRevision};
   const link=await membership(Object.freeze(npc));
   if(!same(npc,link,['epoch','entityId','cid','npcRevision','worldRevision'])||link.active!==true||
      link.transportBudgetAccess!==true||!key(link.householdId)||!key(link.membershipRef)||
      !int(link.membershipRevision))
    return refuse('unverified-household-membership');
   const scope=Object.freeze({...npc,householdId:link.householdId,
    membershipRef:link.membershipRef,membershipRevision:link.membershipRevision});
   const book=await ledger(scope);
   // Postings and current commitments are complete as of this same trusted
   // revision. A scene wallet holding money is not this approved joint book.
   if(!same(scope,book,['epoch','worldRevision','householdId','membershipRef','membershipRevision'])||
      book.complete!==true||book.periodKind!=='month'||book.currency!=='federation-game-credit'||
      !key(book.ledgerRef)||!key(book.closedPeriod)||!int(book.revision)||
      ![book.liquidCash,book.protectedReserve,book.realizedIncome,
         book.essentialPayments,book.ongoingFleetCost].every(int))
    return refuse('unverified-household-ledger');
   // Neither mobility nor road services need to see the household's actual
   // money, the other family members, or an address to provide their evidence.
   const trip=await mobility(Object.freeze({epoch:npc.epoch,worldRevision:npc.worldRevision,
    cid:npc.cid,householdId:scope.householdId}));
   if(!same(npc,trip,['epoch','worldRevision','cid'])||trip?.householdId!==scope.householdId)
    return refuse('unverified-travel-demand');
   const plan=planHouseholdMobility({household:{id:book.householdId,basisRef:book.ledgerRef,
    revision:book.revision,cash:book.liquidCash,protectedReserve:book.protectedReserve,
    settledMonthlyIncome:book.realizedIncome,monthlyEssential:book.essentialPayments,
    monthlyFleetCost:book.ongoingFleetCost},need:trip.need,offers:trip.offers});
   const latest=await db.prepare('SELECT version FROM society_world WHERE singleton=1').first();
   if(latest?.version!==row.worldRevision)return refuse('world-changed-during-read');
   if(plan.type!=='purchase-candidate')return refuse(plan.reason);
   // A protected diagnostic; not an order, credit decision or a title grant.
   // Do not echo balances, assessed costs, address, vehicle plate or quote cash.
   return {status:'candidate-only',epoch:npc.epoch,worldRevision:npc.worldRevision,
    membershipRevision:scope.membershipRevision,budgetRevision:plan.householdRevision,
    necessitySlot:plan.necessitySlot,quoteRef:plan.quoteRef,vehicleId:plan.vehicleId,condition:plan.condition};
  }catch{return refuse('authority-read-unavailable')}
 };
}
