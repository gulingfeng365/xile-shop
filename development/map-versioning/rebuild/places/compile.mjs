// Derive public place references from the exact reviewed release. No
// residential, ownership, staffing or electoral records are inputs.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';
import {readArtifact,sha} from '../artifact.mjs';
import {metre,national} from '../../../../site/city2d-grid.js';
import {readBlock} from '../../../../site/city2d-rebuild-district.js';
import {addressOf} from '../../../../site/city2d-rebuild-place-roads.js';
import {isRetailStore,serviceFloor} from '../../../../site/city2d-rebuild-services.js';
import {cities,address,industries} from '../../../../site/city2d-jobs.js';
import {territories} from '../../../../site/city2d-territories.js';

const target=process.env.PLACES_ROOT??fileURLToPath(new URL('../rail-map/',import.meta.url));
const pin=JSON.parse(readFileSync(process.env.PLACES_PIN??new URL('../review/stations/evidence/pin.json',import.meta.url)));
const map=readArtifact(target,pin);
assert(national,'set CITY_NATIONAL=1');
const write=process.argv.includes('--write');
const radiusM=500,radius=metre*radiusM;
const districtNames=new Map(territories.map(t=>[t.id,t.name]));
const compare=(a,b)=>a<b?-1:a>b?1:0;
const d2=(p,q)=>(p[0]-q[0])**2+(p[1]-q[1])**2;
const cell=([x,y])=>Math.floor(x/radius)+Math.floor(y/radius)*4096;
const receipt=lot=>[lot.id,lot.district,...lot.point];
const civicNames=/(?:社区服务站|政务大厅|市政厅|行政服务中心)$/u;
const realOffices=/(?:总部大楼|国际大厦|商务广场|办公楼|科创中心|金融中心|写字楼)(?:\d+号楼)?$/u;
const programmes=new Set(['office','finance-service','media-cultural-service','construction-service',
  'manufacturing-workshop','research-centre','university','freight-logistics-terminal','freight-dispatch','lodging']);
const measured=new WeakSet();
function checkStations(spec){
  if(measured.has(spec))return;
  let count=0;
  for(let level=1;level<=spec.levels;level++){
    const floor=serviceFloor(spec,level);
    count+=floor.fixtures.filter(f=>f.kind==='workstation').length;
    for(const q of floor.rooms)if(['counter','production','handling'].includes(q.kind))count+=q.capacity??0;
  }
  assert.equal(count,spec.workstations);
  measured.add(spec);
}

// Inherited office zoning alone can mean a factory, depot or government
// office. Restrict the office total to a measured business programme and
// an unambiguous title. Counters and retail visitor places stay separate.
function classify(lot,city){
  const {id,name,spec}=lot,{type}=spec;
  const office=type==='office'&&(id.startsWith('xlb-')||realOffices.test(name));
  const bank=type==='finance-service',mall=type==='multi-tenant-shopping-centre';
  const officeUses=office||bank||type==='media-cultural-service'||type==='construction-service';
  if(officeUses)checkStations(spec);
  const sector=lot.source?.sector;
  let workplace=false;
  if(Number.isInteger(sector)&&sector>=0&&sector<industries.length&&id===address(city,sector).id){
    assert.equal(lot.source.city,city);
    assert.equal(lot.name,address(city,sector).name);
    workplace=true;
  }
  return {id,type,point:lot.point,lot,office,bank,mall,workplace,sector:workplace?sector:null,retail:isRetailStore(spec),
    stations:officeUses?spec.workstations:0,
    industry:type==='manufacturing-workshop',research:type==='research-centre'||type==='university',
    logistics:type==='freight-logistics-terminal'||type==='freight-dispatch',hotel:type==='lodging'};
}

// The public business district is a 500 m straight-line catchment around an
// actual address in the main settlement. Require a directory workplace,
// at least one dedicated office building and either retail or
// banking support. Prefer three dedicated offices, then maximise
// fitted office workstations. Break ties with existing economic institutions,
// amenities and the shortest average distance to those workstations.
function center(district,items){
  const buckets=new Map();
  for(const item of items){
    const k=cell(item.point);
    if(!buckets.has(k))buckets.set(k,[]);
    buckets.get(k).push(item);
  }
  let best=null;
  for(const anchor of items){
    if(!anchor.office&&!anchor.bank&&!anchor.mall)continue;
    const key=cell(anchor.point),within=[],jobSectors=[];
    let stations=0,offices=0,banks=0,retail=0,malls=0,workplaces=0,industry=0,research=0,logistics=0,hotels=0,spread=0;
    for(const i of [-1,0,1])for(const j of [-4096,0,4096]){
      for(const q of buckets.get(key+i+j)??[]){
        const d=d2(anchor.point,q.point);
        if(d>radius*radius)continue;
        stations+=q.stations;offices+=+q.office;banks+=+q.bank;retail+=+q.retail;malls+=+q.mall;
        workplaces+=+q.workplace;industry+=+q.industry;research+=+q.research;logistics+=+q.logistics;hotels+=+q.hotel;
        if(q.workplace)jobSectors.push(q.sector);
        spread+=d*q.stations;
        if(q!==anchor&&(q.workplace||q.bank||q.mall||q.retail||q.office))within.push({q,d});
      }
    }
    if(!workplaces||!offices||!stations||!retail&&!banks)continue;
    const score=[Math.min(3,offices),stations,workplaces,banks+malls,retail,-spread];
    const tie=best&&score.findIndex((v,k)=>v!==best.score[k]);
    if(best&&(tie<0?compare(anchor.id,best.anchor.id)>=0:score[tie]<best.score[tie]))continue;
    best={anchor,score,within,stats:{workstations:stations,offices,banks,retail,malls,workplaces,industry,research,logistics,hotels,
      jobSectors:jobSectors.sort((a,b)=>a-b).map(k=>industries[k].name).join('、')}};
  }
  if(!best)throw Error('no business cluster for '+district);
  const {anchor,stats,within}=best,street=addressOf(anchor.lot);
  assert(street);
  const byDistance=within.sort((a,b)=>a.d-b.d||compare(a.q.id,b.q.id));
  const places=[];
  for(const pick of [q=>q.bank,q=>q.mall,q=>q.retail&&!q.mall,q=>q.workplace,q=>q.office]){
    const hit=byDistance.find(({q})=>pick(q)&&!places.includes(q.id));
    if(hit)places.push(hit.q.id);
  }
  return [...receipt(anchor.lot),street.label,stats,places];
}

const centers=[],offices=[],main=new Set(),municipal=new Set(),served=new Set();
for(const ref of map.manifest.districts){
  const d=map.district(ref.id),city=cities.findIndex(q=>q.id===d.city);
  assert(city>=0&&districtNames.has(d.district));
  const tags=d.specs.map(s=>s.type==='municipal-service'||s.type==='civic'?2:
    s.kind==='service'&&(programmes.has(s.type)||isRetailStore(s))?1:0);
  const tag=k=>k<0&&d.legacy[-1-k][0].startsWith('district-')?2:tags[k<0?d.legacy[-1-k][1]:k];
  for(const p of d.places){
    const capital=p.kind==='main',all=[];
    for(const row of p.blocks){
      if(!row[5].some(k=>tag(k)>(capital?0:1))&&!row[6].some(k=>tag(k)>(capital?0:1)))continue;
      const block=readBlock(d,p,row);
      for(const lot of block.lots){
        const {spec,id}=lot;
        if(spec.type==='municipal-service'){
          assert.equal(id,address(city,0).id);
          assert.equal(lot.source?.city,city);
          assert.equal(lot.source?.sector,0);
          assert(!municipal.has(d.city));
          municipal.add(d.city);
          offices.push([...receipt(lot),1]);
        }
        if(spec.type==='civic'&&civicNames.test(lot.name.replace(/ \d+号$/u,''))){
          served.add(d.district);
          offices.push([...receipt(lot),0]);
        }
        if(capital&&spec.kind==='service')all.push(classify(lot,city));
      }
    }
    if(capital){
      assert(!main.has(d.city));main.add(d.city);
      assert.equal(all.filter(q=>q.workplace).length,industries.length,d.city);
      centers.push(center(d.district,all));
    }
  }
}
assert.equal(main.size,63);assert.equal(municipal.size,63);assert.equal(served.size,296);
assert.equal(new Set(offices.map(r=>r[0])).size,offices.length);
function emit(stem,rows){
  rows.sort((a,b)=>compare(a[1],b[1])||compare(a[0],b[0]));
  const path=new URL('../../../../site/city2d-rebuild-place-'+stem+'-data.js',import.meta.url);
  const bytes=Buffer.from('// Generated by development/map-versioning/rebuild/places/compile.mjs. Public doors only.\n'+
    'export const pin=Object.freeze('+JSON.stringify(pin)+');\n'+
    (stem==='centre'?'export const radiusM='+radiusM+';\n':'')+
    'export const rows=Object.freeze([\n'+rows.map(r=>JSON.stringify(r)).join(',\n')+
    '\n].map(row=>{for(const field of row)if(typeof field===\'object\')Object.freeze(field);return Object.freeze(row)}));\n');
  const gzip=gzipSync(bytes,{level:9,mtime:0}).length;
  assert(bytes.length<1000000&&gzip<200000);
  if(write)writeFileSync(path,bytes);
  else assert(readFileSync(path).equals(bytes),'regenerate '+stem+' for the reviewed pin');
  return {rows:rows.length,sha256:sha(bytes),bytes:bytes.length,gzip};
}
const result={pin,centres:emit('centre',centers),civic:emit('civic',offices)};
console.log(JSON.stringify(result));
if(process.argv.includes('--details')){
  for(const [id,d,x,y,street,s] of centers)console.log(districtNames.get(d),id,street,Object.values(s).join('/'));
}
