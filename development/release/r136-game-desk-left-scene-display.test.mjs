import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {SourceTextModule} from 'node:vm';
import {gunzipSync} from 'node:zlib';
async function runDutyReviewSceneProof({baseline,candidate,hunks,workerBits,jobs,priorCancel}){
 const ok=(x,t)=>{if(!x)throw Error(t)};
 const eq=(a,b,t)=>ok(JSON.stringify(a)===JSON.stringify(b),t+' actual='+JSON.stringify(a)+' expected='+JSON.stringify(b));
 const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);ok(i>=0&&j>i,a);return s.slice(i,j)};
 const swap=(s,h)=>{ok(s.split(h.before).length===2,'not a unique anchor '+h.before.slice(0,65));return s.replace(h.before,h.after)};
 const apply=(text,list)=>list.reduce(swap,text);
 const undo=(text,list)=>apply(text,[...list].reverse().map(h=>({before:h.after,after:h.before})));
 const order={};
 for(const name of ['map','pocket']){
  const s=baseline[name],ours=hunks[name];
  const other=priorCancel.find(x=>x.path===(name==='map'?'/city2d.js':'/city2d-pocket.js')).hunks;
  eq(apply(s,ours),candidate[name],name+' exact excerpt');
  eq(undo(candidate[name],ours),s,name+' reversion');
  const a=apply(apply(s,ours),other),b=apply(apply(s,other),ours);
  eq(a,b,name+' df00 hunk orders');eq(undo(a,other),candidate[name],name+' df00 remove');eq(undo(a,ours),apply(s,other),name+' independent source');
  order[name]={verified:true,characters:a.length};
 }
 const address=new Function('const towns=["测试城"],industries=[{}, {place:"游戏值班室"}],layouts=[[[0,0]]];\n'+
 cut(jobs,'export function address(','export function resident(').replace('export function','function')+
 '\nreturn address;')();
 const room=address(0,1).id+':1';
 const law=new Function('address',
  'const _=address,F=1,Ic=1,L=()=>false,Kn=x=>x?.room==="street"?0:null;\n'+
  'const D8=()=>({revision:6,statutes:[]}),H8=()=>[],I8=()=>[],C8=()=>false,a9=()=>false;\n'+
  'const r4=new Map([["hazard","现场险情"],["property","财物纠纷"],["help","请求协助"]]);\n'+
  workerBits.v8+workerBits.k8+'\nreturn {read:k8,authority:v8};')(address);
 const time=1700000000000,uid='fixture-reviewer',visitor='fixture-ordinary-visitor';
 const worker={cid:'fixture-current-citizen',firm:1,role:1,work:{done:false,offSite:false,elapsed:0,last:time},policeCall:{
  at:time-4,kind:'help',status:'awaiting-review',location:null}};
 const peer={cid:'fixture-caller-role',policeCall:{at:time-9,number:19,kind:'property',location:{room:'street'}}};
 const station={sector:1,open:true,sealed:false,city:0,staff:[uid],owner:null};
 const state={now:time,people:{[uid]:worker,[visitor]:peer},firms:[null,station]};
 const read=async (presence,override=worker,actor=uid)=>{
  let used=0;
  const result=await law.read({prepare(sql){
    used++;ok(sql.startsWith('SELECT room,x,y,alias FROM society_presence WHERE actor=?'),'exact existing read-only fixture presence');
    return {bind(who){return {first:()=>who===actor&&presence?{room:presence,x:0,y:0,alias:'fixture-scene'}:null}}};
   }},{...state,people:{...state.people,[uid]:override}},actor,{worldMs:time,paused:false},true);
  ok(used>0,'existing read exercised');return result
 };
 const oldAllowed=await read(room),oldGone=await read('street'),oldEnded=await read(room,{...worker,work:{...worker.work,done:true}});
 eq(oldAllowed.reviewQueue?.map(x=>x.reason),['财物纠纷'],'real original game-only queue');
 ok(!oldGone.reviewQueue&&!oldEnded.reviewQueue,'exact old read service withholds queue at no scene or shift ended');
 eq(oldAllowed.call,oldGone.call,'own history unaffected by leaving');eq(oldAllowed.call,oldEnded.call,'own history unaffected by shift loss');
 function node(tag,t='',attrs={}){
  return {tag,textContent:t,attrs:{...attrs},hidden:attrs.hidden!==undefined,disabled:false,open:false,children:[],listeners:{},
   setAttribute(k,v){this.attrs[k]=v},append(...q){this.children.push(...q)},replaceChildren(){this.children=[]},
   addEventListener(type,fn){this.listeners[type]=fn},showModal(){this.open=true},close(){this.open=false;this.listeners.close?.({})},
   get id(){return this.attrs.id??''},remove(){this.removed=true},get entries(){return [this,...this.children.flatMap(v=>v.entries)]}
  }
 }
 function setup(s,{initial=oldAllowed,startAt=room,startWorker=worker,known=true,hold=false}={}){
  const document={createElement:name=>node(name)},reads=[],writes=[],scope='fixture-same-life-world';
  const link=node('a','手机'),dialog=node('dialog','',{id:'streetPhoneDialog'}),frame=node('iframe');
  let currentRoom=startAt,me=startWorker,confirmed=known;
  const install=new Function('document',
   cut(s.pocket,'export const mapPoliceReasons=','// Only disclosure and UI focus. Never cancel a walk').replaceAll('export ','')+
   '\nreturn installWorld63Phone;')(document);
  const hook=new Function('env',
   'const {roomKey,address,society,world63OwnerPlay,mapEntryPainted,installWorld63Phone,$,online,fetch,button}=env;\n'+
   cut(s.map,'const world63Phone=world63OwnerPlay?installWorld63Phone({','\n\n$(\'streetPhone\').onclick=async()=>{')+
   '\nreturn world63Phone;');
  const render=hook({roomKey:()=>currentRoom,address,world63OwnerPlay:true,mapEntryPainted:true,installWorld63Phone:install,
   $:id=>({world63PhoneLink:link,streetPhoneDialog:dialog,streetPhoneFrame:frame})[id],
   society:{tradeSnapshot:()=>({me,firms:[null,station],paused:false}),sessionRejected:()=>false,visualReturnScope:()=>scope,
    pedestrianIntentIdentity:()=>confirmed?{cid:me.cid,scope}:null,live:()=>true,compete:()=>{writes.push('submit');throw Error('no new requests or writes')}},
   online:{refresh:()=>{writes.push('scene');throw Error('no real scene operation')}},
   fetch:(path,opts)=>{ok(path==='/api/world/world63/society?feed=police'&&opts.cache==='no-store','original in-memory read fixture');
    return new Promise(resolve=>{reads.push(()=>resolve({ok:true,json:async()=>initial}));if(!hold)reads.at(-1)()})},
   button:(title,click)=>Object.assign(node('button',title),{click})
  });
  const wait=async()=>{for(let i=0;i<6;i++)await Promise.resolve()};
  const view=id=>dialog.entries.find(x=>x.id===id);
  return {render,wait,writes,reads,
   open(){link.listeners.click({preventDefault(){}})},leave(){currentRoom='street';render()},returnRoom(){currentRoom=room;render()},
   end(){me={...me,work:{...me.work,done:true}};render()},proof(v){confirmed=v;render()},release:()=>reads.at(-1)?.(),
   desk:()=>view('world63OnDutyReview'),receipt:()=>view('world63PoliceReceipt')};
 }
 const noMore=p=>{eq(p.reads.length,1,'no extra in-memory adapter reads');eq(p.writes,[],'no outbound game or real-world operation')};
 const hasOwn=p=>{eq(p.receipt().hidden,false,'personal history remains readable');ok(p.receipt().textContent.startsWith('请求协助 · '),'existing personal result')};
 const gone=p=>{eq(p.desk().hidden,true,'old duty rows should not remain visible');eq(p.desk().children.length,0,'old duty nodes removed');hasOwn(p);noMore(p)};
 const tests=[
  ['leaving known game review room removes only the old summary; returning cannot re-show the discarded old queue',async s=>{
   const p=setup(s);p.open();await p.wait();eq(p.desk().hidden,false,'initial existing authorized fixture desk view');
   p.leave();gone(p);p.returnRoom();gone(p)
  }],
  ['same role and game room with existing shift now ended clears stale desk but keeps the previously read personal receipt',async s=>{
   const p=setup(s);p.open();await p.wait();eq(p.desk().hidden,false,'eligible initial');p.end();gone(p)
  }],
  ['original read arrives after known scene loss: only the old duty content is withheld',async s=>{
   const p=setup(s,{hold:true});p.open();p.leave();p.release();await p.wait();gone(p)
  }],
  ['existing ordinary player own history and active authorized desk unchanged',async s=>{
   const plain=setup(s,{initial:oldGone,startAt:'street'});plain.open();await plain.wait();gone(plain);
   const duty=setup(s);duty.open();await duty.wait();eq(duty.desk().hidden,false,'accepted duty marker retained');
   ok(duty.desk().children.some(v=>v.textContent.includes('财物纠纷')),'uses the original queue row');
   hasOwn(duty);noMore(duty)
  }],
  ['without existing ordinary verified game-role evidence the old duty queue is removed, not restored by the local proof alone',async s=>{
   const p=setup(s);p.open();await p.wait();p.proof(false);gone(p);p.proof(true);gone(p)
  }],
  ['mixed old map/pocket preserve the previous behavior rather than silently claiming the patch',async _=>{
   for(const s of [{map:baseline.map,pocket:candidate.pocket},{map:candidate.map,pocket:baseline.pocket}]){
    const p=setup(s);p.open();await p.wait();eq(p.desk().hidden,false,'old legitimate view on a mixed bundle');
    p.leave();eq(p.desk().hidden,false,'both new modules are required for the display change');noMore(p);
   }
  }]
 ];
 const output={order};
 for(const [key,version] of [['old',baseline],['next',candidate]]){
  const entries=[];for(const [name,t] of tests){try{await t(version);entries.push({name,passed:true})}catch(e){entries.push({name,passed:false,error:e.message})}}
  output[key]={passed:entries.filter(q=>q.passed).length,n:entries.length,entries};
 }
 return output
}

const manifest=JSON.parse(readFileSync(new URL('./r136-game-desk-left-scene-display-preflight.json',import.meta.url),'utf8'));
const input=process.env.XILE_EXACT_R136_WORKER;
if(!input)throw Error('Set XILE_EXACT_R136_WORKER to the exact extracted Worker module');
const raw=readFileSync(input,'utf8'),hash=s=>createHash('sha256').update(s).digest('hex');
assert.equal(hash(raw),manifest.workerSha256);
const decode=(path,sha)=>{
 const matches=Array.from(raw.matchAll(new RegExp('"'+path.replaceAll('.','\\.')+'"\\s*:\\s*"([A-Za-z0-9+/=]+)"','g')));
 assert.equal(matches.length,1,path);
 const source=gunzipSync(Buffer.from(matches[0][1],'base64')).toString('utf8');
 assert.equal(hash(source),sha,path);
 return source;
};
const [a,b]=manifest.assets,baseline={map:decode(a.path,a.before),pocket:decode(b.path,b.before)},hunks={map:a.hunks,pocket:b.hunks};
const patch=(s,h)=>h.reduce((t,m)=>{assert.equal(t.split(m.before).length,2);return t.replace(m.before,m.after)},s);
const candidate={map:patch(baseline.map,hunks.map),pocket:patch(baseline.pocket,hunks.pocket)};
assert.equal(hash(candidate.map),a.after);assert.equal(hash(candidate.pocket),b.after);
const resolve=(start,end)=>{
 const i=raw.indexOf(start),j=raw.indexOf(end,i+start.length);
 assert.ok(i>=0&&j>i,start);return raw.slice(i,j)
};
const jobs=decode(manifest.otherVerifiedAsset.path,manifest.otherVerifiedAsset.sha);
const workerBits={v8:resolve('function v8(','function '),k8:resolve('async function k8(','var r4=')};
test('exact role/scene callback and legal queue rendering after known eligibility loss',async t=>{
 const out=await runDutyReviewSceneProof({baseline,candidate,hunks,workerBits,jobs,priorCancel:manifest.compatibility.priorCancel});
 assert.equal(out.old.passed,2);
 for(const entry of out.next.entries)await t.test(entry.name,()=>assert.equal(entry.passed,true,entry.error));
});
test('whole source modules parse without executing an official site',()=>{
 for(const s of [...Object.values(baseline),...Object.values(candidate)])new SourceTextModule(s)
});
