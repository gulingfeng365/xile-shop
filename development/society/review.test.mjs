import assert from 'node:assert/strict';
import test from 'node:test';
import {create,act,advance,view} from './model.mjs';
import {findings} from './review.mjs';
import {shiftMs} from '../../site/city2d-jobs.js';
function city(violation=false){
 const s=create(0),go=(id,type,fields={})=>act(s,id,{type,caseId:1,...fields});
 go('chief','apply',{firm:0,role:0});s.people.chief.xp[0]=3;
 go('chief','apply',{firm:0,role:2});
 go('officer','apply',{firm:1,role:0});
 go('owner','found',{city:0,sector:6,name:'小圆面包'});
 if(violation)go('owner','evade',{firm:36});
 go('chief','order',{firm:36,formal:false,large:true});
 return {s,go,inspect:id=>view(s,id).cases[0],tick:n=>advance(s,n*shiftMs)}
}
test('pressure does not force compliance, real violations and abusive orders coexist',()=>{
 const {s,go,inspect,tick}=city(true);
 go('officer','reply',{choice:'要求补件'});
 assert.equal(inspect('chief').objection,'要求补件');
 go('chief','supplyFile');
 assert.ok(inspect('officer').grounds);
 go('officer','reply',{choice:'拒绝'});go('chief','insist');
 assert.equal(inspect('officer').reply,'');
 assert.equal(inspect('owner'),undefined);
 tick(4);assert.equal(inspect('officer').reply,'');
 go('officer','reply',{choice:'执行'});
 tick(5);assert.equal(s.firms[36].sealed,1);
 go('chief','standDown');assert.equal(s.firms[36].sealed,0);
 tick(7);assert.match(inspect('owner').result,/越权成立.*违规成立/);
 assert.equal(s.people.chief.suspended,true);
 assert.equal(s.firms[36].violations,0);
 assert.equal(JSON.stringify(view(s,'stranger')).includes('"chief"'),false)
});
test('recusal, withdrawal and limited fleet',()=>{
 const {go,inspect,tick}=city();
 go('colleague','apply',{firm:1,role:1});
 go('officer','recuse');
 assert.equal(inspect('officer'),undefined);
 assert.ok(inspect('colleague').agent);
 go('a','complain',{firm:4});go('b','complain',{firm:5});
 assert.throws(()=>go('c','complain',{firm:6}),/公务车/);
 go('chief','withdrawOrder');
 tick(1);assert.match(inspect('chief').result,/撤回/);
 assert.deepEqual(findings({proof:['签发文件','原始指令','补发文件']}).origins,['命令'])
});
test('a public correction limits harm but cannot destroy underlying records',()=>{
 const {s,go,inspect,tick}=city();
 go('journalist','apply',{firm:11,role:0});go('reviewer','apply',{firm:2,role:3});
 go('officer','reply',{choice:'联系记者'});
 assert.equal(inspect('owner'),undefined);
 go('journalist','publish');
 assert.throws(()=>go('journalist','correction'));
 go('reviewer','audit');go('journalist','correction');
 tick(3);assert.equal(s.firms[36].reputation,70);
 assert.ok(inspect('reviewer').proof.includes('采访材料'))
});
