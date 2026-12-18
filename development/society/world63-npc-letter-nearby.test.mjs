import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

// Menu evidence only. Cases use synthetic NPC identifiers and an inert post
// recorder. The test cannot send a real outing, transfer or help request.
const map=readFileSync(process.env.XILE_MAP_SOURCE||new URL('../../site/city2d.js',import.meta.url),'utf8');
const day=readFileSync(process.env.XILE_EVERYDAY_SOURCE||new URL('../../site/city2d-everyday.js',import.meta.url),'utf8');
const routine=readFileSync(new URL('../../site/city2d-routine.js',import.meta.url),'utf8');
function slice(s,a,b){
 const i=s.indexOf(a),j=s.indexOf(b,i+a.length);
 assert.ok(i>=0&&j>i,a);
 return s.slice(i,j);
}
const generator=slice(map,"  if(selected?.activity&&group==='kind'){\n   const choice=errandChoice","\n  if(selected?.activity&&group==='kind')actions.push");
const canFind=slice(day,'  function current(){','\n  function gesture(');
const render=slice(day,'  const pairActions=[];',"\n  if(group.contest==='conflict')");
const chooseSource=slice(routine,'export function errandChoice(', '\n}')+'\n}';
const choose=Function('householdNote',chooseSource.replace(/^export /,'')+'\nreturn errandChoice;')(
 ()=>({date:1,name:'合成联络人',line:'测试口信'}));
const open=Function('ports',[
 "const {d,errandChoice}=ports;const people=()=>d.nearby,selected=people()[0],body={textContent:''};",
 "const groups=[{name:'kind'},{},{},{},{}],group=groups[0];",
 "const modal={open:true,close(){this.open=false}};",
 "const choices={append(){},contains(b){return pairActions.includes(b)}};",
 "const button=(label,activate)=>({textContent:label,disabled:false,activate});",
 "const post=command=>{d.posts.push(command);return Promise.resolve({me:{history:['synthetic receipt']}})};",
 "const tell=()=>{};function gestures(target){d.redraws.push({id:target?.id,stillNearby:people().some(p=>p.id===target?.id)})}",
 "const sceneActions=(group,selected)=>{const actions=[],data={now:1,me:{}};",
 generator,
 " return actions;};",
 canFind,render,
 "return {button:pairActions[0],modal};"
].join('\n'));
function fixture(){
 const npc=Object.freeze({id:'synthetic-npc-a',activity:'在场'});
 const d={nearby:[npc],posts:[],redraws:[]};
 const panel=open({d,errandChoice:choose});
 assert.match(panel.button.textContent,/^帮忙给/);
 return {d,panel};
}
test('same ordinary NPC remains a usable target',async()=>{
 const {d,panel}=fixture();
 await panel.button.activate({currentTarget:panel.button});
 assert.deepEqual(d.posts,[{type:'outing',op:'promise',resident:'synthetic-npc-a'}]);
 assert.deepEqual(d.redraws,[]);
});
test('a departed NPC cannot be helped through the stale button',async()=>{
 const {d,panel}=fixture();d.nearby=[];
 await panel.button.activate({currentTarget:panel.button});
 assert.deepEqual(d.posts,[]);
 assert.deepEqual(d.redraws,[{id:'synthetic-npc-a',stillNearby:false}]);
 assert.equal(panel.modal.open,true);
});
test('a newly nearby NPC is never substituted for the chosen NPC',async()=>{
 const {d,panel}=fixture();d.nearby=[Object.freeze({id:'synthetic-npc-b',activity:'在场'})];
 await panel.button.activate({currentTarget:panel.button});
 assert.deepEqual(d.posts,[]);
 assert.deepEqual(d.redraws,[{id:'synthetic-npc-a',stillNearby:false}]);
});
