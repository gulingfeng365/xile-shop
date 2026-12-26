import {DatabaseSync} from 'node:sqlite';import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';import {formalHouseholdPath as api} from '../world63-formal-household-economy.mjs';
export const catalog=JSON.parse(readFileSync(new URL('housing-supply-catalogue.json',import.meta.url),'utf8')),city0=catalog.cities[0],city1=catalog.cities[1];
export const chosen=(c,n)=>{const [unit,road,floor]=c.listings[n];return {unit,door:'road-'+road,home:'road-'+road+'#'+floor+'01',floor,city:c.city}};
export function fixture(){
 const db=new DatabaseSync(':memory:');db.exec(`
 CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
 CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER,PRIMARY KEY(actor,request_id));
 CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INTEGER,frozen INTEGER);
 CREATE TABLE player_homes(user_id TEXT PRIMARY KEY,family_json TEXT);
 CREATE TABLE xile_marriage_member_v1(user_id TEXT PRIMARY KEY,certificate_id TEXT);
 CREATE TABLE xile_marriage_certificate_v1(id TEXT PRIMARY KEY);
 CREATE TABLE xile_marriage_app_v1(id TEXT PRIMARY KEY,proposer TEXT,recipient TEXT,state TEXT);
 CREATE TABLE society_pop_generated_policy(epoch_id TEXT,epoch_at INTEGER,approval_id TEXT,generated_count INTEGER,plan_hash TEXT);
 CREATE TABLE world63_c38_allocation_manifest(manifest_id TEXT PRIMARY KEY,epoch_id TEXT,epoch_at INTEGER,approval_id TEXT,range_plan_hash TEXT,allocation_hash TEXT);
 CREATE TABLE world63_c38_allocation_revocations(manifest_id TEXT PRIMARY KEY);
 INSERT INTO society_world VALUES(1,20,'{"format":2,"tick":62,"now":2000000,"development":{}}');
 INSERT INTO bank_accounts VALUES('self',76,0),('peer',9999,0);
 INSERT INTO society_receipts VALUES('','national-initial-world.formal.v2','initial-national-world',0,2,1000000);
 `);
 const person={cid:'self-role-id',generation:2,energy:95,bag:{6:1},servings:0,homeRevision:0};
 const people=db.prepare('INSERT OR REPLACE INTO society_entities VALUES(?,?,?,?)'),put=(id,p)=>people.run('people',id,20,JSON.stringify(p));
 put('self',person);put('peer1',{...person,cid:'private-peer1',lease:{...chosen(city0,0),until:99}});
 put('peer2',{...person,cid:'private-peer2',homeTitle:{...chosen(city0,1),serial:2},homeRevision:2});
 put('peer3',{...person,cid:'private-peer3',birthHome:chosen(city0,2)});
 put('peer4',{...person,cid:'private-peer4',birthHome:chosen(city0,0),lease:{...chosen(city0,3),until:62}});
 for(let i=0;i<63;i++)people.run('firms',String(i*12+9),20,JSON.stringify({open:i!==1,sealed:false}));
 db.prepare('INSERT INTO society_pop_generated_policy VALUES(?,?,?,?,?)').run('national-initial-world.formal.v2',1000000,'fixture',600000,catalog.planningRangeHash);
 db.prepare('INSERT INTO world63_c38_allocation_manifest VALUES(?,?,?,?,?,?)').run('m','national-initial-world.formal.v2',1000000,'allocation',catalog.planningRangeHash,catalog.planningAllocationHash);
 const binding={prepare(sql){assert.match(sql,/^WITH/);const q=db.prepare(sql);return {bind(...args){return {async first(){return q.get(Object.fromEntries(args.map((v,i)=>[i+1,v])))}}}}}};
 const env={XILE_DB:binding,SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1'};
 const request=(path=api,options={})=>new Request('https://game.invalid'+path,{...options,headers:{'X-Xile-Map-Mode':'national-63',...options.headers}});
 const changes=()=>db.prepare('SELECT total_changes() n').get().n;
 return {db,put,person,env,binding,request,changes};
}
