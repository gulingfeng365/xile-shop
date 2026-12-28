import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import settlements from '../../../design/world/settlements.json' with {type:'json'};
import {streetHtml} from './national-street.mjs';

function view(rows){
 const html=streetHtml(rows);
 const elements={};
 function getElementById(id){
  return elements[id]??={value:'',children:[],replaceChildren(...children){this.children=children},
   append(...nodes){this.children.push(...nodes)}};
 }
 const canvas={fillRect(){},arc(){},beginPath(){},fill(){},fillText(){}};
 getElementById('clock').value='465';
 getElementById('stage').getContext=()=>canvas;
 getElementById('data').textContent=html.match(/id="data">([^<]+)<\/script>/)[1];
 runInNewContext(html.match(/<script>([\s\S]+)<\/script>/)[1],{
  document:{getElementById,createElement:()=>({children:[],append(...nodes){this.children.push(...nodes)}}),querySelectorAll:()=>[]},
  Option:class{constructor(text){this.text=text}}
 });
 return elements;
}
const sample={...settlements[0],population:19,worked:11,bought:12,unmet:7,commuteLegs:22};

test('street export searches the complete settlement directory and shows totals for each selection',()=>{
 const rows=settlements.map(r=>({...r,worked:r.employed,bought:r.population,unmet:0,commuteLegs:2*r.employed}));
 const e=view(rows);
 assert.equal(e.list.children.length,18138);
 assert.equal(e.summary.children[0].children[1].textContent,'25,000,000');
 e.list.selectedIndex=18137;e.list.onchange();
 assert.equal(e.place.textContent,rows.at(-1).name);
 e.search.value=rows.at(-1).districtId;e.search.oninput();
 assert.equal(e.list.children.length,rows.filter(r=>r.districtId===rows.at(-1).districtId).length);
 e.search.value='zero-result-query';e.search.oninput();
 assert.equal(e.scene.hidden,true);
 assert.equal(e.summary.children[0].children[1].textContent,'0');
});

test('clock uses disjoint quarter cohorts, half-open shifts and a separate shopping window',()=>{
 const e=view([sample]);
 function at(m){e.clock.value=m;e.clock.oninput();return e.activity.textContent}
 assert.match(at(450),/上班途中 3 人/);
 assert.match(at(480),/在岗 3 人/);
 assert.match(at(659),/上班途中 2 人/);
 assert.match(at(660),/在岗 11 人/);
 assert.match(at(720),/在岗 8 人.*下班途中 3 人/);
 assert.match(at(930),/在岗 0 人.*无通勤/);
 assert.match(at(1080),/购餐 12 份/);
 assert.doesNotMatch(at(1140),/购餐/);
 const actual=view([{...sample,shifts:[1,0,0,10]}]);
 assert.match(actual.activity.textContent,/上班途中 1 人/);
 assert.throws(()=>view([{...sample,shifts:[0,0,0,1]}]));
});

test('only aggregate fields cross into HTML and settlement labels stay inert',()=>{
 const html=streetHtml([{...sample,name:'</script><img onerror=alert(1)>',secret:'private-account'}]);
 assert.ok(!html.includes('<img')&&!html.includes('private-account'));
 assert.throws(()=>streetHtml([sample,sample]));
 assert.throws(()=>streetHtml([{...sample,worked:25}]));
});
