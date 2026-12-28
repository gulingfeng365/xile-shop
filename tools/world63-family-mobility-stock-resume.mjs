// Restricted offline continuation. SQLite stays read-only. Checkpoints
// contain district counters, no household cursor, occupants or assets.
import {createHash,createHmac,randomUUID,timingSafeEqual} from 'node:crypto';
import {createReadStream,openSync,closeSync,readSync,readFileSync,writeFileSync,linkSync,unlinkSync,fsyncSync,
 existsSync,lstatSync,mkdirSync,readdirSync,constants} from 'node:fs';
import {resolve,join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {withStockSnapshot} from './world63-family-mobility-stock.mjs';
import {familyVehicleReadAuthority} from '../development/society/world63-family-vehicle-feed-core.mjs';
import {familyStockReview} from '../development/society/world63-family-vehicle-feed-stock.mjs';
import {populationIndexInfo} from '../development/society/world63-pop-generated-index.mjs';

const version='world63-family-stock-progress-v1',limit=25000000;
const named=/^([0-9]{8})\.stock-v1$/;
const pending=/^\.[a-f0-9-]{36}\.part$/;
const need=v=>{if(!v)throw Error('原库快照、核验规则或断点不一致')};
const positive=n=>Number.isSafeInteger(n)&&n>0&&n<=limit;
const hash=()=>createHash('sha256');
const nameOf=n=>String(n).padStart(8,'0')+'.stock-v1';
const signed=(data,key)=>createHmac('sha256',key).update(data).digest();
function fingerprint(file){
 const stat=lstatSync(file,{bigint:true});
 need(stat.isFile()&&stat.size>=100n&&!['-wal','-shm','-journal'].some(s=>existsSync(file+s)));
 return [stat.dev,stat.ino,stat.size,stat.ctimeNs,stat.mtimeNs].join('/');
}
async function snapshot(file){
 const original=fingerprint(file);
 const unchanged=()=>need(original===fingerprint(file));
 const header=Buffer.alloc(20),fd=openSync(file,constants.O_RDONLY|constants.O_NOFOLLOW);
 try{
  need(readSync(fd,header)===header.length&&header.subarray(0,16).toString()==='SQLite format 3\0'
   &&header[18]===1&&header[19]===1);
 }finally{closeSync(fd)}
 const sha=hash();
 for await(const data of createReadStream(file,{highWaterMark:1048576}))sha.update(data);
 unchanged();
 return {unchanged,fileHash:sha.digest('hex')};
}
// The format covers the original ordinal boundaries, layout and source
// of each count. Reject a restart on a different register implementation.
function rules(){
 const sha=hash().update(version).update(JSON.stringify(populationIndexInfo().districts));
 const root=new URL('../development/society/',import.meta.url);
 const files=readdirSync(root).filter(s=>/^world63-family-(vehicle-feed|mobility).*\.mjs$/.test(s)&&
  !s.includes('fixture')&&!s.includes('.test.')).sort();
 files.push('world63-formal-npc-economy-principal.mjs','world63-pop-formal-durable.mjs',
  'world63-pop-formal-local-scene-feed.mjs','world63-pop-generated-index.mjs',
  'world63-registered-vehicle-key.mjs','world63-vehicle-parking.mjs','world63-c38-income-distribution.mjs',
  '../../site/city2d-registered-owner.js','../../site/city2d-fleet.js','../../site/city2d-catalog.js');
 for(const name of files)sha.update(name).update(hash().update(readFileSync(new URL(name,root))).digest());
 for(const path of [import.meta.url,new URL('./world63-family-mobility-stock.mjs',import.meta.url)])
  sha.update(hash().update(readFileSync(new URL(path))).digest());
 return sha.digest('hex');
}

function progressDirectory(dir,key,scope){
 if(!existsSync(dir)){
  try{mkdirSync(dir,{mode:0o700})}catch(e){if(e.code!=='EEXIST')throw e}
 }
 const st=lstatSync(dir);
 need(st.isDirectory()&&!(st.mode&0o077)&&st.uid===process.getuid());
 const files=readdirSync(dir);
 need(files.every(name=>named.test(name)||pending.test(name)));
 const latest=files.filter(name=>named.test(name)).sort().at(-1);
 function read(name){
  const file=join(dir,name),info=lstatSync(file);
  need(info.isFile()&&info.uid===process.getuid()&&!(info.mode&0o077)&&info.size>32&&info.size<=262144);
  const raw=readFileSync(file),body=raw.subarray(32);
  need(timingSafeEqual(signed(body,key),raw.subarray(0,32)));
  const entry=JSON.parse(gunzipSync(body,{maxOutputLength:524288}));
  need(entry.scope===scope&&entry.version===version&&nameOf(entry.state?.processed)===name);
  return entry.state;
 }
 function store(state){
  const name=nameOf(state.processed);
  const tmp=join(dir,'.'+randomUUID()+'.part');
  const body=gzipSync(JSON.stringify({version,scope,state}));
  const fd=openSync(tmp,'wx',0o600);
  try{
   writeFileSync(fd,Buffer.concat([signed(body,key),body]));fsyncSync(fd);
   try{linkSync(tmp,join(dir,name))}
   catch(e){
    if(e.code!=='EEXIST')throw e;
    need(JSON.stringify(read(name))===JSON.stringify(state));
   }
  }finally{closeSync(fd);unlinkSync(tmp)}
  const d=openSync(dir,'r');
  try{fsyncSync(d)}finally{closeSync(d)}
 }
 return {previous:latest?read(latest):null,store};
}

export async function resumeStockFile(file,manifestId,{directory,key,batch=4096,maxHouseholds=limit}={}){
 need(typeof file==='string'&&file&&typeof directory==='string'&&directory&&Buffer.isBuffer(key)&&key.length===32&&
  positive(batch)&&positive(maxHouseholds));
 const secret=Buffer.from(key);
 file=resolve(file);
 const {unchanged,fileHash}=await snapshot(file);
 const policy=rules();
 return withStockSnapshot(file,manifestId,async(source,pin)=>{
  unchanged();
  const scope=hash().update(JSON.stringify([fileHash,policy,pin])).digest('hex');
  const review=familyStockReview(source,familyVehicleReadAuthority);
  need(review);
  const {previous,store}=progressDirectory(resolve(directory),secret,scope);
  if(previous)await review.restore(previous);
  const start=previous?.processed??0;
  let saved=start,done=start;
  for(;;){
   const size=Math.min(32,batch-(done-saved),maxHouseholds-(done-start));
   const page=await source.advance(size);
   need(page.ok);
   done=page.done?page.linked.households:page.processed;
   need(done>=saved&&done<=limit&&done-start<=maxHouseholds);
   if(page.done||done-saved===batch||done-start===maxHouseholds){
    unchanged();
    const state=review.capture();
    need(state.processed===done);
    store(state);
    saved=done;
   }
   if(page.done){
    unchanged();
    return page;
   }
   if(done-start===maxHouseholds)return {ok:true,done:false,processed:done,writes:0,authorizesAssets:false};
  }
 });
}

if(import.meta.main){
 try{
  const [file,manifestId,directory,max]=process.argv.slice(2),hex=process.env.FAMILY_STOCK_PROGRESS_KEY;
  need(typeof hex==='string'&&/^[a-fA-F0-9]{64}$/.test(hex)&&process.argv.length<=6);
  const result=await resumeStockFile(file,manifestId,
   {directory,key:Buffer.from(hex,'hex'),maxHouseholds:max===undefined?limit:Number(max)});
  console.log(JSON.stringify(result));
 }catch{
  console.error('全国车籍未通过复核。请检查独立快照、授权清单、私有进度目录和本次核验密钥。');
  process.exitCode=1;
 }
}
