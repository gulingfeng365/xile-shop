import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {buildLegacyQuarantine} from './official-legacy-quarantine.mjs';
const base=process.env.XILE_PAGES_BASE_SOURCE?readFileSync(process.env.XILE_PAGES_BASE_SOURCE,'utf8'):
 spawnSync('git',['show','a65156bfede0091e05b51e3702840f480e6bfce8:site/_worker.js'],{encoding:'utf8',maxBuffer:1_000_000}).stdout;
const digest=base?createHash('sha256').update(base).digest('hex'):'';
const missing=base?false:'historical baseline unavailable; provide XILE_PAGES_BASE_SOURCE';
test('legacy reserved prefix is excluded before pagination and before any cast',{skip:missing},async()=>{
 const {worker,baseSha256,releaseSha256}=buildLegacyQuarantine({source:base,expectedSha256:digest});
 assert.equal(baseSha256,digest);assert.notEqual(releaseSha256,digest);
 const m=await import('data:text/javascript;base64,'+Buffer.from(worker).toString('base64'));
 const db=new DatabaseSync(':memory:');
 db.exec(`CREATE TABLE civic_publications(election_id TEXT PRIMARY KEY);
 CREATE TABLE civic_elections(id TEXT PRIMARY KEY,title TEXT,kind TEXT,opens_at TEXT,closes_at TEXT);
 CREATE TABLE civic_roll(election_id TEXT,user_id TEXT);
 CREATE TABLE civic_options(election_id TEXT,id TEXT,label TEXT,position INTEGER);
 CREATE TABLE civic_receipts(election_id TEXT,user_id TEXT);
 CREATE TABLE civic_ballots(election_id TEXT,option_id TEXT);`);
 const register=db.prepare('INSERT INTO civic_elections VALUES (?, ?, ?, ?, ?)');
 const formalStart='2025-01-01T00:00:00Z', end='2099-01-06T00:00:00Z';
 register.run('ref-legacy','legacy','referendum',formalStart,end);
 for(let i=0;i<52;i++)register.run('c38-ref-'+i,'private','referendum','2024-01-01T00:00:00Z',end);
 db.exec("INSERT INTO civic_publications SELECT id FROM civic_elections; INSERT INTO civic_options SELECT id,'yes','赞成',1 FROM civic_elections; INSERT INTO civic_options SELECT id,'no','反对',2 FROM civic_elections;");
 const env={XILE_DB:{},XILE_ELECTION_DB:{prepare(s){return {bind:(...a)=>({all:async()=>({results:db.prepare(s).all(...a)})})};}}};
 const r=await m.default.fetch(new Request('https://xn--fjqs1p.shop/api/elections'),env,{waitUntil(){},passThroughOnException(){}});
 assert.equal(r.status,200);assert.deepEqual((await r.json()).elections.map(e=>e.id),['ref-legacy']);
 assert.match(worker,/if\(electionId\.startsWith\('c38-ref-'\)\)[^\n]+\n    const fingerprint=/);
});
test('refuses wrong digest instead of modifying unknown production code',()=>{
 assert.throws(()=>buildLegacyQuarantine({source:base||'unexpected artifact',expectedSha256:'0'.repeat(64)}),/unknown/);
});
