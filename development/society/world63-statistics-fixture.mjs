// In-memory evidence for tests only. Never imported by the HTTP handler.
// Uses actual POP event commits. Housing, shift, and walking source rows
// are isolated snapshots in the original tables, not movement simulation.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {seedEconomyEntities} from './world63-statistics-economy-fixture.mjs';
import {createCohortFixture} from './world63-statistics-cohort-fixture.mjs';
import {formalPopDurableAuthority as owner, appendFormalPopEvent, formalPopEventProofDescriptor,
  generatedFormalCidProposal} from './world63-pop-formal-durable.mjs';
import {resolveGeneratedPopulation} from './world63-pop-generated-index.mjs';
import {bakeryCommuteDDL} from './world63-npc-bakery-commute-owner.mjs';
import {formalNpcWorkCompletionDDL} from './world63-formal-npc-work-completion-owner.mjs';
import {principalMigrationDDL} from './world63-formal-npc-economy-principal.mjs';

const digest = x => createHash('sha256').update(JSON.stringify(x)).digest('hex');
const source = name => readFileSync(new URL(name,import.meta.url),'utf8');
const tables = name => source(name).match(/^CREATE TABLE [\s\S]*?^\);/gm).join('\n');
const sqlTable = (ddl, name) => ddl.find(q=>q.startsWith('CREATE TABLE '+name+'('));
const hex = '1'.repeat(64);

export function createSelectedChoiceIndex(sqlite) {
  sqlite.exec(source('world63-formal-job-choice-candidate.sql')
    .match(/CREATE UNIQUE INDEX world63_formal_job_choice_post_selection[^;]*;/)[0]);
}

// Source rows for isolated history tests only. The reader must not
// confuse occupied historical posts with the current worker's shift.
export function expiredSelectionsSQL(sqlite) {
  const table='world63_formal_job_choice_receipts';
  const changes={request_id:"'old-job-'||i",choice_receipt:"'old-choice-'||i",
    post_receipt:"'old-post-'||i",shift_start:"epoch_at+100000+i*4",shift_end:"epoch_at+100000+i*4+2",
    world_ms:'epoch_at+100000+i*4-1'};
  const cols=sqlite.prepare('PRAGMA table_info('+table+')').all().map(x=>changes[x.name]??x.name);
  return 'WITH RECURSIVE ids(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM ids WHERE i<?) '+
    'INSERT INTO '+table+' SELECT '+cols.join(',')+' FROM '+table+" CROSS JOIN ids WHERE request_id='j3'";
}

export async function statisticsFixture(options={}) {
  const f = createCohortFixture({reserved:[1,2,3,4,5,3000],...options});
  const {db,sqlite,scope} = f;
  const {epochId,epochAt,worldVersion,worldMs} = scope;
  const stamp = [epochId,epochAt];
  const insert = (table,...args) => sqlite.prepare('INSERT INTO '+table+' VALUES ('+
    args.map(()=>'?').join(',')+')').run(...args);
  sqlite.exec(`${source('../../database/schema.sql')}
    CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INTEGER, frozen INTEGER);
    CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
    UPDATE society_world SET body=json_set(body,'$.tick',12,'$.labour',json('{}'),'$.seeking',json('{}'));
    ${source('world63-pop-formal-durable-candidate.sql')}
    ${tables('world63-residential-unit-registration-candidate.sql')}
    ${tables('world63-formal-job-choice-candidate.sql')}
    ${tables('world63-formal-motion-encounter-candidate.sql')}
    ${sqlTable(principalMigrationDDL,'society_npc_economic_principals')};
    ${principalMigrationDDL.find(q=>q.startsWith('CREATE INDEX society_npc_economic_housing '))};
    ${principalMigrationDDL.find(q=>q.startsWith('ALTER TABLE bank_accounts ADD COLUMN npc_principal_key '))};
    ${principalMigrationDDL.find(q=>q.startsWith('CREATE UNIQUE INDEX bank_npc_principal_unique '))};
    ${sqlTable(principalMigrationDDL,'society_npc_economic_authorizations')};
    ${sqlTable(formalNpcWorkCompletionDDL,'world63_npc_wage_reservations')};
    ${sqlTable(bakeryCommuteDDL,'world63_npc_bakery_commute_trips')};
    ${sqlTable(bakeryCommuteDDL,'world63_npc_bakery_commute_intents')};`);
  if(options.choiceIndex)createSelectedChoiceIndex(sqlite);
  const n = sqlite.prepare('SELECT count(*) n FROM society_pop_members').get().n;
  insert('society_pop_registry_meta',...stamp,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6',25000000,n,n,0);
  sqlite.exec(`INSERT INTO society_pop_authority_proofs
    SELECT epoch_id,epoch_at,admission_proof,'admit',ordinal,cid,generation,0,world_version,
      registration_hash,'formal-generated-admission','admit:'||registration_request FROM society_pop_members`);
  const get = ordinal => sqlite.prepare('SELECT * FROM society_pop_members WHERE ordinal=?').get(ordinal);
  async function event(ordinal,type,data,ms=worldMs) {
    const m = get(ordinal);
    const key = type+'-'+ordinal+'-'+m.revision;
    const q = {epochId,epochAt,ordinal,populationReference:m.population_ref,cid:m.cid,generation:m.generation,
      requestId:key,proofId:'p-'+key,expectedRevision:m.revision,worldMs:ms,worldVersion,type,data};
    const p = await formalPopEventProofDescriptor(q,owner);
    insert('society_pop_authority_proofs',...stamp,p.proofId,p.kind,ordinal,p.cid,p.generation,p.expectedRevision,
      p.worldVersion,p.payloadHash,p.authorityDomain,null);
    const result = await appendFormalPopEvent(db,q,owner);
    if (!result.ok) throw Error('event fixture '+result.code+' '+key);
    return q;
  }
  async function home(ordinal) {
    const householdId = 'house-'+ordinal;
    await event(ordinal,'household',{householdId},worldMs-7100000);
    const {baselineDistrict:district,baselineCity:city} = resolveGeneratedPopulation(ordinal,scope);
    const door = 'road-'+ordinal, homeId = door+'#401';
    const m = get(ordinal);
    const members = [{ordinal,cid:m.cid,generation:1,revision:m.revision,stateHash:m.state_hash}];
    insert('world63_residential_unit_registration_v1',...stamp,homeId,door,4,'401',door+':4',ordinal%1890,1,
      2,city,district,'b',worldVersion,hex,hex,'i','d'+ordinal,'g'+ordinal,1,99,2,hex+hex,digest(['unit',ordinal]));
    insert('world63_residential_family_assignment_v1',...stamp,'a'+ordinal,homeId,householdId,1,
      JSON.stringify(members),digest(members),'available'+ordinal,'b','i','d'+ordinal,'g'+ordinal,
      1,99,2,worldVersion,worldMs-6900000,hex+hex,digest(['assign',ordinal]));
    await event(ordinal,'residence',{homeId,district},worldMs-6900000);
  }
  async function job(ordinal,start,end) {
    const m = get(ordinal), employerId='firm-402', roleKey='base:0', siteId='station-'+ordinal;
    insert('world63_formal_job_choice_receipts',...stamp,'j'+ordinal,ordinal,m.cid,1,m.revision,
      'first-batch-range-v1','range',worldVersion,worldMs-5400000,'402',worldVersion,33,6,0,roleKey,employerId,
      'post'+ordinal,siteId,start,end,'choice'+ordinal,'apply','candidate-selected',12,100,'q','w','b',hex);
    await event(ordinal,'appointment',{assignmentId:'job-'+ordinal,employerId,roleKey,sector:6},worldMs-5300000);
  }
  const duty = (n,state,ms) => event(n,'attendance',{assignmentId:'job-'+n, siteId:'station-'+n,duty:state},ms);

  // One trip produces multiple receipts. The last step may be a hold.
  async function walk(ordinal,steps,work=false) {
    const cid = await generatedFormalCidProposal({...scope,ordinal});
    const id='trip'+ordinal, actor='npc-economy:'+ordinal, assignment='job-'+ordinal, site='station-'+ordinal;
    if (work) {
      insert('society_npc_economic_principals',actor,...stamp,ordinal,cid,1,1,worldMs-5200000,0,'{}');
      insert('world63_npc_wage_reservations','r'+ordinal,actor,...stamp,ordinal,cid,1,'j'+ordinal,assignment,
        '402',site,worldMs+300000,worldMs+14700000,12,'approval'+ordinal,worldVersion,worldMs-2700000,worldVersion);
      insert('world63_npc_bakery_commute_trips',id,'r'+ordinal,...stamp,ordinal,cid,1,assignment,site,hex,
        digest(['trip',ordinal]),'{}',hex+hex,'origin',worldVersion,worldMs-2600000);
    }
    let x=20;
    for (const [seq,[kind,ms]] of [['generated-scene-anchor',steps[0][1]-100], ...steps].entries()) {
      const request='motion-'+ordinal+'-'+seq, real=epochAt+seq*1000;
      const before=x;
      if (kind==='walk') x+=5;
      const src = kind==='walk' ? 'direction:east' : 'scene';
      if (work) insert('world63_npc_bakery_commute_intents',id,request,seq-1,seq,kind,worldVersion,ms,
        real,before,30,x,30,src);
      insert('world63_formal_motion_receipts',...stamp,'generated-npc',String(ordinal),cid,1,request,seq-1,kind,
        worldVersion,ms,real,hex,before,30,x,30,src,digest([request,ms,x]));
      if (seq===steps.length) insert('world63_formal_motion_heads',...stamp,'generated-npc',String(ordinal),
        cid,1,seq,worldVersion,ms,real,hex,x,30,request);
    }
  }

  if (options.sample !== false) {
    // 3000 is intentionally outside the first reviewed lanes.
    for (const i of [1,2,3,4,5,3000]) await event(i,'life-state',{lifeState:'active',age:29},worldMs-7200000);
    for (const ordinal of [1,2,3000]) await home(ordinal);
    await job(1,worldMs-900000,worldMs+13500000);
    await duty(1,'on-duty',worldMs-900000);
    await job(2,worldMs+300000,worldMs+14700000);
    await job(3,worldMs-4400000,worldMs-600000);
    await duty(3,'on-duty',worldMs-4400000);
    await duty(3,'off-duty',worldMs-600000);
    await walk(2,[['walk',worldMs-200000],['walk',worldMs]],true);
    await walk(3,[['walk',worldMs-3600000]]);
    await walk(4,[['walk',worldMs-2000],['hold',worldMs]]);
    await walk(5,[['hold',worldMs]]);
    await walk(3000,[['walk',worldMs]]);
  }
  f.queries.length=0;
  return {...f,get,event,duty,home,job,walk,insert};
}

export const statisticsPath='/api/world/world63/society?feed=national-statistics';
export const statisticsOrigin='https://bureau.invalid';
export const statisticsSession='statistics-fixture';
export const ownerId='fixture-economic-player-0';
export async function statisticsWebFixture(options={}) {
  const f=await statisticsFixture(options);
  seedEconomyEntities(f.sqlite,{...f.scope,tick:12});
  if (options.sample!==false) {
    // One clocked-out worker, one aggregate wage. Exercise the copied
    // payment, employer debit and principal records on the same cursor.
    const actor='npc-economy:3', m=f.get(3), paid=f.scope.worldMs-450000;
    f.insert('society_npc_economic_principals',actor,m.epoch_id,m.epoch_at,3,m.cid,1,m.revision,paid-1000,1,'{}');
    f.insert('bank_accounts',null,12,0,actor);
    f.insert('society_npc_economic_authorizations',actor,'payment','proof-payment','npc-wage',12,3,paid,
      m.revision,m.state_hash,0,'{}','{}','402',3,'{"cash":50}','{"cash":38}');
    f.insert('society_receipts',actor,'payment','npc-wage',12,4,paid);
  }
  const clock={worldMs:f.scope.worldMs+120000,paused:false,rate:50,
    calendar:{displayInstantMs:Date.UTC(2026,6,8,1,2),localIso:'2026-07-08T09:02:00.000+08:00',revision:'test'}};
  for (const [i,token] of [statisticsSession,'fixture-reader'].entries()) {
    f.insert('sessions',createHash('sha256').update(token).digest('hex'),'fixture-economic-player-'+i,'2999-01-01','2000-01-01');
  }
  const env={WORLD63_OWNER_ROLLOUT:'owner-approved-v1',SOCIETY:'enabled',XILE_DB:f.db,
    XILE_OWNER_UID:ownerId,WORLD_CLOCK:{async fetch(){return Response.json(clock)}}};
  return {...f,env,clock};
}
