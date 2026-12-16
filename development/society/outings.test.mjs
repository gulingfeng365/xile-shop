import {test} from 'node:test';
import assert from 'node:assert/strict';
import {act,advance,create,view,quote} from './model.mjs';
import {second} from '../../site/city2d-routine.js';
import {participantsNear} from './armory-impact.mjs';
const street={room:'street',x:160,y:200};
const begin=3600000;
const command=(s,op,extra={},point=street,actor='me')=>act(s,actor,{type:'outing',op,resident:'ginkgo-0',...extra},null,point);
test('Nearby lunch buys one real unit, holds position once and persists a personal memory',()=>{
 const s=create(begin),f=s.firms[6],price=quote(f),cash=f.cash,stock=f.stock;
 const read=()=>participantsNear(s,street).find(n=>n.id==='ginkgo-0');
 const before=read();
 assert.throws(()=>command(s,'meal',{vendor:6,price:1}),/价格/);
 assert.equal(command(s,'meal',{vendor:6,price}),-price);
 assert.equal(f.cash,cash+price);
 assert.equal(f.stock,stock-1);
 assert.throws(()=>command(s,'meal',{vendor:6,price}),/一起吃过/);
 advance(s,s.now+6*second);
 assert.equal(read().x,before.x);
 assert.equal(read().y,before.y);
 assert.equal(read().activity,'一起吃饭');
 assert.equal(view(s,'other').routines['ginkgo-0'].label,'一起吃饭');
 assert.equal(view(s,'other').me.streetBonds,undefined);
 assert.throws(()=>command(s,'interrupt',{},street,'other'),/在忙/);
 advance(s,begin+65*second);
 assert.deepEqual(view(s,'me').routines,{});
 assert.match(view(s,'me').me.streetBonds['ginkgo-0'].memory,/面包/);
});
test('Pausing, an apology and meeting at the destination alter trust and do not pay twice',()=>{
 const s=create(begin);
 command(s,'interrupt');
 const bond=s.people.me.streetBonds['ginkgo-0'];
 assert.ok(bond.trust<0);
 command(s,'sorry');
 advance(s,begin+7*second);
 command(s,'chat');
 advance(s,begin+13*second);
 command(s,'walk');
 assert.ok(s.people.me.outing);
 assert.throws(()=>command(s,'arrive'),/抵达/);
 advance(s,begin+42*second);
 const point={room:'street',x:640,y:520};
 command(s,'arrive',{},point);
 assert.throws(()=>command(s,'arrive',{},point),/同行/);
 assert.match(bond.memory,/银行/);
});
test('No off-site errands, anonymous impostors or duplicate bookings',()=>{
 const s=create(begin);
 assert.throws(()=>command(s,'chat',{}, {...street,x:800}),/走远/);
 assert.throws(()=>command(s,'chat',{resident:'fake'}),/街坊/);
 command(s,'walk');
 advance(s,s.now+4*second);
 assert.throws(()=>command(s,'walk'),/同行/);
 advance(s,s.now+112*second);
 assert.equal(s.people.me.outing,undefined);
 assert.match(s.people.me.history[0],/独自/);
});
test('Sharing a portion requires proximity and consent and never debits the shop twice',()=>{
 const s=create(begin),f=s.firms[6];
 const price=quote(f);
 assert.throws(()=>command(s,'share'),/分餐/);
 assert.equal(act(s,'me',{type:'shop',firm:6,price}),-price);
 act(s,'me',{type:'divideMeal'});
 const p=s.people.me,cash=f.cash,stock=f.stock,energy=p.energy;
 assert.throws(()=>command(s,'share',{}, {...street,x:800}),/走远/);
 command(s,'interrupt');
 assert.equal(command(s,'share'),0);
 assert.equal(p.servings,2);
 command(s,'sorry');
 assert.throws(()=>command(s,'share'),/在忙/);
 assert.equal(p.servings,2);
 advance(s,begin+7*second);
 assert.equal(command(s,'share'),0);
 assert.equal(p.servings,1);
 assert.equal(p.energy,energy);
 assert.equal(f.cash,cash);
 assert.equal(f.stock,stock);
 assert.match(p.streetBonds['ginkgo-0'].memory,/餐点/);
 assert.throws(()=>command(s,'meal',{vendor:6,price}),/一起吃过/);
 assert.throws(()=>command(s,'share'),/一起吃过/);
 act(s,'me',{type:'eatServing'});
 assert.equal(p.energy,energy+18);
 assert.equal(p.servings,0);
});
import {householdContact,identity,populationPerBlock} from '../../site/city2d-routine.js';
import {wards} from '../../site/city2d-atlas.js';
test('Household contacts resolve to different, real identities across all ten cities',()=>{
 for(const w of wards)for(let i=0;i<populationPerBlock;i++){
  const p=identity('local-'+w.i+'-'+w.j+'-'+i);
  const to=householdContact(p);
  assert.equal(p.city,to.city);
  assert.notEqual(p.id,to.id);
  assert.deepEqual([p.i,p.j],[to.i,to.j])
 }
 assert.equal(householdContact(identity('civic-34')),undefined)
});
test('A note changes two personal memories only on face-to-face delivery',()=>{
 const s=create(begin);
 command(s,'promise');
 const p=s.people.me,letter=p.letter;
 assert.equal(letter.to,'ginkgo-1');
 assert.throws(()=>command(s,'deliver'));
 assert.equal(view(s,'stranger').me.letter,undefined);
 const pos={x:0,y:0,room:'street'};
 assert.throws(()=>command(s,'deliver',{resident:letter.to},pos));
 for(let i=0;i<216;i++){
  const here=participantsNear(s,street).find(q=>q.id===letter.to);
  if(here){command(s,'deliver',{resident:letter.to},here);break}
  advance(s,s.now+second)
 }
 assert.equal(p.letter,undefined);
 for(const k of [letter.from,letter.to])assert.equal(p.streetBonds[k].trust,1);
 assert.equal(p.streetBonds[letter.from].souvenir,letter.answer);
 assert.throws(()=>command(s,'promise'));
 assert.throws(()=>command(s,'deliver',{resident:letter.to}))
});
