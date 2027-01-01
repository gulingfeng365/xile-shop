import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';

const file=join(mkdtempSync(join(tmpdir(),'xile-motion-')),'scene.sqlite');
const db=new DatabaseSync(file);
try {
 db.exec(readFileSync(new URL('../world63-isolated-scene-registry.sql',import.meta.url),'utf8'));
 db.exec(readFileSync(new URL('./seed.sql',import.meta.url),'utf8'));
 assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
 assert.throws(()=>db.exec("UPDATE isolated_scene_manifest SET roster='[]'"),/immutable/);
 assert.equal(db.prepare('SELECT version FROM isolated_scene_head').get().version,0);
} finally {db.close()}
console.log(file);
