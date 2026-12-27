// Offline transport for pinned Worker candidates. Only new bytes and exact
// slices of verified predecessor modules are stored. Never fetches or uploads.
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {join} from 'node:path';
import {readdirSync,readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const hash = v => createHash('sha256').update(v).digest('hex');
const digests = parts => Object.fromEntries(Object.entries(parts).map(([k,v])=>[k,hash(v)]));

function sources(dir) {
  const names = readdirSync(dir).filter(n=>n.endsWith('.mjs')).sort();
  assert.ok(names.includes('worker.mjs'));
  return Object.fromEntries(names.map(n=>{
    assert.match(n,/^(worker|pop-[a-z0-9-]+-runtime)\.mjs$/);
    return [n==='worker.mjs'?'worker.js':n,readFileSync(join(dir,n),'utf8')];
  }));
}

export function workerDelta(previous,changes) {
  const old=Object.values(previous),delta={},index=new Map();
  // Strings and offsets use UTF-16 on both sides. Literals may end on a
  // surrogate boundary and therefore pass through JSON before compression.
  const n=24;
  old.forEach((s,i)=>{
    for (let j=0;j+n<=s.length;j+=n) index.set(s.slice(j,j+n),[i,j]);
  });
  for (const [name,source] of Object.entries(changes)) {
    if (previous[name]===source) continue;
    const ops=[];
    let start=0;
    for (let i=0;i+n<=source.length;) {
      const hit=index.get(source.slice(i,i+n));
      if (!hit) {i++;continue;}
      const [file,offset]=hit,base=old[file];
      let run=n,back=0;
      while (i+run<source.length && base[offset+run]===source[i+run]) run++;
      while (back<offset && back<i-start && base[offset-back-1]===source[i-back-1]) back++;
      if (i-back>start) ops.push(source.slice(start,i-back));
      ops.push([file,offset-back,offset+run]);
      start=i+=run;
    }
    if (start<source.length) ops.push(source.slice(start));
    delta[name]=ops;
  }
  return {base:digests(previous),delta,expected:digests({...previous,...changes})};
}

export function restoreDelta(previous,packet) {
  assert.deepEqual(digests(previous),packet.base);
  const next={...previous},old=Object.keys(packet.base).map(k=>previous[k]);
  for (const [k,list] of Object.entries(packet.delta)) {
    next[k]=list.map(a=>typeof a==='string' ? a : old[a[0]].slice(a[1],a[2])).join('');
  }
  assert.deepEqual(digests(next),packet.expected);
  return next;
}

if (import.meta.main) {
  const [base,dir,path]=process.argv.slice(2);
  const previous=sources(base),changes=sources(dir),data=workerDelta(previous,changes);
  const binary=gzipSync(JSON.stringify(data),{level:9});
  const roundtrip=restoreDelta(previous,JSON.parse(gunzipSync(binary)));
  assert.deepEqual(roundtrip,{...previous,...changes});
  writeFileSync(path,binary,{flag:'wx',mode:0o600});
  console.log(JSON.stringify({base:data.base['worker.js'],expected:data.expected['worker.js'],
    changed:Object.keys(data.delta),size:binary.length,sha256:hash(binary)}));
}
