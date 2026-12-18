import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from '../../society/preview.mjs';
import {world63OwnerEntry} from '../../society/world63-owner-entry.mjs';
import {create} from '../../society/model.mjs';
import {newBlankPlayer} from '../../society/player-shape.mjs';
import {national} from '../../../site/city2d-grid.js';

const raw=readFileSync(new URL('../../../site/city2d-society.js',import.meta.url),'utf8');
const desc=raw.split('\n').find(s=>s.includes("const rent=card('租住公寓'"));
const apply=raw.split('\n').find(s=>s.includes("button(rent,'租住七天'"));
assert.ok(desc&&apply,'use the actual rental card and original transaction button source');
const view=new Function('card','world63OwnerPlay','world63ReadOnly',desc+'\nreturn rent;');
const book=new Function('button','sync','list','rent',apply+'\nreturn apply;');

(national?test:test.skip)('the actual rental quote keeps the seven-day period and matches the original 60 debit',async t=>{
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 const who=await guest(env.db,100);
 const now=21600000,clock={worldMs:now,motionMs:0,rate:1.5,paused:false,revision:2,protocol:'world63-dual-phase-v1'};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const world=create(now);world.people[who.id]=newBlankPlayer();
 env.db.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").run(now);
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(world));
 const app=world63OwnerEntry({}),origin='https://isolated-rental-unit.invalid',route='/api/world/world63/society';
 const call=async body=>{
  const r=await app.fetch(new Request(origin+route,{
   ...(body?{method:'POST',body:JSON.stringify(body)}:{}),
   headers:{origin,'content-type':'application/json','X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+who.token}
  }),env);
  assert.equal(r.status,200,await r.clone().text());return r.json()
 };
 const before=await call();
 const card=(title,text)=>({title,text});
 assert.deepEqual(view(card,true,false),{title:'租住公寓',text:'七个游戏日 60 联邦币，预付后不自动续租。'});
 assert.equal(view(card,false,true).text,view(card,true,false).text);
 assert.equal(view(card,false,false).text,'七个游戏日 60 元，预付后不自动续租。');
 assert.equal((await call()).account.deposit,100,'reading or opening the quote never charges');
 const command=book((_panel,_label,click)=>click,value=>value,{value:'0'},{} )();
 assert.deepEqual(command,{type:'lease',unit:0});
 const rented=await call({...command,request:'rehearsal-rent-unit-1'});
 assert.equal(rented.account.deposit,before.account.deposit-60);
 assert.deepEqual(rented.me.lease,{city:0,unit:0,until:rented.tick+42});
 assert.equal(rented.firms[9].cash,before.firms[9].cash+60);
});
