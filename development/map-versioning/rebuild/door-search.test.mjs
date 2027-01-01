// CITY_NATIONAL=1 REVISE_ROOT=SEALED_DIRECTORY node development/map-versioning/rebuild/door-search.test.mjs
// Set DOOR_SEARCH_FULL=1 to compare every public id with every measured lot.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mapFormat,newBuildingId} from '../../../site/city2d-map-contract.js';
import {territories} from '../../../site/city2d-territories.js';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {readArtifact} from './artifact.mjs';
import {createDoorSearch} from './door-search.mjs';
import {housingDesign} from './housing-design.mjs';
import {designService} from './services.mjs';

const home=housingDesign({type:'detached',householdSize:3,grade:2,levels:2,perFloor:1});
const shop=designService('shop');
const pin={...mapFormat,revision:'test-map',manifestDigest:'d'.repeat(64)};
const distance=(row,point)=>Math.hypot(row.point[0]-point[0],row.point[1]-point[1]);
const fields=['id','name','district','city','settlementId','settlementName','point','type','use','kind'].sort();
function fixture() {
  const data=new Map(),directory=[],districts=[];
  for(const [k,a] of territories.filter(a=>a.tier==='district').entries()){
    const id=a.id,city=a.parentId,state=city.slice(0,city.lastIndexOf('-'));
    const place=city+'/village/'+String(k+1).padStart(4,'0');
    const base=k*3+1,i=80+4*k,j=500+2*k;
    const legacy=[
      ['road-'+base,1,'老书店',{occupant:'私密姓名',home:'房号'}],
      ['road-'+(base+1),0,'花园'+base+'号楼'],
      ['road-'+(base+2),1,'茶岭茶室']
    ];
    const blocks=[
      [i,j,2,2,0,[-1],[],1],
      [i+3,j,2,2,k%2,[0,-2],[1,0],1],
      [i+6,j,2,2,1,[],[-3],4]
    ];
    const spots=[{id:place,name:'示例新村'+(k+1),highWater:3,blocks}];
    data.set(id,{format:mapFormat,district:id,city,state,legacy,specs:[home,shop],places:spots});
    directory.push({id,doors:legacy.map(row=>row[0]),places:[place]});
    districts.push({id,city,state,settlements:1,summary:{streets:{blocks:3,buildings:6}}});
  }
  return {pin,manifest:{districts,revision:pin.revision,summary:{streets:{blocks:888,buildings:1776}}},
    directory:()=>directory,district:id=>data.get(id)};
}

test('a door keeps its measured point and public title across legacy-only and mixed blocks',()=>{
  const src=fixture(),search=createDoorSearch(src);
  assert.deepEqual(search.pin,pin);
  const [first,second]=src.directory(),raw=src.district(first.id),view=openDistrict(raw);
  const place=raw.places[0],id=newBuildingId(place.id,3),original=view.locate(id);
  const [found]=search.search(id);
  assert.equal(found.id,id);
  assert.deepEqual(found.point,original.point);
  assert.throws(()=>{found.point[0]++});
  for(const name of [original.name,'示例新村1独立住宅3号','示例新村1 独立住宅 ３号','示例新村1 3号',id.toUpperCase()])
    assert.deepEqual(search.search(name,{district:first.id}),[found]);
  for(const old of first.doors){
    const [entry]=search.search(old);
    assert.deepEqual(entry.point,view.locate(old).point);
    assert.deepEqual(Object.keys(entry).sort(),fields);
    assert.deepEqual(search.search(old,{district:second.id}),[]);
  }
  assert.equal(search.search('花园1号楼')[0].id,first.doors[1]);
  assert.equal(search.search('茶岭茶室',{district:first.id})[0].id,first.doors[2]);
  assert.equal(search.search(place.id,{district:first.id}).length,6);
  assert.equal(search.search(place.name,{district:first.id}).length,6);
  assert.equal(search.search('店铺',{district:first.id}).length,3);
  assert.equal(search.search('住宅',{district:first.id}).length,3);
  assert.deepEqual(search.search('私密姓名'),[]);
});

test('legacy inns remain searchable as lodging without appearing in the retail category',()=>{
  const src=fixture(),{id,doors}=src.directory()[0],district=src.district(id);
  district.specs.push(designService('lodging'));
  district.legacy[2]=[doors[2],2,'茶岭客栈'];
  const search=createDoorSearch(src);
  for(const q of ['零售','retail','商店','商场','超市'])
    assert.ok(!search.search(q,{district:id}).some(v=>v.id===doors[2]));
  for(const q of ['民宿','酒店','茶岭客栈',doors[2]]){
    const [result]=search.search(q,{district:id});
    assert.equal(result.id,doors[2]);
    assert.equal(result.type,'lodging');
    assert.equal(result.use,'retail');
  }
});

test('national category queries and namesakes rank exact doorsteps, with a hard public page limit',()=>{
  const src=fixture(),search=createDoorSearch(src),point=[610873.25,602554.5];
  const all=[];
  for(const item of src.directory())for(const block of openDistrict(src.district(item.id)).blocks())
    all.push(...block.lots);
  for(const [word,filter] of [
    ['住宅',l=>l.spec.kind==='housing'],['老书店',l=>l.name==='老书店'],
    ['店铺',l=>l.spec.type==='shop'],['花园',l=>l.name.startsWith('花园')]
  ]){
    const results=search.search(word,{point,limit:999});
    const expected=all.filter(filter).sort((a,b)=>distance(a,point)-distance(b,point)).slice(0,40);
    assert.equal(results.length,40);
    assert.equal(new Set(results.map(row=>row.id)).size,40);
    assert.deepEqual(results.map(r=>distance(r,point)),expected.map(r=>distance(r,point)));
    assert.deepEqual(search.search(word,{point,limit:1}),results.slice(0,1));
  }
});

test('invalid ids, room keys, regex syntax and untrusted fields disclose no private details',()=>{
  const source=fixture(),index=createDoorSearch(source),{places}=source.directory()[0];
  for(const term of [null,[],{},'','  ','a'.repeat(129),'101','road-1#101','road-1:1','road-1＃101',
    'road-1\n','花园1号楼101室','茶.*','(a+)+$','私密姓名','租户','房号',
    newBuildingId(places[0],4),newBuildingId(places[0],1)+'-junk'])
    assert.deepEqual(index.search(term),[]);
  for(const options of [null,[],{district:'fake'},{point:[0,NaN]},{point:[-1,4]},{point:[]},{limit:0},{limit:'3'}])
    assert.deepEqual(index.search('road-1',options),[]);
  assert.equal(Object.keys(index).sort().join(','),'info,pin,search');
});

test('a stale input revision, conflicting directory or invalid public data prevents index creation',()=>{
  for(const change of [
    (src,d)=>src.manifest.revision='stale',
    (src,d)=>src.directory()[0].doors[0]='unknown',
    (src,d)=>d.legacy[0][2]='某住宅#101',
    (src,d)=>d.legacy[0][2]='某住宅 302室',
    (src,d)=>d.legacy[0][0]=d.legacy[1][0],
    (src,d)=>d.places[0].highWater--,
    (src,d)=>d.places[0].blocks[1][7]=0,
    (src,d)=>d.places[0].blocks[1][5][1]=-54
  ]){
    const src=fixture();
    change(src,src.district(src.directory()[0].id));
    assert.throws(()=>createDoorSearch(src));
  }
});

const root=process.env.REVISE_ROOT,full=process.env.DOOR_SEARCH_FULL==='1';
test('all 296 districts round-trip every original id and each settlement serial range',{skip:!root},t=>{
  const src=readArtifact(root),start=performance.now(),index=createDoorSearch(src),init=performance.now()-start;
  const info=index.info();
  assert.equal(info.districts,296);assert.equal(info.settlements,18138);
  assert.equal(info.legacy,src.manifest.sourceSurvey.housing+src.manifest.sourceSurvey.services);
  assert.equal(info.buildings,src.manifest.summary.streets.buildings);
  assert(info.packedBytes<info.buildings*8);
  const anchor='xlb-yd-yl-02-village-0149-17';
  const [sample]=index.search(anchor);
  assert.equal(sample.name,'松坡区新村6独立住宅 43号');
  assert.deepEqual(index.search(sample.name),[sample]);
  assert.deepEqual(index.search('松坡区新村6独立住宅43号'),[sample]);
  assert.equal(index.search(sample.settlementName,{point:sample.point})[0].id,anchor);
  assert.equal(index.search('喜乐城市政厅')[0].id,'district-0-0');
  assert.equal(index.search('原耽银行')[0].id,'bank');
  for(const term of ['学校','医院','工厂','商场']){
    const list=index.search(term,{point:sample.point});
    assert(list.length>0);
    for(const [i,item] of list.entries()){
      if(i)assert(distance(item,sample.point)>=distance(list[i-1],sample.point));
      assert.deepEqual(index.search(item.id),[item]);
    }
  }
  let legacy=0,checked=0,named=0;
  function verify(lot) {
    const matches=index.search(lot.id);
    assert.equal(matches.length,1);
    const item=matches[0];
    assert.equal(item.id,lot.id);assert.equal(item.name,lot.name);
    assert.equal(item.district,lot.district);
    assert.equal(item.settlementId,lot.settlementId);
    assert.equal(item.type,lot.spec.type);
    assert.equal(item.point[0],lot.point[0]);assert.equal(item.point[1],lot.point[1]);
    checked++;if(!item.id.startsWith('xlb-'))legacy++;
  }
  for(const {id} of src.manifest.districts){
    const raw=src.district(id),view=openDistrict(raw);
    if(full){
      for(const block of view.blocks())for(const lot of block.lots)verify(lot);
    }else{
      for(const [old] of raw.legacy)verify(view.locate(old));
      for(const place of raw.places)if(place.highWater)
        for(const n of new Set([1,place.highWater]))verify(view.locate(newBuildingId(place.id,n)));
    }
    const place=raw.places.find(p=>p.highWater);
    if(place){
      const sample=view.locate(newBuildingId(place.id,place.highWater));
      const match=index.search(sample.name,{district:id,point:sample.point});
      assert.equal(match[0]?.id,sample.id,sample.name);
      named++;
    }
  }
  assert.equal(legacy,info.legacy);
  assert.equal(named,296);
  if(full)assert.equal(checked,info.buildings);
  t.diagnostic(JSON.stringify({initMs:Math.round(init),checked,legacy,named,...info}));
});
