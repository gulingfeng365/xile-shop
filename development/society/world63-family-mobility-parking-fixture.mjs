// Disposable parking-office bills. The amount and the monthly planning
// input deliberately differ. No real office or bank bindings.
import {recordFamilyRight,familyParkingOffice} from './world63-family-mobility-rights.mjs';
import {privateBay} from './world63-family-mobility-checkout-fixture.mjs';
export const testTariff=until=>({bill:'test-invoice-A',amount:40,payee:'treasury',payBy:until-180000,publicCode:'P-07'});
export async function quotePlayerSpace(s,overrides={}){
 const proof={...s.m,op:'issue',verified:true,prior:'parking',evidence:'paid-permit',until:s.proof.until,
  pose:privateBay,model:1,city:0,monthlyCost:30,tariff:testTariff(s.proof.until),...overrides};
 const w=await s.env.XILE_DB.prepare("SELECT version,json_extract(body,'$.now') ms FROM society_world").first();
 const q={...s.q,worldMs:w.ms,worldVersion:w.version,city:0};
 await recordFamilyRight(s.env.XILE_DB,q,proof,familyParkingOffice);
 return {q,proof};
}
