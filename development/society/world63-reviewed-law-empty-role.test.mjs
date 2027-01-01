import test from 'node:test';
import assert from 'node:assert/strict';
import {act,create,view} from './model.mjs';
import {observeCase} from './statutes.mjs';
import {takeIntoCustody,progressLaw} from './armory-law.mjs';
import {personalLegalHistory} from './personal-legal-history.mjs';
import {createReviewedLawHud} from '../../site/city2d-law.js';
const now=1700000000000,subject='fixture-subject',witness='fixture-witness';
const spot={room:'street',x:10000,y:300,alias:'fixture-witness'};
test('actual existing nonviolent traffic-case accepted record through the authoritative game-law owner, confirmed HUD and automatic completion, scoped restore',()=>{
 const s=create(now);
 for(const id of [subject,witness])act(s,id,{type:'shop',firm:6,price:18});
 const P=s.people[subject];
 Object.assign(P,{cid:'fixture-subject-cid',generation:2});
 Object.assign(s.people[witness],{cid:'fixture-witness-cid',generation:3});
 const number=observeCase(s,subject,{...spot,alias:'fixture-other'},'redLight','合成非暴力交通事件');
 act(s,witness,{type:'legal',op:'report',number},null,spot);
 assert.equal(P.armory.case.stage,'dispatch');
 const scope='b'.repeat(64),render=createReviewedLawHud(),wanted={hidden:true,textContent:''},status={hidden:true,textContent:''};
 const paint=()=>render({snapshot:{...view(s,subject),visualReturnScope:scope},scope,expected:scope,accepted:true,wanted,status});
 paint();assert.equal(wanted.hidden,false);assert.match(status.textContent,/游戏内通缉/);
 // A temporary request can have no snapshot at all. It must not erase
 // the last confirmed case for the same exact identity.
 render({snapshot:null,scope,expected:scope,accepted:false,wanted,status});
 assert.equal(status.textContent,'本人案件状态待核验');
 const incomplete=JSON.parse(JSON.stringify({...view(s,subject),visualReturnScope:scope}));delete incomplete.me.armory;
 render({snapshot:incomplete,scope,expected:scope,accepted:true,wanted,status});
 assert.equal(status.textContent,'本人案件状态待核验');
 paint();assert.equal(wanted.hidden,false);
 // Use the same existing internal game owner that the normal approved
 // detention transition calls; no simulated operational weapon activity,
 // real-world locations or actual player interactions are performed.
 takeIntoCustody(s,P);assert.equal(P.armory.case.stage,'custody');
 paint();assert.equal(wanted.hidden,true);assert.equal(status.textContent,'游戏内行政拘留');
 const pBefore=personalLegalHistory(P);assert.ok(pBefore.some(x=>x.outcome==='detained'));
 // The established fictional owner advances an isolated valid event to
 // its already recorded completion point, with no altered sanction.
 s.now=P.armory.case.until;progressLaw(s);assert.ok(!P.armory.case);
 paint();assert.equal(status.textContent,'本人当前无在办羁押，既有记录保留');
 const ended=personalLegalHistory(P);assert.ok(ended.some(x=>x.category==='administrative'&&x.outcome==='completed'));
 assert.ok(ended.every(x=>Object.keys(x).sort().join(',')==='category,outcome,worldMs'));
 const restored=JSON.parse(JSON.stringify(P));assert.deepEqual(personalLegalHistory(restored),ended);
 const other=JSON.parse(JSON.stringify({...view(s,witness),visualReturnScope:'c'.repeat(64)}));
 assert.equal(Object.hasOwn(other.me,'armory'),false,'actual formal full clean role omits the untouched armory');
 console.log(JSON.stringify({otherOwnerShape:{cid:typeof other.me.cid,generation:other.me.generation,armoryType:typeof other.me.armory,casePresent:!!other.me.armory?.case}}));
 render({snapshot:other,scope:'c'.repeat(64),expected:'c'.repeat(64),accepted:true,wanted,status});
 assert.equal(wanted.hidden,true);assert.equal(status.hidden,true);
 assert.equal(status.textContent,'');
 render({snapshot:other,scope:'c'.repeat(64),expected:'c'.repeat(64),accepted:false,wanted,status});
 assert.equal(wanted.hidden,true);assert.equal(status.hidden,true);
 console.log(JSON.stringify({nonviolent:'accepted',wanted:'visible',custody:'visible',completed:'confirmed',history:'completed',reloadSame:true,otherPrivate:false}));
});
