import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
// Read inputs only. Never writes, calls Cloudflare, enables a binding or deploys.
const spec=JSON.parse(await readFile(new URL('./fixtures/r1079-registered-egress-atomic.json',import.meta.url),'utf8'));
const dir=process.argv[2]; if(!dir)throw Error('Pass an isolated directory containing official module bytes.');
const read=n=>readFile(resolve(dir,n),'utf8');const hash=s=>createHash('sha256').update(s).digest('hex');
assert.equal(hash(await read('world63-map296-entry.mjs')),spec.unchangedEntry,'unexpected entry');
for(const f of spec.files){let src=await read(f.name);assert.equal(hash(src),f.previous,f.name+' base changed');for(const [a,b] of f.anchors??[]){assert.equal(src.split(a).length-1,1,f.name+' drift');src=src.replace(a,()=>b)}if(f.source)src=await readFile(new URL('../'+f.source,import.meta.url),'utf8');assert.equal(hash(src),f.expected,f.name+' output');const parsed=spawnSync(process.execPath,['--input-type=module','--check'],{input:src,encoding:'utf8'});assert.equal(parsed.status,0,parsed.stderr);console.log(f.name,hash(src),'verified in memory');}
