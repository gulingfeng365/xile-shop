import * as vm from 'node:vm'; import assert from 'node:assert/strict';
let s='';for await(const chunk of process.stdin)s+=chunk;const input=JSON.parse(s.replace(/[\r\n]/g,''));
const m=await import('./world63-clinic-availability-packed.mjs');const p=m.patchAssets(input.assets??input);
for(const [k,v] of Object.entries(p.next))if(k.endsWith('.js'))new vm.SourceTextModule(v);
const [helper,market,habit]=m.edits;
const fnText=helper[1].slice(0,helper[1].lastIndexOf(helper[0]));
const scenarios=[
['open', {city:0,sector:4,open:true,stock:3},true,50,false],
['closed',{city:0,sector:4,open:false,stock:3},true,50,true],
['sealed',{city:0,sector:4,open:true,stock:3,sealed:true},true,50,true],
['empty',{city:0,sector:4,open:true,stock:0},true,50,true],
['unknown',null,true,50,true],
['wrong city',{city:1,sector:4,open:true,stock:3},true,50,true],
['legacy preview',null,false,50,false],
['healthy',{city:0,sector:4,open:true,stock:3},true,100,true]];
let results=[];for(const [label,f,formal,health,expected] of scenarios){
const refs={row:'market',habit:'habits',world63OwnerPlay:formal,data:{firms:[null,null,null,null,f],life:{meters:[]}},me:{health,energy:100},city:0,meters:[{}],log:[]};
const ctx=vm.createContext({...refs,el:(...a)=>refs.log.push(['text',...a]),action:(...a)=>refs.log.push(['action',...a])});
vm.runInContext(fnText+';{'+market[1]+'}{'+habit[1]+'}',ctx);
const a=refs.log.filter(x=>x[0]==='action');
assert.equal(a.length,2);assert.equal(a[0][5],expected,label+' market disabled');assert.equal(a[1][5],label==='healthy'?false:expected,label+' habits disabled');
for(const x of a){assert.equal(x[3],'clinic');assert.equal(x[4].firm,4)}
assert.equal(refs.log.filter(x=>x[0]==='text').length,formal?2:0);
if(formal&&label==='open')assert(refs.log[0][3].includes('不代表候诊人数'));
results.push(label);
}console.log(JSON.stringify({native:'Node VM parse + exact actual asset splices',pass:results.length,results,hashes:p.hashes}));