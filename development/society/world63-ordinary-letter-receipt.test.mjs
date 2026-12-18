// Isolated original in-game household errand -> authorized read of its
// recorded outcome. No real messages, accounts, network or external service.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {create,act} from './model.mjs';
import {guest,sandbox} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {participantsNear} from './armory-impact.mjs';
import {householdNote,identity,locate} from '../../site/city2d-routine.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';

const map=expand(region(simulate(0)),0,()=>{});
const api='/api/world/world63/society',origin='https://fictional-neighbor-errand.invalid',now=1700000000000;
const view=readFileSync(new URL('../../site/city2d-society.js',import.meta.url),'utf8');
const start=view.indexOf("   if(me.letterJournal?.length){"),end=view.indexOf('   if(me.routineSightings?.length){',start);
assert.ok(start>=0&&end>start);
const mount=new Function('me','format','card','el',view.slice(start,end));
function ownCards(r){
 const cards=[];
 mount(r.me,{format:ms=>new Date(ms).toISOString()},(title,description)=>{
  const c={title,description,lines:[]};cards.push(c);return c
 },(c,tag,text)=>{assert.equal(tag,'p');c.lines.push(text)});
 return cards
}
function position(s,id){
 const candidate=identity(id),p=candidate&&locate(map,candidate,now,s.firms,s.routines??{},true);
 if(!p?.room||!Number.isFinite(p.x)||!Number.isFinite(p.y))return null;
 const spot={room:p.room,x:Math.round(p.x),y:Math.round(p.y)};
 return participantsNear(s,spot).some(q=>q.id===id)?spot:null
}
function chooseHousehold(s){
 map.syncFronts(s.firms);
 for(const id of [...Array.from({length:9},(_,i)=>'ginkgo-'+i),...Array.from({length:24},(_,i)=>'civic-'+i)]){
  const resident=identity(id),proposal=resident&&householdNote(resident,now);
  if(!proposal)continue;
  const sender=position(s,id),recipient=position(s,proposal.to);
  if(sender&&recipient)return {sender,recipient,proposal}
 }
 throw Error('Fixture did not locate two existing NPCs in the real routine geometry')
}

async function fixture(t,rows){
 const env=sandbox(),{db,XILE_DB}=env;t.after(()=>db.close());
 const player=await guest(db),other=await guest(db),state=create(now);
 for(const [i,u] of [player,other].entries()){
  act(state,u.id,{type:'stride',run:false});Object.assign(state.people[u.id],{cid:'fixture-current-errand-role-'+i,generation:2});
 }
 if(rows)state.people[player.id].letterJournal=rows;
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,motionMs:2400,rate:1.5,paused:false,
   protocol:'world63-dual-phase-v1',revision:3})}});
 await XILE_DB.batch([XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(
  '','national-initial-world.formal.v1','initial-national-world',0,1,now-60_000),...writeState(XILE_DB,state,1)]);
 const entry=world63OwnerEntry({});
 async function send(u=player,suffix='',command){
  const res=await (command?entry:world63OwnerEntry({})).fetch(new Request(origin+api+suffix,{
   headers:{Origin:origin,Cookie:'__Host-xile_session='+u.token,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json'},
   ...(command?{method:'POST',body:JSON.stringify(command)}:{})}),env);
  const ans=await res.json();assert.equal(res.status,200,JSON.stringify(ans.error));assert.match(res.headers.get('Cache-Control'),/no-store/);
  return ans
 }
 const head=()=>readState(XILE_DB),funds=()=>db.prepare('SELECT user_id,deposit FROM bank_accounts ORDER BY user_id').all();
 return {player,other,send,head,funds,db};
}

test('the real original NPC errand is recorded once and re-read only by the same ordinary role’s private game view',async t=>{
 const f=await fixture(t),start=await f.head(),money=f.funds(),who=chooseHousehold(start.state),before=await f.send();
 assert.deepEqual(ownCards(before),[]);
 await f.send(f.player,'/presence',who.sender);
 const promised=await f.send(f.player,'',{type:'outing',op:'promise',resident:who.proposal.from,request:'fixture-errand-promise-001'});
 assert.equal(promised.me.letter.to,who.proposal.to);assert.deepEqual(ownCards(promised),[]);
 await f.send(f.player,'/presence',who.recipient);
 const delivery={type:'outing',op:'deliver',resident:who.proposal.to,request:'fixture-errand-delivery-001'};
 const result=await f.send(f.player,'',delivery);assert.equal(result.replay,false);
 const saved=await f.head(),receipt=saved.state.people[f.player.id].letterJournal[0];
 assert.equal(receipt.status,'delivered');assert.equal(receipt.from,who.proposal.from);
 const [restored,outsider]=await Promise.all([f.send(),f.send(f.other)]);
 assert.equal(restored.me.cid,before.me.cid);assert.equal(restored.me.generation,before.me.generation);
 assert.equal(restored.visualReturnScope,before.visualReturnScope);
 assert.equal(restored.me.letter,undefined);assert.equal(restored.me.letterJournal.length,1);
 const [card]=ownCards(restored);assert.equal(card.lines.length,1);assert.match(card.lines[0],/已转告$/);
 assert.deepEqual(Object.keys(restored.me.letterJournal[0]).sort(),['at','by','name','status']);
 assert.ok(!card.lines[0].includes(who.proposal.line));assert.equal(outsider.me.letterJournal,undefined);
 assert.equal((await f.head()).version,saved.version,'authorized re-read is not a new delivery');
 assert.equal((await f.send(f.player,'',delivery)).replay,true);
 assert.equal((await f.head()).version,saved.version);assert.deepEqual(f.funds(),money);
});

test('a partial or impossible saved row cannot manufacture withdrawal or suppress a valid participant record',async t=>{
 const complete={from:'ginkgo-0',to:'ginkgo-1',by:'合成街坊甲',name:'合成街坊乙',at:now-10,status:'withdrawn'};
 const f=await fixture(t,[
  {from:'ginkgo-2',to:'ginkgo-3',by:'待核对',name:'未确认',at:now-9,status:'pending'},
  {...complete,at:8640000000000001},complete,{...complete},
  {...complete,at:now-8,status:'delivered'},{...complete,at:now-8,status:'withdrawn'}
 ]);
 const reply=await f.send(),rows=reply.me.letterJournal;
 assert.deepEqual(rows,[{by:complete.by,name:complete.name,status:'withdrawn',at:complete.at}]);
 assert.match(ownCards(reply)[0].lines[0],/已告知无法代转$/);
 assert.equal((await f.head()).state.people[f.player.id].letterJournal.length,6);
});
