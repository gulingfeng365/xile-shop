import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,join} from 'node:path';
import assert from 'node:assert/strict';
const manifest=JSON.parse(await readFile(new URL('./fixtures/world63-actual-avenue-terminal-fixtures-packed.json',import.meta.url)));
const digest=s=>createHash('sha256').update(s).digest('hex');
const [base,out]=process.argv.slice(2);assert.ok(base&&out,'usage: node ...delta.mjs <exact-current-module-dir> <isolated-output-dir>');
assert.notEqual(resolve(base),resolve(out),'never edit original module directory');
const results=[];
// Prepare all exact results before writing any candidate bytes. No production IO.
for(const m of manifest.modules){
 const old=await readFile(join(base,m.name),'utf8');assert.equal(digest(old),m.old,`${m.name} original exact digest`);
 let next=old;
 for(const a of m.patches){assert.equal(next.split(a.old).length-1,1,`${m.name} ${a.function} exact source anchor`);assert.equal(next.split(a.replacement).length-1,0);next=next.replace(a.old,a.replacement)}
 assert.equal(digest(next),m.next,`${m.name} precise candidate digest`);
 let reverse=next;for(const a of [...m.patches].reverse()){assert.equal(reverse.split(a.replacement).length-1,1);reverse=reverse.replace(a.replacement,a.old)}
 assert.equal(reverse,old,`${m.name} byte-for-byte inverse`);
 results.push({name:m.name,old:m.old,next:m.next,body:next});
}
await mkdir(out,{recursive:true});for(const r of results)await writeFile(join(out,r.name),r.body,{flag:'wx'});
console.log(JSON.stringify(results.map(({name,old,next})=>({name,old,next})),null,2));
