// Build only the verified counter asset. The ordinary counter payload carries a
// sector's role, stock and trust. It does not attest to a worker's attendance.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {gzipSync,gunzipSync} from 'node:zlib';

const path='/city2d-everyday.js';
const sha=body=>createHash('sha256').update(body).digest('hex');

function once(source,from,to){
  const index=source.indexOf(from);
  assert.ok(index>=0 && index===source.lastIndexOf(from),'missing or ambiguous counter anchor');
  return source.slice(0,index)+to+source.slice(index+from.length);
}

export function describeRole(source){
  return once(source,"host+'在岗 · '+item","'柜台岗位 · '+host+' · 出勤未核实 · '+item");
}

function packed(source){
  const entries=[...source.matchAll(/"(\/[\w.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)];
  const result=new Map(entries.map(([,key,value])=>[key,value]));
  assert.equal(result.size,entries.length,'duplicate packed asset');
  assert.ok(result.has(path),'counter module missing');
  return result;
}

export function counterRolePatch(before,prior){
  assert.equal(sha(before),prior.main,'unexpected previous Worker');
  const old=packed(before);
  const raw=gunzipSync(Buffer.from(old.get(path),'base64')).toString('utf8');
  assert.equal(sha(raw),prior.asset,'unexpected counter module');
  const next=describeRole(raw);
  const from=JSON.stringify(path)+':'+JSON.stringify(old.get(path));
  const to=JSON.stringify(path)+':'+JSON.stringify(gzipSync(next,{level:9}).toString('base64'));
  const body=once(before,from,to);
  const after=packed(body);
  assert.deepEqual([...after.keys()],[...old.keys()]);
  for(const [key,value] of old)if(key!==path)assert.equal(after.get(key),value);
  assert.equal(gunzipSync(Buffer.from(after.get(path),'base64')).toString('utf8'),next);
  const restored=sha(once(body,to,from));
  assert.equal(restored,prior.main,'unexpected changes outside the counter');
  return {body,report:{prior,worker:sha(body),asset:sha(next),unchanged:old.size-1,
    restored,gzipDelta:gzipSync(body).length-gzipSync(before).length}};
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const [input,main,asset,output]=process.argv.slice(2);
  if(!output)throw Error('expected PRIOR_MAIN WORKER_SHA256 COUNTER_SHA256 NEW_FILE');
  const {body,report}=counterRolePatch(readFileSync(input,'utf8'),{main,asset});
  writeFileSync(output,body,{flag:'wx',mode:0o600});
  console.log(JSON.stringify(report));
}
