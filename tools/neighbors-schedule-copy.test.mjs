import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';

const js=readFileSync(new URL('../site/neighbors.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../site/neighbors.html',import.meta.url),'utf8');
function openRoster(iso){
 const now=Date.parse(iso),nodes=new Map();
 const make=(id='')=>({
  id,dataset:{},children:[],listeners:{},hidden:true,textContent:'',href:'',
  append(...items){this.children.push(...items)},replaceChildren(...items){this.children=items},
  setAttribute(){},addEventListener(key,fn){this.listeners[key]=fn},
  querySelectorAll(){return []},focus(){}
 });
 const get=id=>{if(!nodes.has(id))nodes.set(id,make(id));return nodes.get(id)};
 const page={location:{search:'?player=NPC-002'},setInterval(){},addEventListener(){}};
 const sms=make(),call=make();sms.dataset.contactApp='sms';call.dataset.contactApp='calls';
 get('neighbors-contact-links').querySelectorAll=()=>[sms,call];
 const document={getElementById:get,createElement:()=>make(),createDocumentFragment:()=>make(),
  querySelector:selector=>get(selector.slice(1)),addEventListener(){}};
 vm.runInNewContext(js,{window:page,document,URLSearchParams,Date:class extends Date{static now(){return now}}});
 return {get,sms,call};
}
test('roster labels old schedule and facility pages without losing chat, SMS or phone',()=>{
 assert.match(html,/不代表开放世界的实时位置/);
 assert.match(html,/neighbors\.js\?v=roster-schedule-r117/);
 assert.doesNotMatch(html,/前往所在场所|谁在附近/);
 const at=openRoster('2026-12-18T08:35:00+08:00');
 assert.equal(at.get('neighbors-person-title').textContent,'麦穗气泡');
 assert.match(at.get('neighbors-person-place').textContent,/^旧街区日程 · 预计在喜乐便利店/);
 const place=at.get('neighbors-person-link');
 assert.equal(place.hidden,false);
 assert.equal(place.href,'/shop#shop');
 assert.equal(place.textContent,'打开喜乐便利店页面 ↗');
 assert.match(at.get('neighbors-roster-status').textContent,/^旧日程预计/);
 assert.equal(at.get('neighbors-contact-links').hidden,false);
 assert.equal(at.sms.href,'/phone?app=sms&npc=NPC-002');
 assert.equal(at.call.href,'/phone?app=calls&npc=NPC-002');
 const prompts=at.get('neighbors-prompts');
 assert.equal(prompts.children.length,5);
 prompts.children[0].listeners.click();
 assert.equal(at.get('neighbors-reply').hidden,false);
 assert.match(at.get('neighbors-reply').textContent,/^麦穗气泡：「/);
 const off=openRoster('2026-12-18T03:00:00+08:00');
 assert.match(off.get('neighbors-person-place').textContent,/^旧街区日程 · 此时未安排活动/);
 assert.equal(off.get('neighbors-person-link').hidden,true);
 assert.equal(off.get('neighbors-prompts').children.length,0);
 assert.equal(off.sms.href,at.sms.href);
 assert.equal(off.call.href,at.call.href);
});
