import assert from 'node:assert/strict';
import {parsePartyRegistration,createPartyRegistrar,assertRegisteredPartySlates,listRegisteredParties} from './chamber-party-registry.mjs';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const uuid='00000000-0000-4000-8000-000000000001',newId='party-'+uuid;
const body={action:'register-party',requestId:uuid,name:'  星湾党  ',manifesto:'公共交通'};
assert.deepEqual(parsePartyRegistration(body),{id:newId,requestId:uuid,name:'星湾党',nameKey:'星湾党',manifesto:'公共交通'});
assert.equal(parsePartyRegistration({...body, founder_uid:'forged'}),null);
assert.equal(parsePartyRegistration({...body,name:'选\u202e举党'}),null);
assert.equal(parsePartyRegistration({...body,name:'党<script>'}),null);
const party={id:newId,name:'星湾党',manifesto:'公共交通'};
const founders={id:'conservative',name:'保守党',manifesto:''};
let writes=0,saved=null;
const db={prepare(sql){return {bind(...args){return {
 async first(){
  if(sql.startsWith('SELECT party_id'))return saved;
  assert.match(sql,/INSERT INTO xile_chamber_party_registration/);
  assert.equal(args[4],'fictional-only');
  writes++;saved=party;return saved;
 },
 async all(){
  assert.match(sql,/registered_world_ms<\?1/);
  return {success:true,results:args[0]===null||args[0]>200?[founders,party]:[founders]};
 }
};}};}};
const register=createPartyRegistrar({db,readPlayerSession:async uid=>uid==='fictional-only'});
assert.equal((await register(body,'outsider')).status,401);
assert.deepEqual(await register(body,'fictional-only'),{ok:true,party,replayed:false});
assert.deepEqual(await register(body,'fictional-only'),{ok:true,party,replayed:true});
assert.equal((await register({...body,manifesto:'different'},'fictional-only')).status,409);
assert.equal(writes,1);
assert.equal((await listRegisteredParties(db)).length,2);
await assertRegisteredPartySlates(db,201,[{id:newId,label:'星湾党'}]);
await assert.rejects(()=>assertRegisteredPartySlates(db,200,[{id:newId,label:'星湾党'}]));
await assert.rejects(()=>assertRegisteredPartySlates(db,201,[{id:newId,label:'假名'}]));

const site=new URL('../../../site/',import.meta.url);
const full=readFileSync(new URL('_worker.js',site),'utf8');
const bridge=full.slice(full.indexOf('// BEGIN private chamber HTTP bridge'),full.indexOf('// END private chamber HTTP bridge'));
let observed;
const reply=(body,status=200)=>Response.json(body,{status});
const route=new Function('json','sameOrigin','currentUser',bridge+'\nreturn chamberElectionHttp;')(
 reply,r=>r.headers.get('origin')==='https://fiction.invalid',
 async r=>r.headers.get('x-fixture')==='yes'?{user:{id:'fictional-only'}}:{});
const env={XILE_CHAMBER_OPERATIONS:{snapshot(){},progress(){},publish(){},cast(){},partyDirectory:async()=>[founders,party],
 registerParty:async(payload,uid)=>{observed={payload,uid};return {ok:true,party,replayed:false};}}};
const url='https://fiction.invalid/api/world/chamber-elections';
const req=(origin,auth)=>new Request(url,{method:'POST',headers:{origin,'x-fixture':auth,'content-type':'application/json'},body:JSON.stringify(body)});
assert.equal((await route(req('https://other.invalid','yes'),env)).status,403);
assert.equal((await route(req('https://fiction.invalid','no'),env)).status,401);
assert.equal((await route(req('https://fiction.invalid','yes'),env)).status,201);
assert.equal(observed.uid,'fictional-only');
const guest=await (await route(new Request(url+'?partyRegistry=1'),env)).json();
assert.deepEqual(guest,{ok:true,parties:[founders,party],canRegisterParty:false});

const chartCode=readFileSync(new URL('parliament.js',site),'utf8').split('\n\n(() => {')[0];
const node=(textContent='')=>({textContent,attrs:{},children:[],append(x){this.children.push(x);},replaceChildren(...x){this.children=x;},
 setAttribute(k,v){this.attrs[k]=v;},addEventListener(){},dispatchEvent(){},querySelector(){return node('联邦议会');}});
for(const [total,reserved] of [[500,150],[250,100],[150,50],[50,20]]){
 const ids=new Map(),svg=node(),parent=node(),btn=node();
 btn.dataset={tier:'federal',seats:String(total),reserved:String(reserved)};
 parent.querySelector=()=>({querySelectorAll:()=>[btn]});
 ids.set('parliament',parent);ids.set('pl-seats',svg);
 vm.runInNewContext(chartCode,{URL,location:{href:'https://fiction.invalid/assembly'},window:node(),
  CustomEvent:function(){},document:{getElementById:id=>ids.get(id)??node(),createElementNS:()=>node()}});
 const [ind,partyArc]=svg.children;
 assert.equal(ind.attrs['data-seat-lane'],'independent');
 assert.equal(partyArc.attrs['data-seat-lane'],'party');
 assert.equal(ind.children.length,reserved);
 assert.equal(partyArc.children.length,total-reserved);
 assert.ok(ind.children.every(c=>c.attrs.class==='pl-reserved'));
 assert.ok(partyArc.children.every(c=>c.attrs.class==='pl-remaining'));
}
console.log('Node PASS: normalization, authenticated and idempotent registration, signed labels at freeze, same-origin bridge and 4 independent arc layouts');
