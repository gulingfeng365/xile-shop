import assert from 'node:assert/strict';

// Transfer an isolated starting snapshot, then install the original triggers
// exactly as defined. Do not replay startup writes or copy session tokens.
export async function initializeFamilyD1(db,fixture){
 assert.equal(fixture.SOCIETY,'sandbox');
 const sql=fixture.db;
 const schema=sql.prepare("SELECT type,name,sql FROM sqlite_schema WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY rowid").all();
 const tables=schema.filter(s=>s.type==='table');
 await db.batch(tables.map(t=>db.prepare(t.sql)));
 // The typed NPC migration adds an FK to the older bank_accounts
 // table. Copy its referenced principals before non-login accounts.
 const principals=tables.find(t=>t.name==='society_npc_economic_principals');
 const ordered=principals?[principals,...tables.filter(t=>t!==principals)]:tables;
 for(const {name} of ordered){
  if(name==='sessions'||name==='anchor')continue;
  assert.match(name,/^[A-Za-z0-9_]+$/);
  const rows=sql.prepare('SELECT * FROM '+name).all();
  if(!rows.length)continue;
  const cols=Object.keys(rows[0]);
  const select=cols.map(k=>"json_extract(value,'$."+k+"')").join(',');
  const insert='INSERT INTO '+name+'('+cols.join(',')+') SELECT '+select+' FROM json_each(?)';
  for(let i=0;i<rows.length;i+=160)await db.prepare(insert).bind(JSON.stringify(rows.slice(i,i+160))).run();
 }
 await db.batch(schema.filter(s=>s.type!=='table').map(t=>db.prepare(t.sql)));
}
