import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {campusAt,campusCity,course} from '../../../site/city2d-life.js';
import {cityNames} from '../../../site/city2d-cities.js';
const source=readFileSync(new URL('../../../site/city2d-everyday.js',import.meta.url),'utf8');
const from="  }else if(section==='school'){",to="  }else if(section==='job'){";
assert.equal(source.split(from).length,2);
assert.equal(source.split(to).length,2);
const render=new Function('book','me','now','spot','show','body','national','data','document','add',
 'campusAt','campusCity','course','cityNames','day',source.slice(source.indexOf(from)+from.length,source.indexOf(to)));
function buttons(attrs,spot,site,parcel){
 const book={parcel,school:{day:1,clubDay:1}}, data={schoolProjects:{0:site}},defs=[];
 render(book,{},86400000,spot,()=>{},{textContent:''},true,data,{body:{hasAttribute:key=>attrs.includes(key)}},
  (...request)=>defs.push(request),campusAt,campusCity,course,cityNames,1);
 return defs;
}
test('the original campus kitchen offer uses federation coins, without submitting the action',()=>{
 const formal=['data-world63-owner-play'],spot={room:'district-0-5:1'},ready={delivered:2,level:0};
 assert.equal(campusCity(spot),0);
 const [quote]=buttons(formal,spot,ready);
 assert.deepEqual(quote,['协建食堂 · 报酬 8 联邦币','buildKitchen',0]);
 assert.deepEqual(buttons(['data-world63-auth-readonly'],spot,ready)[0],quote);
 assert.deepEqual(buttons([],spot,ready)[0],['协建食堂 · 报酬 8 元','buildKitchen',0]);
 assert.deepEqual(buttons(formal,spot,ready,{city:0,shop:'原面包房'})[0],['交付学生餐 · 运费 6 元','unloadMeals',0]);
 for(const [place,site] of [[spot,{delivered:1,level:0}],[spot,{delivered:2,level:1}],[{room:'district-0-9:1'},ready]])
  assert.ok(!buttons(formal,place,site).some(row=>row[1]==='buildKitchen'));
 const authority=readFileSync(new URL('../../society/life.mjs',import.meta.url),'utf8');
 assert.match(authority,/check\(site\.delivered>=2&&!site\.level/);
 assert.match(authority,/return done\(builder\.name[^\n]+null,8\)/);
});
