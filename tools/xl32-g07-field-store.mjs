// Synthetic local test database. No deployment bindings or HTTP initialization.
import {readFileSync} from 'node:fs';
import {parseSchema} from './xl32-g07-store.mjs';
import {approvedFieldBootstrap, bootstrapField, fieldJobs, fieldScope}
  from '../development/society/world63-public-safety-field-authority.mjs';

export function fieldSchema() {
  const files = ['occupation-pilot-identity-d1', 'occupation-economy-pilot', 'occupation-duty-d1',
    'occupation-pilot-scene', 'public-safety-field'];
  const marker = 'CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,mode TEXT NOT NULL);';
  return parseSchema([marker, ...files.map(name => readFileSync(new URL(
    '../development/society/world63-' + name + '.sql', import.meta.url), 'utf8'))].join('\n'));
}
export async function initializeField(db) {
  const occupied = await db.prepare(`SELECT 1 AS busy FROM sqlite_master
    WHERE type IN ('table','view','trigger') AND name NOT GLOB 'sqlite_*'
      AND NOT (type='table' AND name='_cf_KV' AND replace(replace(sql,char(10),''),' ','')=
        'CREATETABLE_cf_KV(keyTEXTPRIMARYKEY,valueBLOB)WITHOUTROWID')
      AND name NOT IN ('_cf_METADATA','d1_migrations') LIMIT 1`).first();
  if (occupied) throw Error('an empty disposable field D1 is required');
  await db.batch(fieldSchema().map(s => db.prepare(s)));
  await db.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)')
    .bind(fieldScope.pilotId, fieldScope.epoch, fieldScope.mode).run();
}
export function fieldApproval(kind, stock = 1) {
  const job = fieldJobs.find(j => j.kind === kind);
  return {...fieldScope, approved: true, proofId: 'isolated-field-' + kind, roleKey: job.roleKey,
    certificate: job.certificate, budget: job.wage, stock};
}
export function admitField(db, kind, stock = 1) {
  return bootstrapField(db, fieldApproval(kind, stock), approvedFieldBootstrap);
}
