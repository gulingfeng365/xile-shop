// Only change farmAllowed on a verified single-pilot image. No new binding.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const [file,out,expected]=process.argv.slice(2);
const sha=s=>createHash('sha256').update(s).digest('hex');
const input=readFileSync(file,'utf8');
if(sha(input)!==expected)throw Error('unexpected image');
const source=readFileSync(new URL('../development/society/world63-farm-trade.mjs',import.meta.url),'utf8');
const gate=source.match(/async function farmAllowed\(env,user\)\{[\s\S]*?\n\}/)?.[0];
const before=input.match(/async function farmAllowed\(env,user\)\{[\s\S]*?\n\}/)?.[0];
const previous=gate?.split('\n').filter(l=>!l.includes('Session and existing-character')&&!l.includes('env.XILE_FARM_ACCESS')).join('\n');
if(!before||input.split(before).length!==2||before.replace(/const expected="[0-9a-f]{64}";/,'const expected=env.XILE_FARM_PILOT_SHA256;')!==previous)throw Error('unrecognized role gate');
for(const anchor of ['if(!Object.hasOwn(l.people??{},t))return Bc','...b&&await _farm63.farmAllowed(e,t)','!Object.hasOwn(f.state.people??{},t)','const farmScope=t&&e[u2]&&await _farm63.farmAllowed(e,t)?await H3(A,t,f.state.people[t]):null','if(_farm63.farmAction(n)&&(!farmScope||farmScope!==n.scope))','function farmSeedSource(']){
 if(!input.includes(anchor))throw Error('recheck integration: '+anchor);
}
const start=gate.indexOf(' if(env.XILE_FARM_ACCESS==="formal-role-v1")');
if(start<0)throw Error('missing formal gate');
const condition=gate.slice(start).split('\n')[0];
if(condition!==' if(env.XILE_FARM_ACCESS==="formal-role-v1")return typeof user==="string"&&user.trim().length>0;')throw Error('unexpected gate');
const after=gate.slice(0,start)+' '+condition.slice(condition.indexOf('return '))+'\n}';
const delta=[input.indexOf(before),before.length,after];
const result=input.replace(before,()=>after);
writeFileSync(out,result,{flag:'wx'});
if(process.env.FARM_DELTA)writeFileSync(process.env.FARM_DELTA,JSON.stringify([delta]),{flag:'wx'});
console.log(JSON.stringify({before:expected,after:sha(result),offset:delta[0],removed:delta[1],added:after.length}));
