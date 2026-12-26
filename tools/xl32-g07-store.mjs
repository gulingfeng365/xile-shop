// Test-only synthetic store. No network bindings, deployment or production data.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {approvedSafetyBootstrap, bootstrapSafetyPilot, safetyScope} from '../development/society/world63-public-safety-authority.mjs';
const files = ['occupation-pilot-identity-d1', 'occupation-economy-pilot', 'occupation-duty-d1',
  'occupation-pilot-scene', 'public-safety-pilot'];
const marker = 'CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,mode TEXT NOT NULL);';
const sql = [marker, ...files.map(name => readFileSync(new URL(
  '../development/society/world63-' + name + '.sql', import.meta.url), 'utf8'))].join('\n');

export function sqliteD1(file) {
  const db = new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000; PRAGMA journal_mode=WAL;');
  const statement = (query, args = []) => {
    const actual = /\?\d+/.test(query)
      ? [Object.fromEntries(args.map((value, i) => [String(i + 1), value]))] : args;
    const run = () => ({success: true, meta: {changes: db.prepare(query).run(...actual).changes}});
    const all = () => ({success: true, results: db.prepare(query).all(...actual)});
    return {
      bind: (...values) => statement(query, values),
      first: async () => db.prepare(query).get(...actual) ?? null, all: async () => all(), run: async () => run(),
      apply: () => /^\s*(SELECT|WITH)\b/i.test(query) || /\bRETURNING\b/i.test(query) ? all() : run()
    };
  };
  return {
    prepare: statement, exec: q => db.exec(q), close: () => db.close(),
    async batch(statements) {
      db.exec('BEGIN IMMEDIATE');
      try { const result = statements.map(q => q.apply()); db.exec('COMMIT'); return result; }
      catch (error) { db.exec('ROLLBACK'); throw error; }
    }
  };
}
export function safetySchema() { return parseSchema(sql); }
export function parseSchema(source) {
  // SQLite itself parses triggers and quoted semicolons. No string splitting.
  const parser = new DatabaseSync(':memory:'), schema = [];
  try {
    let text = source.trim();
    while (text) {
      const statement = parser.prepare(text);
      schema.push(statement.sourceSQL);
      statement.run();
      text = text.slice(statement.sourceSQL.length).trim();
    }
    return schema;
  } finally { parser.close(); }
}
export async function initializeStore(db) {
  await db.batch(safetySchema().map(q => db.prepare(q)));
  await db.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)')
    .bind(safetyScope.pilotId, safetyScope.epoch, safetyScope.mode).run();
}
export function admit(db, response) {
  return bootstrapSafetyPilot(db, {...safetyScope, approved: true, proofId: 'isolated-test', response}, approvedSafetyBootstrap);
}
