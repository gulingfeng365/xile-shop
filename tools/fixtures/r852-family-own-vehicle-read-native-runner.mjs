// node --experimental-vm-modules tools/fixtures/r852-family-own-vehicle-read-native-runner.mjs /path/to/exact-composed-formal-household-economy.mjs
// File must be the independently verified current candidate; no online queries.
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
const q=readFileSync(process.argv[2],'utf8');
if(createHash('sha256').update(q).digest('hex')!=='eb39d37ceee353e0b0e69d79be351482e318d8ee9e6384d4a677778092d3e20a')throw Error('wrong candidate module');
const payload=JSON.parse(readFileSync(new URL('./r852-family-own-vehicle-read-schema.json',import.meta.url),'utf8'));
const candidate=new vm.SourceTextModule(q,{identifier:'actual-packed-household-owner'});
const t=new vm.SourceTextModule(readFileSync(new URL('../../development/society/world63-family-own-vehicle-read-packed.test.mjs',import.meta.url),'utf8'),{identifier:'read.test.mjs'});
const deps=new Map();
const linker=async spec=>{
 if(spec==='actual-packed-household-owner')return candidate;
 if(spec.endsWith('.json'))return new vm.SyntheticModule(['default'],function(){this.setExport('default',payload)});
 if(spec.startsWith('node:')){
  if(deps.has(spec))return deps.get(spec);
  const ns=await import(spec),m=new vm.SyntheticModule(Object.keys(ns),function(){for(const k of Object.keys(ns))this.setExport(k,ns[k])});deps.set(spec,m);return m
 }
 throw Error(spec)
};
await t.link(linker);await t.evaluate();
