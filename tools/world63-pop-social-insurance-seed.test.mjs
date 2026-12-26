// Local deterministic seed capture only. Never imports Cloudflare credentials
// or connects remote. Emits exact prepared SQL for authorized separate D1.
import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {createHash} from 'node:crypto';import {readFileSync} from 'node:fs';
import {realm,mode,insuranceSchema,socialInsurancePilot} from '../development/society/world63-pop-social-insurance-case.mjs';
import {insuranceActions,insuranceIntent,insurancePilotEndpoint} from '../development/society/world63-pop-social-insurance-panel.mjs';
const marker='social_insurance_pilot_marker',head='social_insurance_pilot_head',roleKeys=["clerk","reviewer","resident"],kind="social-insurance",name='POP_SOCIAL_INSURANCE_PILOT_DB';
const local=s=>({prepare:q=>({bind:(...v)=>({first:async()=>s.prepare(q).get(...v)??null,run:async()=>({meta:s.prepare(q).run(...v)})})})});
const sha=s=>createHash('sha256').update(s).digest('hex');
function rows(s){return {[marker]:s.prepare('SELECT * FROM '+marker+' ORDER BY realm').all(),[head]:s.prepare('SELECT * FROM '+head+' ORDER BY realm').all()};}
function insert(table,row){return {sql:'INSERT INTO '+table+'('+Object.keys(row).join(',')+') VALUES('+Object.keys(row).map(()=>'?').join(',')+')',values:Object.values(row)}}
export async function capture(){
 const a=new DatabaseSync(':memory:'),b=new DatabaseSync(':memory:');
 try{
  const definitions=insuranceSchema.split(';').map(s=>s.trim()).filter(Boolean);a.exec('PRAGMA foreign_keys=ON;'+insuranceSchema);a.prepare('INSERT INTO '+marker+' VALUES(?,?)').run(realm,mode);
  const owner=socialInsurancePilot(local(a)),before=await owner.initialize();assert.ok(before.ok);assert.equal(before.seq,0);assert.deepEqual(before.events,[]);assert.deepEqual(before.cases,{});assert.deepEqual(before.duties,{});
  for(const p of Object.values(before.people)){assert.equal(p.phase,'home-interior');assert.equal(p.walkedMetres,0);assert.equal(p.doors,0);}
  const captured=rows(a),statements=[...definitions.map(sql=>({sql,values:[]})),...Object.entries(captured).flatMap(([table,list])=>list.map(row=>insert(table,row)))];
  b.exec('PRAGMA foreign_keys=ON; CREATE TABLE _cf_KV(key BLOB PRIMARY KEY,value BLOB) WITHOUT ROWID; INSERT INTO _cf_KV VALUES(x\'11\',x\'22\')');
  for(const q of statements)b.prepare(q.sql).run(...q.values);
  assert.deepEqual(rows(b),captured);assert.deepEqual(await socialInsurancePilot(local(b)).get(),before);assert.equal(b.prepare('SELECT hex(value) v FROM _cf_KV').get().v,'22');
  const permissions=Object.fromEntries(roleKeys.map(r=>[r,{uidBinding:'WORLD63_POP_MULTI_SOCIAL_INSURANCE_'+r.toUpperCase()+'_UID',actions:insuranceActions(r)}]));
  return {schema:1,formal:false,synthetic:true,kind,realm,mode,seed:true,sourceCommit:'9989329330efa4693be917fecdda296ce1ad8a21',
   binding:name,activeFlag:'WORLD63_POP_MULTI_SOCIAL_INSURANCE_ACTIVE',route:insurancePilotEndpoint,page:insurancePilotEndpoint+'/ui',permissions,
   gates:{requiredMode:mode,serverDerivedUid:true,uniqueDedicatedOrdinaryAccounts:true,physicalDatabaseDistinctFromEveryExistingAndOtherPilot:true,requireOwnerRollout:'owner-approved-v1',requireSociety:'enabled',sameOriginJsonPost:true,nationalMapHeader:'national-63',noHttpInitialization:true,formalWrites:false},
   marker,head,seedStatements:statements,hashes:Object.fromEntries(Object.entries(captured).map(([k,v])=>[k,sha(JSON.stringify(v))])),initialRevision:0,initialCounts:{attendances:0,cases:0,events:0},formalDatabaseTouched:false};
 }finally{a.close();b.close();}
}
if(process.argv.includes('--capture')){console.log(JSON.stringify(await capture(),null,2));}else test('deterministic seed replay and exact role bindings',async()=>{const a=await capture(),b=await capture();assert.deepEqual(a,b);// Captured fixture must be supplied by the operator; no unverified seed file is bundled.
 if(process.env.XILE_SEED_CAPTURE){const saved=JSON.parse(readFileSync(process.env.XILE_SEED_CAPTURE,'utf8'));assert.deepEqual(a,saved);}assert.equal(a.seedStatements.length,4);assert.equal(new Set(Object.values(a.permissions).map(v=>v.uidBinding)).size,3);assert.deepEqual(Object.fromEntries(roleKeys.map(r=>[r,insuranceActions(r)])),{"clerk":["walk","sign-in","assess"],"reviewer":["walk","sign-in","review"],"resident":["walk","file","collect"]});assert.equal(insuranceIntent('resident',{action:'review',revision:0,choice:'qualified'}),null);});
