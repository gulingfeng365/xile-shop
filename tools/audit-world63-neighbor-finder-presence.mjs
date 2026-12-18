// Run with node tools/audit-world63-neighbor-finder-presence.mjs on 540a9d1.
// This is a reproduction of a legacy UI claim, not an acceptance test for a fix.
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
import {searchDestinations} from '../site/city2d-destination-search.js';

const oldRoster=readFileSync(new URL('../site/neighbors.js',import.meta.url),'utf8');
const mapSource=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
function rosterAt(iso){
 const now=Date.parse(iso),e=new Map();
 const node=(id='')=>({
  id,dataset:{},children:[],hidden:true,textContent:'',href:'',
  append(...items){this.children.push(...items)},replaceChildren(...items){this.children=items},
  setAttribute(){},addEventListener(){},querySelectorAll(){return []},focus(){}
 });
 const get=id=>{if(!e.has(id))e.set(id,node(id));return e.get(id)};
 const start=Object.assign({location:{search:'?player=NPC-002'},setInterval(){},addEventListener(){}});
 const document={getElementById:get,createElement:()=>node(),createDocumentFragment:()=>node(),
  querySelector:()=>null,addEventListener(){}};
 vm.runInNewContext(oldRoster,{window:start,document,URLSearchParams,Date:class extends Date{static now(){return now}}});
 return {
  name:get('neighbors-person-title').textContent,claimed:get('neighbors-person-place').textContent,
  visible:!get('neighbors-person-link').hidden,link:get('neighbors-person-link').href,
  directory:start.XileNpcDirectory.get('NPC-002')
 };
}
test('legacy roster produces a current facility URL using browser time but official Finder has no corresponding live actor source',()=>{
 const atShop=rosterAt('2026-12-18T08:35:00+08:00'),atNight=rosterAt('2026-12-18T03:00:00+08:00');
 assert.equal(atShop.name,'麦穗气泡');
 assert.equal(atShop.visible,true);
 assert.equal(atShop.link,'/shop#shop');
 assert.match(atShop.claimed,/^在喜乐便利店/);
 assert.equal(atShop.directory.place,'shop');
 assert.match(atNight.claimed,/^现在不在街区/);
 assert.equal(atNight.visible,false);
 assert.equal(atNight.directory.place,null);
 assert.equal(atNight.directory.homeHref,'/home?npc=NPC-002','fictional personal-page link is not a physical door');
 const start=mapSource.indexOf('function destinationEntries(){');
 const end=mapSource.indexOf('let refreshFinderBusLookup',start);
 assert.ok(start>=0&&end>start);
 const destinationCatalog=mapSource.slice(start,end);
 assert.match(destinationCatalog,/tileDestination|destinationAreas/);
 assert.match(destinationCatalog,/transportStops/);
 assert.doesNotMatch(destinationCatalog,/XileNpcDirectory|rosterEntry|citizen|locate\(|NPC-002|\bcrew\b/);
 const knownPhysicalPlace={key:'door:shop',name:'喜乐超市',near:[1,1]};
 assert.deepEqual(searchDestinations([knownPhysicalPlace],'NPC-002',[1,1]),[]);
 assert.deepEqual(searchDestinations([knownPhysicalPlace],'喜乐超市',[1,1]),[knownPhysicalPlace]);
 console.log(JSON.stringify({person:atShop.name,atShop:atShop.claimed,target:atShop.link,atNight:atNight.claimed,finderUsesRosterPresence:false}));
});
