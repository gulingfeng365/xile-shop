// OFFLINE export of map-derived initial state for an empty, verified independent
// admin D1. This file never connects to Cloudflare, provisions a DB, or executes remote SQL.
import {DatabaseSync} from 'node:sqlite';import {createHash} from 'node:crypto';import {writeFileSync} from 'node:fs';
import {adminCounter,realm,adminSchema} from '../development/society/world63-pop-admin-counter.mjs';
import {verifyBindings} from './world63-pop-multi-service-bindings.mjs';import {readFileSync} from 'node:fs';
const [observed,approved,out]=process.argv.slice(2);const expected=JSON.parse(readFileSync(approved));
if(Object.keys(expected).join(',')!=='admin')throw Error('admin-only physical approval required');verifyBindings(JSON.parse(readFileSync(observed)),expected);
const db=new DatabaseSync(':memory:');db.exec(adminSchema);db.prepare('INSERT INTO admin_pilot_marker VALUES(?,?)').run(realm,'isolated-nonplayer');
const wrapper={prepare:q=>({bind:(...a)=>({first:async()=>db.prepare(q).get(...a)??null,run:async()=>({meta:{changes:db.prepare(q).run(...a).changes}})})})};
const initial=await adminCounter(wrapper).initialize();if(initial?.seq!==0||initial.formal!==false||initial.people?.resident?.phase!=='home-interior'||initial.receipts.length)throw Error('invalid initial state');
const row=db.prepare('SELECT realm,rev,body FROM admin_pilot_session').get();
const quoted=s=>"'"+String(s).replaceAll("'","''")+"'";
const sql=adminSchema+'\nINSERT INTO admin_pilot_marker VALUES('+quoted(realm)+", 'isolated-nonplayer');\nINSERT INTO admin_pilot_session VALUES("+quoted(row.realm)+',0,'+quoted(row.body)+');\n';
writeFileSync(out,sql,{flag:'wx'});console.log(JSON.stringify({target:expected.admin,site:initial.site,revision:initial.seq,bodyBytes:Buffer.byteLength(row.body),sqlSHA256:createHash('sha256').update(sql).digest('hex'),remoteWrites:0}));db.close();
