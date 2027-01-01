// Uses the original isolated payroll receipt. The cash budget can be
// narrower than the account so that the first few debits remain funded.
import assert from 'node:assert/strict';
import {npcFixture} from './world63-family-mobility-npc-fixture.mjs';
import {stageNpcPurchase,familyNpcBuyer} from './world63-family-mobility-npc-purchase.mjs';
import {approveDealerFunding,familyDealerOffice as office,readNpcDebt,payNpcPeriod} from './world63-family-mobility-credit.mjs';
import {dealerPeriod} from './world63-family-mobility-credit-schema.mjs';
import {shiftMs} from '../../site/city2d-jobs.js';
export const contract='dealer-approved';
export const charges=[3961,3924,3886,3849,3812,3774];
export async function creditFixture(t,{amount=80000,dealerFunds=26000,terms={},install=true}={}){
 const finance={kind:'dealer',grantRef:contract,principal:22422,periodDays:30,periods:6,aprBps:1200,
  maximumInterest:784,consent:true,autoDebit:true,holdTitle:true,...terms};
 const f=await npcFixture(t,{amount,cashLimit:50000,dealerFunds,finance,install});
 const proof={...f.q(),approval:f.approval,underwritten:true,verified:true,contract,evidence:'lender-1',city:0,
  floor:2000,until:f.proof.until,principal:finance.principal,periods:finance.periods,aprBps:finance.aprBps,totalDue:23206};
 const on=(db=f.store)=>{
  const approve=(extra={})=>approveDealerFunding(db,f.q(),{...proof,...extra},office);
  const stage=()=>stageNpcPurchase(db,f.q(),f.approval,familyNpcBuyer);
  const buy=async()=>{
   const ticket=await stage();await f.step(db);return ticket.confirm();
  };
  const pin=async()=>{
   const {version:worldVersion,ms:worldMs}=await db.prepare("SELECT version,json_extract(body,'$.now') ms FROM society_world").first();
   const q=f.q();
   return {...q,worldVersion,worldMs,processedMs:worldMs,processedClock:{...q.processedClock,worldVersion,
    processedWorldMs:worldMs,authoritativeWorldMs:worldMs,maxActualEventWorldMs:worldMs}};
  };
  async function age(periods){
   const q=await pin(),ms=f.q().worldMs+periods*dealerPeriod;
   assert.ok(ms>q.worldMs);
   await db.batch([db.prepare("INSERT INTO society_receipts VALUES('',?,'tick',0,?,?)")
    .bind('month-'+periods,q.worldVersion+1,ms),
    db.prepare("UPDATE society_world SET version=version+1,body=json_set(body,'$.now',?,'$.tick',?)")
     .bind(ms,Math.floor(ms/shiftMs))]);
   return pin();
  }
  const pay=async(period,q)=>payNpcPeriod(db,q??await pin(),{contract,period},office);
  const debt=async()=>readNpcDebt(db,await pin(),contract,office);
  const read=()=>f.read(db);
  return {...f,db,approve,proof,stage,buy,pin,age,pay,debt,read};
 };
 return {...on(),on};
}
