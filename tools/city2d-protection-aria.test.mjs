import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {sceneCondition} from '../development/society/player-scene-condition.mjs';

const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const source=read('../site/city2d-scene-condition.js'),html=read('../site/open-world.html');
const h=JSON.parse(read('../development/release/r134-protection-aria-preflight.json')).hunk;
assert.equal(source.split(h.new).length,2);
const old=source.replace(h.new,h.old);
const actualNames=new Map(Array.from(html.matchAll(/<meter data-vital="([^"]+)"[^>\r\n]* aria-label="([^"]+)"/g),m=>[m[1],m[2]]));
assert.equal(actualNames.get('shield'),'护盾值（含防具）','start from the real shipped map meter name');

function fixture(code,scope='b'.repeat(64)){
 const {bindSceneCondition,bindWornProtection}=new Function(
  code.replace(/^export /gm,'')+'\nreturn {bindSceneCondition,bindWornProtection};'
 )();
 const injury={hidden:true,textContent:''},meters=new Map();
 for(const [key,name] of actualNames){
  const attrs=new Map([['aria-label',name]]),value={textContent:''};
  meters.set(key,{value:0,writes:0,dataset:{vital:key},label:value,
   parentElement:{hidden:true,querySelector:()=>value},
   getAttribute:name=>attrs.get(name),
   setAttribute(name,value){attrs.set(name,value);this.writes++}
  });
 }
 const backing={hidden:true,textContent:''};
 const hud=bindSceneCondition({hidden:true,querySelectorAll:()=>meters.values(),querySelector:()=>injury}),bag=bindWornProtection(backing);
 return {render(projection){hud(projection);bag.update({me:{sceneCondition:projection}},scope)},
  meters,backing,injury,
  shield:()=>meters.get('shield').getAttribute('aria-label'),
  value:key=>meters.get(key).label.textContent
 };
}
const gameMs=1700000000000;
function condition(gear){
 return sceneCondition({fitness:50,health:100,vitals:{natural:22,...(gear?{protection:gear}:{})}},gameMs);
}

test('old no-gear HUD name contradicts ordinary backpack, fixed name does not infer protection from natural shield',()=>{
 const original=fixture(old),fixed=fixture(source),snapshot=condition();
 for(const v of [original,fixed]){
  v.render(snapshot);
  assert.equal(v.backing.hidden,true);
  assert.equal(v.value('shield'),'22/30');
  assert.equal(v.value('health'),'100/100');
 }
 assert.equal(original.shield(),'护盾值（含防具）');
 assert.equal(fixed.shield(),'护盾值');
 assert.equal(fixed.value('protection'),'');
});

test('same original gear positive and exhausted match the backpack without changing capacity or the label on re-render',()=>{
 const object={key:'virtual-fixture-existing-armor',max:12,durability:7},fixed=fixture(source);
 fixed.render(condition(object));
 assert.equal(fixed.shield(),'护盾值（含防具）');
 assert.equal(fixed.value('shield'),'29/42');
 assert.equal(fixed.value('protection'),'7/12');
 assert.equal(fixed.backing.textContent,'已穿戴防具 · 耐久 7/12');

 const exhausted=condition({...object,durability:0});
 fixed.render(exhausted);
 const shield=fixed.meters.get('shield'),writes=shield.writes;
 assert.equal(fixed.shield(),'护盾值（防具耐久耗尽）');
 assert.equal(fixed.value('shield'),'22/42','already-defined maximum is unchanged');
 assert.equal(fixed.value('protection'),'0/12');
 assert.equal(fixed.backing.textContent,'已穿戴防具 · 耐久 0/12 · 已耗尽，不再提供额外护盾');
 for(let i=0;i<10;i++)fixed.render(structuredClone(exhausted));
 assert.equal(shield.writes,writes,'equal accepted readings do not rewrite the name');
 fixed.render(condition());
 assert.equal(fixed.shield(),'护盾值');
 assert.equal(fixed.backing.hidden,true);
 assert.equal(fixed.value('health'),'100/100');
 assert.equal(fixed.injury.hidden,true);
});

test('invalid game protection is not shown and valid durability never takes a tier from extra unverified fields',()=>{
 const f=fixture(source),bad=condition({key:'bad-virtual-record',max:12,durability:13,tier:5,slot:'head'});
 assert.equal(bad.protection,undefined);
 f.render(bad);
 assert.equal(f.shield(),'护盾值');
 assert.equal(f.backing.hidden,true);
 const valid=condition({key:'existing-virtual-item',max:12,durability:1,tier:5,slot:'head'});
 assert.deepEqual(valid.protection,{value:1,max:12});
 f.render(valid);
 assert.equal(f.shield(),'护盾值（含防具）');
 assert.equal(f.backing.textContent,'已穿戴防具 · 耐久 1/12');
});
