// Local-only DOM probe for the shipped overview closure. Use real map methods
// and preserve the existing navigation calls while capturing their targets.
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {towns,address,industries} from '../../site/city2d-jobs.js';
import {createWorldSceneClock} from '../../site/city2d-world-calendar.js';

export const client=readFileSync(new URL('../../site/city2d-society.js',import.meta.url),'utf8');
export const pilotOrders=[[0,3,8,7,11],[3,11,8,7,3],[12,7,8,3,11],[15,8,7,3,11]];
export function cut(source,from,to){
 const i=source.indexOf(from),j=source.indexOf(to,i+from.length);
 assert.ok(i>=0&&j>i,from);return source.slice(i,j)
}
class Element{
 constructor(tag){this.tag=tag;this.dataset={};this.style={};this.children=[];this.isConnected=true}
 append(node){this.children.push(node)}
 setAttribute(key,value){this[key]=value}
}
export function directory(data,city,alter=()=>{},source=client){
 const calls=[],root=new Element('article'),sceneClock=createWorldSceneClock();
 sceneClock.observe(data.trafficClock,data.calendar,100);
 const host={data,city,sceneClock,root,world63OwnerPlay:true,world63ReadOnly:false,sessionRejected:false,
  towns,address,industries,visualReturnScope:data.visualReturnScope,sceneWakeEpoch:1,trafficFocusEpoch:1,
  sceneAsleep:false,sceneWakePending:false,tab:0,pending:null,busy:false,visualReturnPending:false,
  document:{hidden:false,createElement:tag=>new Element(tag)},dialog:{open:true,close(){calls.push('close')}},
  travel:target=>calls.push(target),show:tab=>calls.push({tab,firm:host.firm,sector:host.sector,city:host.city}),
  sector:0,firm:0,expanded:true};
 alter(host);
 const sourceBody=[
  cut(source,' const roleGeneration=',' const overviewGrace='),
  cut(source,' const volunteerScope=',' const volunteerPending='),
  cut(source,' const el=(root,tag',' const card=(name,detail)'),
  // Only capture the actual one-line selector. The linked panels between
  // at() and show() have independent state and an optional mortgage unit.
  cut(source,' const at=f=>','\n'),
  cut(source,' function visit(c,k)',' async function loadMunicipalDuty('),
  'cityIndustryDirectory(root,expanded);'
 ].join('\n');
 runInNewContext(sourceBody,host);
 const [list]=root.children,rows=list?.children.filter(r=>r.dataset.industry)??[];
 return {host,list,rows,calls}
}
export function verifyDirectory(data,order,source=client){
 const [city,...sectors]=order;
 const {list,rows,calls}=directory(data,city,undefined,source);
 assert.equal(list?.dataset.cityIndustry,String(city));
 assert.equal(list.open,true);
 assert.equal(list.children[0].tag,'summary');
 assert.match(list.children[0].textContent,/产业与招聘/);
 assert.deepEqual(rows.map(row=>Number(row.dataset.industry)),sectors);
 for(const [i,k] of sectors.entries()){
  const n=city*12+k,f=data.firms[n],row=rows[i];
  assert.ok(row.children[0].textContent.endsWith(f.name));
  const status=row.children[1].textContent;
  assert.ok(status.includes(f.sealed?'查封中':!f.open?'停业':f.hiring?'招聘中':'暂停招聘'));
  if(k!==3)assert.ok(status.endsWith(industries[k].product+'库存 '+f.stock));
  else assert.doesNotMatch(status,/授信|信贷|库存|贷款|存款/);
  const [detail,route]=row.children[2].children;
  assert.equal(detail.type,'button');assert.equal(route.type,'button');
  assert.equal(route['aria-label'],f.name+' · 规划到'+industries[k].place);
  detail.onclick();
  assert.deepEqual(calls.splice(0),[{tab:2,firm:n,sector:k,city}]);
  route.onclick();
  assert.deepEqual(calls.splice(0),['close',address(city,k)]);
 }
 return rows.length
}
