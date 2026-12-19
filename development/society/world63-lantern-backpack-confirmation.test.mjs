// Isolated original game backpack and a borrowed paper lantern; legitimate
// UI requests only. This closes a confusing stale UI, not a server-auth path.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {create,act} from './model.mjs';
import {guest,sandbox} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {counters,loanItemName,cabinetVisit,industries} from '../../site/city2d-jobs.js';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const code=read('../../site/city2d-pocket.js'),society=read('../../site/city2d-society.js');
function part(s,a,b){
 const i=s.indexOf(a),j=s.indexOf(b,i+a.length);
 assert.ok(i>=0&&j>i,a);return s.slice(i,j)
}
const render=part(code,' function renderMapBag(){',' const officialUse=createOfficialBackpackUse();');
const noticeAndSave=part(code,' function notice(message){',' async function select(item){');
const settleGet=part(society,'   if(res.status===401){sessionRejected=true;', '   if(!command&&result.me&&typeof result.visualReturnScope');
const catchRead=part(society,'  }catch(e){\n   if(world63OwnerPlay)showCommunications(false);','  }finally{');

const now=1700000000000,origin='https://test-paper-lantern.invalid',api='/api/world/world63/society';
async function game(t){
 const env=sandbox(),{db,XILE_DB}=env;t.after(()=>db.close());
 const user=await guest(db),s=create(now);
 act(s,user.id,{type:'stride',run:false});Object.assign(s.people[user.id],{cid:'fictional-lantern-owner',generation:2});
 let down=false,sequence=0;
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>{
   if(down)throw Error('test-only unavailable clock');
   return Response.json({worldMs:now,motionMs:1500,rate:1.5,paused:false,protocol:'world63-dual-phase-v1',revision:3})
  }}});
 await XILE_DB.batch([XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(
  '','national-initial-world.formal.v1','initial-national-world',0,1,now-60_000),...writeState(XILE_DB,s,1)]);
 const app=world63OwnerEntry({});
 const call=(cmd,suffix='')=>app.fetch(new Request(origin+api+suffix,{
  headers:{Origin:origin,Cookie:'__Host-xile_session='+user.token,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json'},
  ...(cmd?{method:'POST',body:JSON.stringify(suffix?cmd:{...cmd,request:'lantern-proof-'+(++sequence)})}:{})
 }),env);
 async function send(cmd,suffix=''){
  const r=await call(cmd,suffix),v=await r.json();assert.equal(r.status,200,v.error);return v
 }
 await send({room:'district-0-0:1',x:166,y:236},'/presence');
 const borrowed=await send({type:'counter',firm:0,choice:'borrowTool',tool:'lantern'});
 assert.equal(borrowed.me.carried.tool,'lantern');
 await send({type:'packObject',firm:0,ticket:borrowed.me.carried.ticket,packed:true});
 return {send,call,down:on=>{down=on},head:()=>readState(XILE_DB),
  funds:()=>db.prepare('SELECT deposit FROM bank_accounts ORDER BY user_id').all()};
}
function node(textContent=''){
 return {textContent,children:[],isConnected:true,
  append(...parts){for(const p of parts){p.isConnected=true;this.children.push(p)}},
  replaceChildren(){for(const p of this.children)p.isConnected=false;this.children=[]},
  querySelector(){return null},
  get childElementCount(){return this.children.length}};
}
function mount(g,frame){
 const panel=node(),mapItems=node(),equip=node(),publicKit=node(),intro=node();
 const calls=[],tells=[];
 const ctx={official:true,dialog:{open:true,querySelector:kind=>kind==='p'?intro:null},localEnabled:true,
  data:frame,visualReturnScope:frame.visualReturnScope,document:{hidden:false},sheet:{open:false},key:'',
  counters,loanItemName,cabinetVisit,industries,counts(){},mapBackpackRows:()=>[],
  equipment:equip,mapItems,publicKit,toolsTitle:node(),list:node(),
  make:(curr,tag,label)=>{const x=node(label);curr.append(x);return x},
  useButton:(host,text,onclick,disabled)=>{const x=Object.assign(node(text),{onclick,disabled});host.append(x);return x},
  free:()=>true,atCounter:()=>false,catalogue:()=>node(),syncOwnerEquipment(){},supplies(){},
  tell:v=>tells.push(v),pondHint:panel,
  world63OwnerPlay:true,notice:{},status:{},boardingIssue:'',npcAgeOrigin:null,ownerEquipmentLastRead:-Infinity,
  showCommunications(){},departureIssue:()=>'',body:{querySelector:()=>null},ownerLease:{epoch:()=>0,suspend(){}},
  ambientRoadClock:{observe(){}},incident:{error(){}},cab:{active:()=>false}};
 ctx.state=()=>ctx.data;ctx.officialIdentity=()=>ctx.visualReturnScope;
 ctx.post=async cmd=>{calls.push(cmd);const result=await g.send(cmd);ctx.data=result;return result};
 const failure=new Function('f','with(f){return async res=>{const command=undefined,issuedGearEpoch=0;let admissionReceived=false;try{\n'+settleGet+'\n'+catchRead+'\n}}}')(ctx);
 const update=new Function('f','with(f){let saving=false;'+noticeAndSave+render+'\nreturn renderMapBag;}')(ctx);
 update();
 return {ctx,calls,tells,intro,update,failed:failure,
  action:label=>equip.children.find(b=>b.textContent===label),
  refresh:s=>{ctx.data=s;ctx.visualReturnScope=s.visualReturnScope;update()}};
}

test('the original failed refresh leaves a stale lantern action which must explain no change without a POST',async t=>{
 const g=await game(t),s=await g.send(),u=mount(g,s),before=await g.head(),money=g.funds();
 const take=u.action('拿到手里');assert.ok(take&&!take.disabled);
 g.down(true);const failure=await g.call();assert.equal(failure.status,503);
 await u.failed(failure);
 assert.equal(u.ctx.visualReturnScope,null);assert.equal(u.ctx.data,s);
 // Service recovered underneath the page, but this particular dialog has
 // not had a successful role read since the real failed response.
 g.down(false);await take.onclick();
 assert.equal(u.calls.length,0,'the original path sent one valid packObject command before role re-verification');
 assert.deepEqual(await g.head(),before);assert.deepEqual(g.funds(),money);
 assert.match(u.intro.textContent,/角色状态未确认.*纸灯笼未变动/);
 assert.equal(u.tells.length,0)
});

test('ordinary confirmed role still takes out and puts away the original recorded lantern exactly once each',async t=>{
 const g=await game(t),start=await g.send(),u=mount(g,start),before=g.funds();
 await u.action('拿到手里').onclick();
 assert.equal(u.calls.length,1);assert.equal((await g.send()).me.carried.packed,false);
 const r=u.action('收进背包');assert.ok(r&&!r.disabled);
 await r.onclick();
 const after=await g.send();
 assert.equal(u.calls.length,2);assert.equal(after.me.carried.packed,true);
 assert.equal(after.me.carried.ticket,start.me.carried.ticket);
 assert.deepEqual(g.funds(),before);
 assert.match(u.tells[0],/已拿回手里/);assert.match(u.tells[1],/仍保留原领用记录/)
});
