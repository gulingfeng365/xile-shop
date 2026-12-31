import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {shopDoorNotice} from '../../site/city2d-enterprise.js';
const source=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
const begin=source.indexOf('// Only same-door verified business data');
const end=source.indexOf('\nlet race=null,waypoint=null;',begin);
assert.ok(begin>=0&&end>begin,'actual desk anchor');
const deskSource=source.slice(begin,end);
function fixture(lot,{owner=true,development={},firms=[],connected=true}={}){
 const state={lot,scope:'current',connected,book:{credit:20,flowers:0,fish:2},mutations:[],opens:[],walks:[]};
 const rides={children:[],append(b){this.children.push(b)},replaceChildren(...b){this.children=b}};
 const elements={title:{},body:{},visit:{},rides};
 const modal={open:false,close(){this.open=false},showModal(){this.open=true}};
 const society={live:()=>state.connected,sessionRejected:()=>false,visualReturnScope:()=>state.scope,tradeSnapshot:()=>({me:{cid:'fixture'},firms}),open:(...a)=>state.opens.push(a),compete:(...a)=>state.mutations.push(a)};
 const values={world:{venues:{get:()=>state.lot}},here:()=>state.lot.plotId,floor:1,world63OwnerPlay:owner,sunnyMallFloor:()=>false,room:{},near:()=> 'service',
  '$':id=>elements[id],modal,society,dialogAt:()=>{rides.replaceChildren();elements.title.textContent='展示台';elements.body.textContent='今日橱窗主题是银杏路的秋天。';modal.showModal()},
  button:(label,click)=>({label,click}),officialHomeBuild:null,officialHomeBinding:()=>false,cultureAt:()=>false,development,document:{hidden:false},
  shopDoorNotice,roomKey:()=>state.lot.plotId+':1',indoor:()=>true,inStore:()=>false,path:[],national:false,
  book:state.book,changeCredit:n=>{state.book.credit+=n},plan:v=>state.walks.push(v)};
 const keys=Object.keys(values),run=new Function(...keys,deskSource+'\ndesk();');
 run(...keys.map(k=>values[k]));
 return {state,elements,find:re=>rides.children.find(q=>re.test(q.label)),labels:()=>rides.children.map(q=>q.label)};
}
const display={plotId:'road-example',id:331,name:'麦香面包房',use:'retail'};
test('map-labelled bakery does not show generic flowers, fish, bonus or an invented food quote',()=>{
 const a=fixture(display);
 assert.match(a.elements.title.textContent,/麦香面包房/);assert.match(a.elements.body.textContent,/尚未核实本址正式经营柜台/);
 assert.doesNotMatch(a.elements.body.textContent,/秋天|库存 \d|报价 \d/);
 assert.deepEqual(a.labels(),[]);assert.deepEqual(a.state.opens,[]);assert.deepEqual(a.state.mutations,[]);
});
test('same-door formal food firm exposes only its verified existing enterprise route, never local transaction',()=>{
 const firms=[];firms[6]={sector:6,city:0,open:true,stock:4,price:18,sites:[],name:'陈安面包房'};
 const a=fixture({...display,plotId:'district-0-6',city:0,sector:6},{firms});
 assert.match(a.elements.body.textContent,/库存 4 份 · 报价 18/);assert.deepEqual(a.labels(),['查看本店正式经营记录']);
 a.find(/本店/).click();assert.deepEqual(a.state.opens,[[0,6,6,2]]);assert.deepEqual(a.state.mutations,[]);
 const b=fixture({...display,plotId:'district-0-6',city:0,sector:6},{firms});b.state.scope='changed';
 b.find(/本店/).click();assert.deepEqual(b.state.opens,[]);assert.match(b.elements.body.textContent,/已变化/);
 const c=fixture({...display,plotId:'wrong-door',city:0,sector:6},{firms});assert.deepEqual(c.labels(),[]);
 const d=fixture({...display,plotId:'district-0-6',city:0,sector:6},{firms,connected:false});assert.deepEqual(d.labels(),[]);
});
test('same-door authorized private food development retains existing counter entry without flowers',()=>{
 const a=fixture(display,{development:{[display.plotId]:{phase:'open',kind:1}}});
 assert.match(a.elements.body.textContent,/本址食品经营柜台/);assert.deepEqual(a.labels(),['营业执照与柜台']);
 assert.deepEqual(a.state.mutations,[]);
});
test('actual historic flower market retains original flower/fish actions, unrelated copied name does not',()=>{
 const a=fixture({plotId:'plot-ginkgo-241',id:240,name:'东湖花市',use:'retail'});
 assert.ok(a.find(/买花/));assert.ok(a.find(/出售渔获/));a.find(/买花/).click();assert.equal(a.state.book.flowers,1);assert.equal(a.state.book.credit,15);
 a.find(/出售渔获/).click();assert.equal(a.state.book.fish,0);assert.equal(a.state.book.credit,31);
 const b=fixture({...display,name:'东湖花市'});assert.deepEqual(b.labels(),[]);
 const legacy=fixture(display,{owner:false});assert.ok(legacy.find(/买花/));assert.ok(legacy.find(/出售渔获/));
});
